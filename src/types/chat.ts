export type ChatRole = "user" | "model";

export type FeedbackValue = "up" | "down";

export interface ChatSource {
  title: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  timestamp: string;
  sources?: ChatSource[];
  orgSources?: string[];
  feedback?: FeedbackValue;
  isError?: boolean;
}

export interface ChatRequestPayload {
  messages: Array<{
    role: ChatRole;
    content: string;
  }>;
}

export interface ChatResponsePayload {
  reply: string;
  sources?: ChatSource[];
  orgSources?: string[];
}

export interface ApiErrorPayload {
  error: string;
}

export interface FeedbackRequestPayload {
  messageId: string;
  value: FeedbackValue;
  snippet?: string;
}
