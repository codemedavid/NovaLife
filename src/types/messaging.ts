export type MessageThreadKind = 'provider' | 'nurse';

export type MessageParticipantRole = 'client' | 'provider' | 'nurse';

export const PROVIDER_SENDER_ID = 'sir-larry';
export const PROVIDER_SENDER_NAME = 'Sir Larry, NP';

export interface MessageThread {
  id: string;
  threadKind: MessageThreadKind;
  clientId: string;
  nurseId?: string;
  appointmentId?: string;
  subject: string;
  lastMessageAt?: string;
  lastMessagePreview: string;
  lastSenderRole?: MessageParticipantRole;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  senderRole: MessageParticipantRole;
  senderId: string;
  senderName: string;
  body: string;
  appointmentId?: string;
  clientMessageId: string;
  createdAt: string;
}

export interface ThreadReadState {
  threadId: string;
  readerRole: MessageParticipantRole;
  readerId: string;
  lastReadAt: string;
}

export interface MessageViewer {
  role: MessageParticipantRole;
  actorId: string;
}

export interface ThreadListItem {
  thread: MessageThread;
  unreadCount: number;
  lastMessage?: ChatMessage;
  messageCount: number;
  /** True when the provider is viewing a client<->nurse thread for clinical oversight. */
  isOversightThread: boolean;
}
