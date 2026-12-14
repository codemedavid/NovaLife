import type {
  ChatMessage,
  MessageThread,
  MessageThreadKind,
  MessageViewer,
  ThreadListItem,
  ThreadReadState,
} from '@/types/messaging';

export function buildCanonicalThreadId(
  kind: MessageThreadKind,
  clientId: string,
  nurseId?: string,
): string {
  if (kind === 'provider') {
    return `thr-provider-${clientId}`;
  }
  if (!nurseId) {
    throw new Error('Nurse thread requires a nurseId');
  }
  return `thr-nurse-${clientId}--${nurseId}`;
}

export function findCanonicalThread(
  threads: MessageThread[],
  kind: MessageThreadKind,
  clientId: string,
  nurseId?: string,
): MessageThread | undefined {
  return threads.find((thread) => {
    if (thread.threadKind !== kind || thread.clientId !== clientId) {
      return false;
    }
    if (kind === 'provider') {
      return !thread.nurseId;
    }
    return thread.nurseId === nurseId;
  });
}

export interface ResolveThreadParams {
  kind: MessageThreadKind;
  clientId: string;
  nurseId?: string;
  appointmentId?: string;
  subject?: string;
  nowIso?: string;
}

export function resolveOrCreateThread(
  threads: MessageThread[],
  params: ResolveThreadParams,
): { thread: MessageThread; threads: MessageThread[]; created: boolean } {
  const existing = findCanonicalThread(threads, params.kind, params.clientId, params.nurseId);
  if (existing) {
    if (params.appointmentId && existing.appointmentId !== params.appointmentId) {
      const updated: MessageThread = {
        ...existing,
        appointmentId: params.appointmentId,
        updatedAt: params.nowIso ?? existing.updatedAt,
      };
      return {
        thread: updated,
        threads: threads.map((t) => (t.id === existing.id ? updated : t)),
        created: false,
      };
    }
    return { thread: existing, threads, created: false };
  }

  const now = params.nowIso ?? new Date().toISOString();
  const thread: MessageThread = {
    id: buildCanonicalThreadId(params.kind, params.clientId, params.nurseId),
    threadKind: params.kind,
    clientId: params.clientId,
    nurseId: params.kind === 'nurse' ? params.nurseId : undefined,
    appointmentId: params.appointmentId,
    subject: params.subject ?? (params.kind === 'provider' ? 'Clinical Concierge Desk' : 'Nurse Care Thread'),
    lastMessagePreview: '',
    createdAt: now,
    updatedAt: now,
  };

  return {
    thread,
    threads: [thread, ...threads],
    created: true,
  };
}

export function canViewerAccessThread(
  thread: MessageThread,
  viewer: MessageViewer,
): boolean {
  if (viewer.role === 'provider') {
    return true;
  }
  if (viewer.role === 'client') {
    return thread.clientId === viewer.actorId;
  }
  if (viewer.role === 'nurse') {
    return thread.threadKind === 'nurse' && thread.nurseId === viewer.actorId;
  }
  return false;
}

export function isOversightThreadForViewer(
  thread: MessageThread,
  viewer: MessageViewer,
): boolean {
  return viewer.role === 'provider' && thread.threadKind === 'nurse';
}

function toEpochMs(iso?: string): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function getThreadMessages(messages: ChatMessage[], threadId: string): ChatMessage[] {
  return messages
    .filter((m) => m.threadId === threadId)
    .sort((a, b) => {
      const diff = toEpochMs(a.createdAt) - toEpochMs(b.createdAt);
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });
}

export function getUnreadCountForThread(
  thread: MessageThread,
  messages: ChatMessage[],
  readStates: ThreadReadState[],
  viewer: MessageViewer,
): number {
  if (!canViewerAccessThread(thread, viewer)) {
    return 0;
  }

  const readState = readStates.find(
    (rs) =>
      rs.threadId === thread.id &&
      rs.readerRole === viewer.role &&
      rs.readerId === viewer.actorId,
  );
  const lastReadMs = toEpochMs(readState?.lastReadAt);

  let unread = 0;
  for (const msg of messages) {
    if (msg.threadId !== thread.id) continue;
    if (msg.senderRole === viewer.role && msg.senderId === viewer.actorId) continue;
    if (toEpochMs(msg.createdAt) > lastReadMs) {
      unread += 1;
    }
  }
  return unread;
}

