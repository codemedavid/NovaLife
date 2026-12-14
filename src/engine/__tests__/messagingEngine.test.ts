import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCanonicalThreadId,
  canViewerAccessThread,
  getThreadMessages,
  getTotalUnreadCount,
  getUnreadCountForThread,
  listVisibleThreads,
  reconcileIncomingMessage,
  resolveOrCreateThread,
  upsertReadState,
} from '../messagingEngine';
import type {
  ChatMessage,
  MessageThread,
  MessageViewer,
  ThreadReadState,
} from '../../types/messaging';
import { PROVIDER_SENDER_ID, PROVIDER_SENDER_NAME } from '../../types/messaging';

function makeMessage(overrides: Partial<ChatMessage> & Pick<ChatMessage, 'id' | 'threadId'>): ChatMessage {
  return {
    senderRole: 'client',
    senderId: 'client-marcus',
    senderName: 'Marcus Vance',
    body: 'Hello team',
    clientMessageId: `cmsg-${overrides.id}`,
    createdAt: '2026-12-12T10:00:00.000Z',
    ...overrides,
  };
}

describe('messagingEngine invariants', () => {
  it('enforces canonical thread uniqueness for (client, provider) and (client, nurse)', () => {
    const first = resolveOrCreateThread([], {
      kind: 'provider',
      clientId: 'client-marcus',
      subject: 'Clinical Concierge',
      nowIso: '2026-12-12T08:00:00.000Z',
    });
    assert.equal(first.created, true);
    assert.equal(first.thread.id, buildCanonicalThreadId('provider', 'client-marcus'));

    const duplicate = resolveOrCreateThread(first.threads, {
      kind: 'provider',
      clientId: 'client-marcus',
      subject: 'Different subject',
      nowIso: '2026-12-12T09:00:00.000Z',
    });
    assert.equal(duplicate.created, false);
    assert.equal(duplicate.threads.length, 1);
    assert.equal(duplicate.thread.id, first.thread.id);

    const nurseFirst = resolveOrCreateThread(duplicate.threads, {
      kind: 'nurse',
      clientId: 'client-marcus',
      nurseId: 'nurse-maya',
      appointmentId: 'appt-1',
      nowIso: '2026-12-12T09:30:00.000Z',
    });
    assert.equal(nurseFirst.created, true);
    assert.equal(nurseFirst.threads.length, 2);

    const nurseDup = resolveOrCreateThread(nurseFirst.threads, {
      kind: 'nurse',
      clientId: 'client-marcus',
      nurseId: 'nurse-maya',
      nowIso: '2026-12-12T09:45:00.000Z',
    });
    assert.equal(nurseDup.created, false);
    assert.equal(nurseDup.threads.length, 2);

    let threwOnMissingNurse = false;
    try {
      buildCanonicalThreadId('nurse', 'client-marcus');
    } catch {
      threwOnMissingNurse = true;
    }
    assert.ok(threwOnMissingNurse);
  });

  it('strictly isolates threads by role (client, nurse, provider oversight)', () => {
    const marcusProvider: MessageThread = {
      id: 'thr-provider-client-marcus',
      threadKind: 'provider',
      clientId: 'client-marcus',
      subject: 'Sir Larry Clinical Desk',
      lastMessageAt: '2026-12-12T10:00:00.000Z',
      lastMessagePreview: 'Dose question',
      lastSenderRole: 'client',
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z',
    };
    const elenaProvider: MessageThread = {
      id: 'thr-provider-client-elena',
      threadKind: 'provider',
      clientId: 'client-elena',
      subject: 'Sir Larry Clinical Desk',
      lastMessageAt: '2026-12-12T11:00:00.000Z',
      lastMessagePreview: 'Ready for kickoff',
      lastSenderRole: 'client',
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-12T11:00:00.000Z',
    };
    const marcusMaya: MessageThread = {
      id: 'thr-nurse-client-marcus--nurse-maya',
      threadKind: 'nurse',
      clientId: 'client-marcus',
      nurseId: 'nurse-maya',
      subject: 'Maya Santos, RN',
      lastMessageAt: '2026-12-12T12:00:00.000Z',
      lastMessagePreview: 'Gate code 4412',
      lastSenderRole: 'client',
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-12T12:00:00.000Z',
    };
    const elenaJordan: MessageThread = {
      id: 'thr-nurse-client-elena--nurse-jordan',
      threadKind: 'nurse',
      clientId: 'client-elena',
      nurseId: 'nurse-jordan',
      subject: 'Jordan Alvarez, RN',
      lastMessageAt: '2026-12-12T09:00:00.000Z',
      lastMessagePreview: 'Morning labs',
      lastSenderRole: 'client',
      createdAt: '2026-12-12T08:00:00.000Z',
      updatedAt: '2026-12-12T09:00:00.000Z',
    };

    const allThreads = [marcusProvider, elenaProvider, marcusMaya, elenaJordan];

    const marcusViewer: MessageViewer = { role: 'client', actorId: 'client-marcus' };
    const mayaViewer: MessageViewer = { role: 'nurse', actorId: 'nurse-maya' };
    const providerViewer: MessageViewer = { role: 'provider', actorId: PROVIDER_SENDER_ID };

    // Client sees ONLY their own threads (never Elena's)
    const marcusInbox = listVisibleThreads(allThreads, [], [], marcusViewer);
    assert.deepEqual(
      marcusInbox.map((item) => item.thread.id),
      [marcusMaya.id, marcusProvider.id],
    );
    assert.equal(canViewerAccessThread(elenaProvider, marcusViewer), false);
    assert.equal(canViewerAccessThread(elenaJordan, marcusViewer), false);

    // Nurse sees ONLY threads where they are the assigned/requested nurse
    const mayaInbox = listVisibleThreads(allThreads, [], [], mayaViewer);
    assert.deepEqual(
      mayaInbox.map((item) => item.thread.id),
      [marcusMaya.id],
    );
    assert.equal(canViewerAccessThread(marcusProvider, mayaViewer), false);
    assert.equal(canViewerAccessThread(elenaJordan, mayaViewer), false);

    // Provider sees all threads, with nurse threads explicitly flagged as oversight
    const providerInbox = listVisibleThreads(allThreads, [], [], providerViewer);
    assert.equal(providerInbox.length, 4);
    assert.equal(providerInbox[0].thread.id, marcusMaya.id);
    assert.equal(providerInbox[0].isOversightThread, true);
    assert.equal(providerInbox[1].thread.id, elenaProvider.id);
    assert.equal(providerInbox[1].isOversightThread, false);
  });

  it('computes unread counts strictly for non-senders and resets cleanly on markRead', () => {
    const { thread, threads } = resolveOrCreateThread([], {
      kind: 'provider',
      clientId: 'client-marcus',
      nowIso: '2026-12-12T08:00:00.000Z',
    });

    const m1 = makeMessage({
      id: 'm1',
      threadId: thread.id,
      senderRole: 'client',
      senderId: 'client-marcus',
      body: 'First question',
      createdAt: '2026-12-12T09:00:00.000Z',
    });
    const m2 = makeMessage({
      id: 'm2',
      threadId: thread.id,
      senderRole: 'client',
      senderId: 'client-marcus',
      body: 'Second question',
      createdAt: '2026-12-12T09:05:00.000Z',
    });
    const m3 = makeMessage({
      id: 'm3',
      threadId: thread.id,
      senderRole: 'provider',
      senderId: PROVIDER_SENDER_ID,
      senderName: PROVIDER_SENDER_NAME,
      body: 'All good, stay at 250 mcg.',
      createdAt: '2026-12-12T09:10:00.000Z',
    });

    const messages = [m1, m2, m3];
    const providerViewer: MessageViewer = { role: 'provider', actorId: PROVIDER_SENDER_ID };
    const clientViewer: MessageViewer = { role: 'client', actorId: 'client-marcus' };

    // Before reading: provider has 2 unread (m1, m2; not m3), client has 1 unread (m3; not m1/m2)
    assert.equal(getUnreadCountForThread(thread, messages, [], providerViewer), 2);
    assert.equal(getUnreadCountForThread(thread, messages, [], clientViewer), 1);

    // Provider marks read at 09:06 -> m1 & m2 cleared (0 unread)
    let readStates: ThreadReadState[] = [];
    readStates = upsertReadState(readStates, {
      threadId: thread.id,
      readerRole: 'provider',
      readerId: PROVIDER_SENDER_ID,
      lastReadAt: '2026-12-12T09:06:00.000Z',
    });
    assert.equal(getUnreadCountForThread(thread, messages, readStates, providerViewer), 0);

    // Out-of-order older read state must NEVER roll watermark backwards
    readStates = upsertReadState(readStates, {
      threadId: thread.id,
      readerRole: 'provider',
      readerId: PROVIDER_SENDER_ID,
      lastReadAt: '2026-12-12T09:01:00.000Z',
    });
    assert.equal(getUnreadCountForThread(thread, messages, readStates, providerViewer), 0);

    // New client message after watermark increments unread to 1
    const m4 = makeMessage({
      id: 'm4',
      threadId: thread.id,
      senderRole: 'client',
      senderId: 'client-marcus',
      body: 'Thanks!',
      createdAt: '2026-12-12T09:15:00.000Z',
    });
    assert.equal(getTotalUnreadCount(threads, [...messages, m4], readStates, providerViewer), 1);
  });

  it('deduplicates idempotent retries and preserves latest preview under out-of-order arrival', () => {
    const init = resolveOrCreateThread([], {
      kind: 'nurse',
      clientId: 'client-marcus',
      nurseId: 'nurse-maya',
      nowIso: '2026-12-12T08:00:00.000Z',
    });

    const latestMsg = makeMessage({
      id: 'msg-2',
      threadId: init.thread.id,
      clientMessageId: 'idem-2',
      body: 'See you at 8:00 AM',
      createdAt: '2026-12-12T10:15:00.000Z',
    });

    const step1 = reconcileIncomingMessage(
      { threads: init.threads, messages: [] },
      latestMsg,
    );
    assert.equal(step1.inserted, true);
    assert.equal(step1.messages.length, 1);
    assert.equal(step1.threads[0].lastMessagePreview, 'See you at 8:00 AM');

    // Duplicate send with same clientMessageId but different server/temp id -> rejected cleanly
    const dupRetry = reconcileIncomingMessage(
      step1,
      makeMessage({
        id: 'msg-2-retry',
        threadId: init.thread.id,
        clientMessageId: 'idem-2',
        body: 'See you at 8:00 AM',
        createdAt: '2026-12-12T10:15:01.000Z',
      }),
    );
    assert.equal(dupRetry.inserted, false);
    assert.equal(dupRetry.messages.length, 1);

    // Earlier message arriving late -> inserted in chronological order, but does NOT clobber latest preview
    const olderLateMsg = makeMessage({
      id: 'msg-1',
      threadId: init.thread.id,
      clientMessageId: 'idem-1',
      body: 'Are you available tomorrow?',
      createdAt: '2026-12-12T10:05:00.000Z',
    });
    const step3 = reconcileIncomingMessage(dupRetry, olderLateMsg);
    assert.equal(step3.inserted, true);
    assert.equal(step3.messages.length, 2);
    assert.equal(step3.threads[0].lastMessagePreview, 'See you at 8:00 AM');
    assert.deepEqual(
      getThreadMessages(step3.messages, init.thread.id).map((m) => m.id),
      ['msg-1', 'msg-2'],
    );

    // Blank message is rejected
    const blankAttempt = reconcileIncomingMessage(
      step3,
      makeMessage({
        id: 'msg-blank',
        threadId: init.thread.id,
        clientMessageId: 'idem-blank',
        body: '   ',
      }),
    );
    assert.equal(blankAttempt.inserted, false);
    assert.equal(blankAttempt.messages.length, 2);
  });
});
