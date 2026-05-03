/**
 * Tests for Chat Store
 * 
 * Test coverage:
 * - Concurrent request handling
 * - Message state management
 * - Stream lifecycle
 * - Abort functionality
 */

import { useChatStore } from '../chatStore';

// Mock SSE Parser
jest.mock('../../services/sse', () => ({
  SSEParser: jest.fn().mockImplementation((url, options) => ({
    start: jest.fn().mockResolvedValue(undefined),
    cleanup: jest.fn(),
  })),
}));

describe('ChatStore', () => {
  beforeEach(() => {
    // Reset store state
    useChatStore.setState({
      messages: [],
      activeStreamId: null,
      isStreaming: false,
      error: null,
    });
    jest.clearAllMocks();
  });

  it('should add user and assistant messages on sendMessage', async () => {
    const { sendMessage, messages } = useChatStore.getState();

    await sendMessage('Hello');

    const state = useChatStore.getState();
    expect(state.messages).toHaveLength(2);
    expect(state.messages[0].role).toBe('user');
    expect(state.messages[0].content).toBe('Hello');
    expect(state.messages[1].role).toBe('assistant');
    expect(state.messages[1].status).toBe('streaming');
  });

  it('should abort previous stream when sending new message (concurrent handling)', async () => {
    const { sendMessage, stopStream } = useChatStore.getState();

    // Start first stream
    const promise1 = sendMessage('First message');
    
    // Verify streaming state
    expect(useChatStore.getState().isStreaming).toBe(true);

    // Send second message before first completes
    const promise2 = sendMessage('Second message');

    await Promise.all([promise1, promise2]);

    const state = useChatStore.getState();
    
    // Should have 4 messages (2 user + 2 assistant)
    expect(state.messages).toHaveLength(4);
    
    // First assistant message should be completed (even if partial)
    expect(state.messages[1].status).toBe('completed');
  });

  it('should update message content incrementally', () => {
    const { updateMessageContent } = useChatStore.getState();

    // Add a message manually
    useChatStore.setState({
      messages: [
        {
          id: 'test-1',
          role: 'assistant',
          content: 'Hello',
          status: 'streaming',
          timestamp: Date.now(),
        },
      ],
    });

    updateMessageContent('test-1', ' World');

    const state = useChatStore.getState();
    expect(state.messages[0].content).toBe('Hello World');
  });

  it('should update message status', () => {
    const { updateMessageStatus } = useChatStore.getState();

    useChatStore.setState({
      messages: [
        {
          id: 'test-1',
          role: 'assistant',
          content: 'Test',
          status: 'streaming',
          timestamp: Date.now(),
        },
      ],
    });

    updateMessageStatus('test-1', 'completed');

    const state = useChatStore.getState();
    expect(state.messages[0].status).toBe('completed');
  });

  it('should clear all messages', () => {
    const { clearChat } = useChatStore.getState();

    useChatStore.setState({
      messages: [
        {
          id: 'test-1',
          role: 'user',
          content: 'Test',
          status: 'completed',
          timestamp: Date.now(),
        },
      ],
      isStreaming: false,
    });

    clearChat();

    const state = useChatStore.getState();
    expect(state.messages).toHaveLength(0);
    expect(state.activeStreamId).toBeNull();
  });

  it('should stop active stream on clearChat', () => {
    const { clearChat } = useChatStore.getState();

    useChatStore.setState({
      messages: [
        {
          id: 'test-1',
          role: 'assistant',
          content: 'Test',
          status: 'streaming',
          timestamp: Date.now(),
        },
      ],
      activeStreamId: 'test-1',
      isStreaming: true,
    });

    clearChat();

    const state = useChatStore.getState();
    expect(state.isStreaming).toBe(false);
    expect(state.activeStreamId).toBeNull();
  });

  it('should not send empty messages', async () => {
    const { sendMessage } = useChatStore.getState();

    await sendMessage('   ');

    const state = useChatStore.getState();
    expect(state.messages).toHaveLength(0);
  });
});
