/**
 * Tests for SSE Parser
 * 
 * Test coverage:
 * - Basic SSE parsing
 * - Chunk handling and buffering
 * - Abort signal handling
 * - Error handling and reconnection
 * - Multiple SSE formats (OpenAI, Anthropic, plain text)
 */

import { SSEParser, streamSSE } from '../sse';

// Mock fetch for testing
global.fetch = jest.fn();

describe('SSEParser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should parse OpenAI-format SSE chunks', async () => {
    const chunks: string[] = [];
    
    // Mock ReadableStream
    const mockReader = {
      read: jest
        .fn()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n'),
        })
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: {"choices":[{"delta":{"content":" World"}}]}\n\n'),
        })
        .mockResolvedValueOnce({
          done: true,
          value: undefined,
        }),
      releaseLock: jest.fn(),
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      body: {
        getReader: () => mockReader,
      },
    });

    const parser = new SSEParser('http://test.com', {
      onMessage: (chunk) => chunks.push(chunk),
      onComplete: jest.fn(),
    });

    await parser.start();

    expect(chunks).toEqual(['Hello', ' World']);
  });

  it('should handle plain text SSE data', async () => {
    const chunks: string[] = [];
    
    const mockReader = {
      read: jest
        .fn()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: Hello\n\n'),
        })
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: World\n\n'),
        })
        .mockResolvedValueOnce({
          done: true,
          value: undefined,
        }),
      releaseLock: jest.fn(),
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      body: {
        getReader: () => mockReader,
      },
    });

    const parser = new SSEParser('http://test.com', {
      onMessage: (chunk) => chunks.push(chunk),
    });

    await parser.start();

    expect(chunks).toEqual(['Hello', 'World']);
  });

  it('should handle [DONE] completion signal', async () => {
    const onComplete = jest.fn();
    
    const mockReader = {
      read: jest
        .fn()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: test\n\n'),
        })
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: [DONE]\n\n'),
        })
        .mockResolvedValueOnce({
          done: true,
          value: undefined,
        }),
      releaseLock: jest.fn(),
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      body: {
        getReader: () => mockReader,
      },
    });

    const parser = new SSEParser('http://test.com', {
      onMessage: jest.fn(),
      onComplete,
    });

    await parser.start();

    expect(onComplete).toHaveBeenCalled();
  });

  it('should handle abort signal', async () => {
    const abortController = new AbortController();
    const onError = jest.fn();

    const mockReader = {
      read: jest.fn().mockImplementation(() => {
        abortController.abort();
        return Promise.reject(new DOMException('Aborted', 'AbortError'));
      }),
      releaseLock: jest.fn(),
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      body: {
        getReader: () => mockReader,
      },
    });

    const parser = new SSEParser('http://test.com', {
      signal: abortController.signal,
      onMessage: jest.fn(),
      onError,
    });

    await parser.start();

    // AbortError should not trigger onError (intentional abort)
    expect(onError).not.toHaveBeenCalled();
  });

  it('should handle network errors', async () => {
    const onError = jest.fn();

    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    const parser = new SSEParser('http://test.com', {
      onMessage: jest.fn(),
      onError,
      maxReconnectAttempts: 0, // Disable reconnection for this test
    });

    await parser.start();

    expect(onError).toHaveBeenCalledWith(expect.any(Error));
  });

  it('should buffer incomplete chunks', async () => {
    const chunks: string[] = [];
    
    // Simulate partial data that gets completed in next chunk
    const mockReader = {
      read: jest
        .fn()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: Hel'),
        })
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('lo\n\n'),
        })
        .mockResolvedValueOnce({
          done: true,
          value: undefined,
        }),
      releaseLock: jest.fn(),
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      body: {
        getReader: () => mockReader,
      },
    });

    const parser = new SSEParser('http://test.com', {
      onMessage: (chunk) => chunks.push(chunk),
    });

    await parser.start();

    expect(chunks).toEqual(['Hello']);
  });
});

describe('streamSSE', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should stream data and resolve on completion', async () => {
    const chunks: string[] = [];
    
    const mockReader = {
      read: jest
        .fn()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: test\n\n'),
        })
        .mockResolvedValueOnce({
          done: true,
          value: undefined,
        }),
      releaseLock: jest.fn(),
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      body: {
        getReader: () => mockReader,
      },
    });

    await streamSSE('http://test.com', (chunk) => chunks.push(chunk));

    expect(chunks).toEqual(['test']);
  });
});
