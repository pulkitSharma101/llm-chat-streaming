import { useRef, useEffect, useCallback } from 'react';

/**
 * Character-level renderer with RAF (requestAnimationFrame) throttling
 * 
 * Problem: Mobile devices batch UI updates, causing text to appear in bursts
 * Solution: Character-level streaming synchronized with screen refresh rate
 * 
 * How it works:
 * 1. Incoming chunks are added to a queue
 * 2. RAF drains the queue at 60fps (synced with screen refresh)
 * 3. Characters are added incrementally (~10-20 chars/frame)
 * 4. This prevents batching while maintaining smooth performance
 * 
 * Why RAF over setInterval:
 * - RAF is synchronized with browser/native rendering cycles
 * - Automatically pauses when tab/app is backgrounded (saves battery)
 * - Better frame timing without jank
 */

interface UseStreamRendererOptions {
  messageId: string;
  isActive: boolean;
  onCharactersRendered: (chars: string) => void;
  charsPerFrame?: number; // How many characters to render per frame (default: 15)
}

export function useStreamRenderer({
  messageId,
  isActive,
  onCharactersRendered,
  charsPerFrame = 15,
}: UseStreamRendererOptions) {
  const queueRef = useRef<string[]>([]);
  const rafIdRef = useRef<number | null>(null);
  const isRunningRef = useRef(false);

  /**
   * Add chunks to the render queue
   * This is called by the SSE parser when new data arrives
   */
  const enqueue = useCallback((chunk: string) => {
    // Split chunk into individual characters for smooth rendering
    const chars = chunk.split('');
    queueRef.current.push(...chars);

    // Start the render loop if not already running
    if (!isRunningRef.current && isActive) {
      startRenderLoop();
    }
  }, [isActive]);

  /**
   * RAF-based render loop
   * Drains queue at screen refresh rate (typically 60fps)
   */
  const renderLoop = useCallback(() => {
    if (!isActive || queueRef.current.length === 0) {
      isRunningRef.current = false;
      rafIdRef.current = null;
      return;
    }

    // Take up to charsPerFrame characters from queue
    const charsToRender = queueRef.current.splice(0, charsPerFrame);
    
    if (charsToRender.length > 0) {
      onCharactersRendered(charsToRender.join(''));
    }

    // Schedule next frame
    rafIdRef.current = requestAnimationFrame(renderLoop);
  }, [isActive, onCharactersRendered, charsPerFrame]);

  const startRenderLoop = useCallback(() => {
    if (isRunningRef.current) return;
    
    isRunningRef.current = true;
    rafIdRef.current = requestAnimationFrame(renderLoop);
  }, [renderLoop]);

  /**
   * Clear the queue and stop rendering
   * Used when stream is aborted or new message is sent
   */
  const clearQueue = useCallback(() => {
    queueRef.current = [];
    
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    
    isRunningRef.current = false;
  }, []);

  /**
   * Force flush remaining characters in queue
   * Called when stream completes to ensure all content is rendered
   */
  const flush = useCallback(() => {
    if (queueRef.current.length > 0) {
      onCharactersRendered(queueRef.current.join(''));
      queueRef.current = [];
    }
    
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    
    isRunningRef.current = false;
  }, [onCharactersRendered]);

  /**
   * Cleanup on unmount or when message changes
   * Prevents memory leaks from lingering RAF callbacks
   */
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      queueRef.current = [];
      isRunningRef.current = false;
    };
  }, [messageId]);

  /**
   * Stop render loop when stream becomes inactive
   */
  useEffect(() => {
    if (!isActive) {
      // Flush remaining characters before stopping
      flush();
    }
  }, [isActive, flush]);

  return {
    enqueue,
    clearQueue,
    flush,
    queueLength: queueRef.current.length,
  };
}

/**
 * Hook to track if there are pending characters in queue
 * Used to display streaming cursor
 */
export function useIsRendering(queueLength: number, isStreaming: boolean): boolean {
  return isStreaming || queueLength > 0;
}
