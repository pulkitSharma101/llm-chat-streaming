import { SSEEvent } from '../types/chat';

/**
 * Custom SSE parser that handles Server-Sent Events streaming.
 * 
 * Why custom implementation:
 * - No third-party streaming libraries (per project constraint)
 * - Full control over parsing, error handling, and reconnection logic
 * - Works identically on both iOS and Android
 * - Leverages native fetch + ReadableStream (available in RN 0.66+)
 */

interface SSEOptions {
  signal?: AbortSignal;
  onMessage: (data: string) => void;
  onError?: (error: Error) => void;
  onComplete?: () => void;
  reconnectDelay?: number;
  maxReconnectAttempts?: number;
}

export class SSEParser {
  private url: string;
  private options: SSEOptions;
  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor(url: string, options: SSEOptions) {
    this.url = url;
    this.options = {
      reconnectDelay: 1000,
      maxReconnectAttempts: 3,
      ...options,
    };
  }

  async start(): Promise<void> {
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        signal: this.options.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error('Response body is null');
      }

      await this.parseStream(response.body);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        // Stream was intentionally aborted, don't reconnect
        return;
      }

      this.handleError(error as Error);
    }
  }

  private async parseStream(body: ReadableStream<Uint8Array>): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          this.options.onComplete?.();
          break;
        }

        // Decode chunk and add to buffer
        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE events (separated by double newlines)
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete line in buffer

        for (const line of lines) {
          this.processLine(line);
        }
      }
    } finally {
      // Ensure reader is released to prevent memory leaks
      reader.releaseLock();
    }
  }

  private processLine(line: string): void {
    // SSE format: "data: <content>" or "event: <type>" or "id: <id>"
    // Empty lines are event boundaries (ignored here as we process per-line)
    
    if (line.startsWith('data: ')) {
      const data = line.substring(6);
      
      // Handle common SSE formats
      if (data === '[DONE]') {
        this.options.onComplete?.();
        return;
      }

      try {
        // Try parsing as JSON (OpenAI format)
        const parsed = JSON.parse(data);
        
        // OpenAI streaming format
        if (parsed.choices?.[0]?.delta?.content) {
          this.options.onMessage(parsed.choices[0].delta.content);
        }
        // Generic format
        else if (parsed.content) {
          this.options.onMessage(parsed.content);
        }
        // Anthropic format
        else if (parsed.delta?.text) {
          this.options.onMessage(parsed.delta.text);
        }
      } catch {
        // If not JSON, treat as plain text
        this.options.onMessage(data);
      }
    }
    // Ignore other SSE directives (event:, id:, retry:) for now
  }

  private handleError(error: Error): void {
    this.options.onError?.(error);

    // Attempt reconnection with exponential backoff
    if (
      this.options.maxReconnectAttempts &&
      this.reconnectAttempts < this.options.maxReconnectAttempts
    ) {
      this.reconnectAttempts++;
      const delay = this.options.reconnectDelay! * Math.pow(2, this.reconnectAttempts - 1);

      this.reconnectTimer = setTimeout(() => {
        this.start();
      }, delay);
    }
  }

  cleanup(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

/**
 * Simplified streaming function for one-off requests.
 * Use SSEParser class for more control over lifecycle.
 */
export async function streamSSE(
  url: string,
  onChunk: (data: string) => void,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const parser = new SSEParser(url, {
      signal,
      onMessage: onChunk,
      onComplete: () => {
        parser.cleanup();
        resolve();
      },
      onError: (error) => {
        parser.cleanup();
        reject(error);
      },
    });

    parser.start();

    // Cleanup on abort
    signal?.addEventListener('abort', () => {
      parser.cleanup();
    });
  });
}
