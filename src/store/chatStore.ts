import { create } from 'zustand';
import { Message, MessageStatus } from '../types/chat';
import { SSEParser } from '../services/sse';

/**
 * Chat Store using Zustand
 * 
 * Why Zustand:
 * - Minimal boilerplate compared to Redux
 * - No Context re-render issues
 * - Built-in middleware support
 * - ~1KB bundle size
 * - Easy to test and debug
 */

interface ChatState {
  messages: Message[];
  activeStreamId: string | null;
  isStreaming: boolean;
  error: string | null;
  
  // Actions
  sendMessage: (text: string) => Promise<void>;
  stopStream: () => void;
  clearChat: () => void;
  updateMessageContent: (id: string, content: string) => void;
  updateMessageStatus: (id: string, status: MessageStatus) => void;
}

interface InternalState {
  abortController: AbortController | null;
  sseParser: SSEParser | null;
}

// Internal state not exposed to components (prevents unnecessary re-renders)
const internalState: InternalState = {
  abortController: null,
  sseParser: null,
};

// Configuration
const API_URL = 'http://localhost:3000/api/chat';

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  activeStreamId: null,
  isStreaming: false,
  error: null,

  sendMessage: async (text: string) => {
    if (!text.trim()) return;

    /**
     * Concurrent Request Handling:
     * If a stream is already active, abort it before starting a new one.
     * This prevents ghost updates and race conditions.
     */
    if (get().isStreaming) {
      get().stopStream();
    }

    // Create user message
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      status: 'completed',
      timestamp: Date.now(),
    };

    // Create assistant message placeholder
    const assistantMessage: Message = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content: '',
      status: 'streaming',
      timestamp: Date.now(),
    };

    // Add both messages to state
    set((state) => ({
      messages: [...state.messages, userMessage, assistantMessage],
      activeStreamId: assistantMessage.id,
      isStreaming: true,
      error: null,
    }));

    // Create new AbortController for this stream
    const abortController = new AbortController();
    internalState.abortController = abortController;

    try {
      // Initialize SSE parser
      const parser = new SSEParser(API_URL, {
        signal: abortController.signal,
        onMessage: (chunk: string) => {
          // Only update if this is still the active stream (prevents ghost updates)
          const currentActiveId = get().activeStreamId;
          if (currentActiveId === assistantMessage.id) {
            get().updateMessageContent(assistantMessage.id, chunk);
          }
        },
        onComplete: () => {
          // Mark message as completed
          get().updateMessageStatus(assistantMessage.id, 'completed');
          set({ isStreaming: false, activeStreamId: null });
          
          // Cleanup
          internalState.sseParser = null;
          internalState.abortController = null;
        },
        onError: (error: Error) => {
          console.error('Streaming error:', error);
          get().updateMessageStatus(assistantMessage.id, 'error');
          set({ 
            isStreaming: false, 
            activeStreamId: null,
            error: error.message 
          });
          
          // Cleanup
          internalState.sseParser = null;
          internalState.abortController = null;
        },
      });

      internalState.sseParser = parser;

      // Start streaming
      await parser.start();
    } catch (error) {
      // Handle abort (user clicked stop or sent new message)
      if (error instanceof Error && error.name === 'AbortError') {
        get().updateMessageStatus(assistantMessage.id, 'completed');
      } else {
        console.error('Failed to start stream:', error);
        get().updateMessageStatus(assistantMessage.id, 'error');
        set({ 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
      
      set({ isStreaming: false, activeStreamId: null });
      internalState.sseParser = null;
      internalState.abortController = null;
    }
  },

  stopStream: () => {
    /**
     * Clean abort handling:
     * 1. Abort the fetch request
     * 2. Cleanup SSE parser
     * 3. Mark current message as completed (with partial content)
     * 4. Reset streaming state
     */
    if (internalState.abortController) {
      internalState.abortController.abort();
    }

    if (internalState.sseParser) {
      internalState.sseParser.cleanup();
    }

    const activeId = get().activeStreamId;
    if (activeId) {
      get().updateMessageStatus(activeId, 'completed');
    }

    set({ 
      isStreaming: false, 
      activeStreamId: null 
    });

    internalState.abortController = null;
    internalState.sseParser = null;
  },

  updateMessageContent: (id: string, chunk: string) => {
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === id
          ? { ...msg, content: msg.content + chunk }
          : msg
      ),
    }));
  },

  updateMessageStatus: (id: string, status: MessageStatus) => {
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === id ? { ...msg, status } : msg
      ),
    }));
  },

  clearChat: () => {
    // Stop any active stream before clearing
    if (get().isStreaming) {
      get().stopStream();
    }

    set({
      messages: [],
      activeStreamId: null,
      isStreaming: false,
      error: null,
    });
  },
}));
