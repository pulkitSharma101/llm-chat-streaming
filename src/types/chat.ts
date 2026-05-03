export type MessageRole = 'user' | 'assistant';

export type MessageStatus = 'sending' | 'streaming' | 'completed' | 'error';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  timestamp: number;
}

export interface StreamChunk {
  content: string;
  done: boolean;
}

export interface SSEEvent {
  event?: string;
  data: string;
  id?: string;
}