export function listVisibleThreads(
  threads: MessageThread[],
  messages: ChatMessage[],
  readStates: ThreadReadState[],
  viewer: MessageViewer,
): ThreadListItem[] {
  const items: ThreadListItem[] = [];

  for (const thread of threads) {
    if (!canViewerAccessThread(thread, viewer)) continue;
    const threadMessages = getThreadMessages(messages, thread.id);
    const lastMessage = threadMessages[threadMessages.length - 1];
    items.push({
      thread,
      unreadCount: getUnreadCountForThread(thread, threadMessages, readStates, viewer),
      lastMessage,
      messageCount: threadMessages.length,
      isOversightThread: isOversightThreadForViewer(thread, viewer),
    });
  }

  return items.sort((a, b) => {
    const aTime = toEpochMs(a.lastMessage?.createdAt ?? a.thread.lastMessageAt ?? a.thread.updatedAt);
    const bTime = toEpochMs(b.lastMessage?.createdAt ?? b.thread.lastMessageAt ?? b.thread.updatedAt);
    if (bTime !== aTime) return bTime - aTime;
    return a.thread.id.localeCompare(b.thread.id);
  });
}

export function getTotalUnreadCount(
  threads: MessageThread[],
  messages: ChatMessage[],
  readStates: ThreadReadState[],
  viewer: MessageViewer,
  options?: { includeOversight?: boolean },
): number {
  const includeOversight = options?.includeOversight ?? false;
  let total = 0;

  for (const thread of threads) {
    if (!canViewerAccessThread(thread, viewer)) continue;
    if (!includeOversight && isOversightThreadForViewer(thread, viewer)) continue;
    total += getUnreadCountForThread(thread, messages, readStates, viewer);
  }

  return total;
}

export function reconcileIncomingMessage(
  state: { threads: MessageThread[]; messages: ChatMessage[] },
  incoming: ChatMessage,
): { threads: MessageThread[]; messages: ChatMessage[]; inserted: boolean } {
  const trimmedBody = incoming.body.trim();
  if (!trimmedBody) {
    return { ...state, inserted: false };
  }

  const alreadyExists = state.messages.some(
    (m) =>
      m.id === incoming.id ||
      (m.threadId === incoming.threadId && m.clientMessageId === incoming.clientMessageId),
  );
  if (alreadyExists) {
    return { ...state, inserted: false };
  }

  const normalizedMsg: ChatMessage = {
    ...incoming,
    body: trimmedBody,
  };

  const nextMessages = [...state.messages, normalizedMsg];
  const incomingMs = toEpochMs(normalizedMsg.createdAt);

  const nextThreads = state.threads.map((thread) => {
    if (thread.id !== normalizedMsg.threadId) return thread;
    const currentLastMs = toEpochMs(thread.lastMessageAt);
    const shouldAdvanceSummary = !thread.lastMessageAt || incomingMs >= currentLastMs;

    return {
      ...thread,
      lastMessageAt: shouldAdvanceSummary ? normalizedMsg.createdAt : thread.lastMessageAt,
      lastMessagePreview: shouldAdvanceSummary
        ? trimmedBody.slice(0, 140)
        : thread.lastMessagePreview,
      lastSenderRole: shouldAdvanceSummary ? normalizedMsg.senderRole : thread.lastSenderRole,
      appointmentId: normalizedMsg.appointmentId ?? thread.appointmentId,
      updatedAt: shouldAdvanceSummary ? normalizedMsg.createdAt : thread.updatedAt,
    };
  });

  return {
    threads: nextThreads,
    messages: nextMessages,
    inserted: true,
  };
}

export function upsertReadState(
  readStates: ThreadReadState[],
  next: ThreadReadState,
): ThreadReadState[] {
  const existingIdx = readStates.findIndex(
    (rs) =>
      rs.threadId === next.threadId &&
      rs.readerRole === next.readerRole &&
      rs.readerId === next.readerId,
  );

  if (existingIdx === -1) {
    return [...readStates, next];
  }

  const existing = readStates[existingIdx];
  if (toEpochMs(next.lastReadAt) <= toEpochMs(existing.lastReadAt)) {
    return readStates;
  }

  const copy = [...readStates];
  copy[existingIdx] = next;
  return copy;
}

export function formatMessageTimestamp(iso?: string, now: Date = new Date()): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (sameDay) {
    return timePart;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) {
    return `Yesterday · ${timePart}`;
  }

  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `${datePart} · ${timePart}`;
}
