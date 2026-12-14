import { Image } from 'expo-image';
import {
  ArrowUp,
  Calendar,
  Check,
  CheckCheck,
  ChevronLeft,
  Eye,
  Phone,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { getNursePortrait, getSirLarryPortrait } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { MODAL_SUPPORTED_ORIENTATIONS, useResponsive } from '@/hooks/useResponsive';
import {
  findCanonicalThread,
  getThreadMessages,
  isOversightThreadForViewer,
} from '@/engine/messagingEngine';
import {
  dialCareContact,
  getCareContact,
  openSmsContact,
  triggerHaptic,
} from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { ChatMessage, MessageParticipantRole, MessageThreadKind } from '@/types/messaging';
import { PROVIDER_SENDER_ID, PROVIDER_SENDER_NAME } from '@/types/messaging';

interface ConciergeMessageSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Optional explicit canonical thread ID (used by inboxes) */
  threadId?: string;
  /** 'sir-larry' or a nurse ID from state.nurses */
  recipientId?: string;
  recipientName?: string;
  /** Client ID the thread belongs to; defaults to activeClient.id */
  clientId?: string;
  /** Optional linked appointment context */
  appointmentId?: string;
  /** Override viewer role/actor when opening from a specific role surface */
  viewerRole?: MessageParticipantRole;
  viewerActorId?: string;
  contextSubtitle?: string;
  clientFirstName?: string;
}

function getQuickReplies(
  viewerRole: MessageParticipantRole,
  threadKind: MessageThreadKind,
): string[] {
  if (viewerRole === 'provider') {
    return [
      'Hold your current dose — looks right on track.',
      'Let’s review this on our next check-in.',
      'Noted in your chart — care team is updated.',
    ];
  }
  if (viewerRole === 'nurse') {
    return [
      'Confirmed — I will arrive right on schedule.',
      'Vial is verified in cold-chain transport (4 °C).',
      'Happy to shift by 15 minutes — see you then!',
    ];
  }
  if (threadKind === 'provider') {
    return [
      'Question about my current dose',
      'Energy felt strong at 3 PM today',
      'Can we review my next lab panel?',
    ];
  }
  return [
    'Gate code is 4412 — buzz concierge',
    'I’m ready whenever you arrive',
    'Can we shift timing by 15 minutes?',
  ];
}

function formatDayDivider(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'Yesterday';

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getDayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function isCloseInTime(prevIso: string, nextIso: string): boolean {
  const diff = Math.abs(Date.parse(nextIso) - Date.parse(prevIso));
  return !Number.isNaN(diff) && diff < 5 * 60 * 1000;
}

export function ConciergeMessageSheet({
  visible,
  onClose,
  threadId,
  recipientId = PROVIDER_SENDER_ID,
  recipientName,
  clientId,
  appointmentId,
  viewerRole,
  viewerActorId,
  contextSubtitle,
  clientFirstName,
}: ConciergeMessageSheetProps) {
  const {
    state,
    activeClient,
    activeNurse,
    getOrCreateMessageThread,
    sendMessage,
    markThreadRead,
  } = useApp();

  const { isTablet } = useResponsive();
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lastMarkedCountRef = useRef<number>(-1);
  const chatMaxWidth = isTablet ? 820 : undefined;

  const resolvedViewerRole: MessageParticipantRole = viewerRole ?? state.role;
  const resolvedViewerActorId = useMemo(() => {
    if (viewerActorId) return viewerActorId;
    if (resolvedViewerRole === 'client') return activeClient?.id ?? state.activeClientId;
    if (resolvedViewerRole === 'nurse') return activeNurse?.id ?? state.activeNurseId;
    return PROVIDER_SENDER_ID;
  }, [
    viewerActorId,
    resolvedViewerRole,
    activeClient?.id,
    state.activeClientId,
    activeNurse?.id,
    state.activeNurseId,
  ]);

  const resolvedViewerName = useMemo(() => {
    if (resolvedViewerRole === 'provider') return PROVIDER_SENDER_NAME;
    if (resolvedViewerRole === 'nurse') {
      const nurse = state.nurses.find((n) => n.id === resolvedViewerActorId) ?? activeNurse;
      return nurse?.fullName ?? 'Concierge RN';
    }
    const client = state.clients.find((c) => c.id === resolvedViewerActorId) ?? activeClient;
    return client?.fullName ?? clientFirstName ?? 'Client';
  }, [
    resolvedViewerRole,
    resolvedViewerActorId,
    state.nurses,
    state.clients,
    activeNurse,
    activeClient,
    clientFirstName,
  ]);

  const existingThread = useMemo(() => {
    if (threadId) {
      return state.messageThreads.find((t) => t.id === threadId);
    }
    const targetClientId = clientId ?? activeClient?.id ?? state.activeClientId;
    const kind: MessageThreadKind =
      recipientId === PROVIDER_SENDER_ID ? 'provider' : 'nurse';
    return findCanonicalThread(
      state.messageThreads,
      kind,
      targetClientId,
      kind === 'nurse' ? recipientId : undefined,
    );
  }, [
    threadId,
    state.messageThreads,
    clientId,
    activeClient?.id,
    state.activeClientId,
    recipientId,
  ]);

  const targetClientId =
    existingThread?.clientId ?? clientId ?? activeClient?.id ?? state.activeClientId;
  const threadKind: MessageThreadKind =
    existingThread?.threadKind ??
    (recipientId === PROVIDER_SENDER_ID ? 'provider' : 'nurse');
  const targetNurseId =
    existingThread?.nurseId ?? (threadKind === 'nurse' ? recipientId : undefined);

  const clientRecord = useMemo(
    () => state.clients.find((c) => c.id === targetClientId),
    [state.clients, targetClientId],
  );
  const nurseRecord = useMemo(
    () => (targetNurseId ? state.nurses.find((n) => n.id === targetNurseId) : undefined),
    [state.nurses, targetNurseId],
  );

  const linkedAppointmentId = appointmentId ?? existingThread?.appointmentId;
  const linkedAppointment = useMemo(
    () =>
      linkedAppointmentId
        ? state.appointments.find((a) => a.id === linkedAppointmentId)
        : undefined,
    [state.appointments, linkedAppointmentId],
  );

  const messages = useMemo(
    () => (existingThread ? getThreadMessages(state.messages, existingThread.id) : []),
    [existingThread, state.messages],
  );

  // Check if counterparty has read the latest outgoing message
  const counterpartyLastReadMs = useMemo(() => {
    if (!existingThread) return 0;
    const states = state.threadReadStates.filter(
      (rs) =>
        rs.threadId === existingThread.id &&
        !(rs.readerRole === resolvedViewerRole && rs.readerId === resolvedViewerActorId),
    );
    let maxMs = 0;
    for (const rs of states) {
      const ms = Date.parse(rs.lastReadAt);
      if (!Number.isNaN(ms) && ms > maxMs) maxMs = ms;
    }
    return maxMs;
  }, [existingThread, state.threadReadStates, resolvedViewerRole, resolvedViewerActorId]);

  // Mark thread read when opened and whenever new messages arrive while open
  useEffect(() => {
    if (!visible) {
      lastMarkedCountRef.current = -1;
      return;
    }
    if (!existingThread) return;
    if (lastMarkedCountRef.current === messages.length) return;

    lastMarkedCountRef.current = messages.length;
    markThreadRead({
      threadId: existingThread.id,
      readerRole: resolvedViewerRole,
      readerId: resolvedViewerActorId,
    });
  }, [
    visible,
    existingThread,
    messages.length,
    markThreadRead,
    resolvedViewerRole,
    resolvedViewerActorId,
  ]);

  // Auto-scroll to latest message on open or message send
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [visible, messages.length]);

  const isOversight = existingThread
    ? isOversightThreadForViewer(existingThread, {
        role: resolvedViewerRole,
        actorId: resolvedViewerActorId,
      })
    : resolvedViewerRole === 'provider' && threadKind === 'nurse';

  const headerInfo = useMemo(() => {
    if (resolvedViewerRole === 'client') {
      if (threadKind === 'provider') {
        const contact = getCareContact(PROVIDER_SENDER_ID);
        return {
          title: recipientName ?? PROVIDER_SENDER_NAME,
          subtitle: contextSubtitle ?? 'Clinical Director · ~30 min response',
          phone: contact.phone,
          portrait: getSirLarryPortrait(),
          online: true,
        };
      }
      const fallbackContact = getCareContact(targetNurseId);
      const name = recipientName ?? nurseRecord?.fullName ?? fallbackContact.name;
      return {
        title: name,
        subtitle:
          contextSubtitle ??
          (nurseRecord
            ? `${nurseRecord.credentials} · ${nurseRecord.available ? 'On shift' : 'Next opening'}`
            : fallbackContact.roleLabel),
        phone: fallbackContact.phone,
        portrait: getNursePortrait(targetNurseId ?? 'nurse-maya', name),
        online: nurseRecord?.available ?? true,
      };
    }

    const clientName = clientRecord?.fullName ?? recipientName ?? 'Client';
    const subtitleText =
      contextSubtitle ??
      (isOversight && nurseRecord
        ? `With ${nurseRecord.fullName} · Oversight`
        : clientRecord?.location
          ? `${clientRecord.occupation || 'Private Client'} · ${clientRecord.location}`
          : 'Private Longevity Client');

    return {
      title: clientName,
      subtitle: subtitleText,
      phone: clientRecord?.phone || '+14155550101',
      portrait:
        threadKind === 'nurse' && nurseRecord
          ? getNursePortrait(nurseRecord.id, nurseRecord.fullName)
          : getSirLarryPortrait(),
      online: true,
    };
  }, [
    resolvedViewerRole,
    threadKind,
    recipientName,
    contextSubtitle,
    targetNurseId,
    nurseRecord,
    clientRecord,
    isOversight,
  ]);

  const quickReplies = useMemo(
    () => getQuickReplies(resolvedViewerRole, threadKind),
    [resolvedViewerRole, threadKind],
  );

  const handleSend = (textToSend?: string) => {
    const clean = (textToSend ?? draft).trim();
    if (!clean) return;

    triggerHaptic('success');

    const thread =
      existingThread ??
      getOrCreateMessageThread({
        kind: threadKind,
        clientId: targetClientId,
        nurseId: targetNurseId,
        appointmentId: linkedAppointmentId,
        subject:
          threadKind === 'provider'
            ? 'Clinical Concierge Desk'
            : nurseRecord?.fullName ?? recipientName ?? 'Nurse Care Thread',
      });

    sendMessage({
      threadId: thread.id,
      body: clean,
      senderRole: resolvedViewerRole,
      senderId: resolvedViewerActorId,
      senderName: resolvedViewerName,
      appointmentId: linkedAppointmentId,
    });

    setDraft('');
  };

  const getAvatarForMessage = (msg: ChatMessage) => {
    if (msg.senderRole === 'provider') return getSirLarryPortrait();
    if (msg.senderRole === 'nurse') return getNursePortrait(msg.senderId, msg.senderName);
    return null;
  };

  const getInitials = (name: string) => {
    const clean = name.replace(/,.*$/, '').trim();
    const parts = clean.split(/\s+/);
    if (parts.length <= 1) return (parts[0] ?? 'NL').slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      supportedOrientations={[...MODAL_SUPPORTED_ORIENTATIONS]}
      onRequestClose={onClose}
    >
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.root}>
        {/* Full-Screen Top Navigation Bar */}
        <View style={styles.headerOuter}>
          <View style={[styles.header, chatMaxWidth ? { maxWidth: chatMaxWidth } : undefined]}>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              onClose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Back to messages"
            hitSlop={8}
            className="h-10 w-10 items-center justify-center rounded-full active:bg-surface"
          >
            <ChevronLeft size={24} color={Palette.ink} strokeWidth={2.2} />
          </Pressable>

          <View className="ml-1 flex-1 flex-row items-center gap-3 pr-2">
            <View className="relative">
              <Image
                source={headerInfo.portrait}
                contentFit="cover"
                contentPosition="top"
                style={{ width: 42, height: 42, borderRadius: 21 }}
              />
              {headerInfo.online ? (
                <View className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand-500" />
              ) : null}
            </View>

            <View className="flex-1">
              <Text
                numberOfLines={1}
                className="font-serif text-[19px] leading-[23px] text-ink"
              >
                {headerInfo.title}
              </Text>
              <Text
                numberOfLines={1}
                className="font-sans-medium text-[12px] text-ink-muted"
              >
                {headerInfo.subtitle}
              </Text>
            </View>
          </View>

          {/* Compact Native Call & SMS Icon Actions */}
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() =>
                void openSmsContact({ name: headerInfo.title, phone: headerInfo.phone })
              }
              accessibilityRole="button"
              accessibilityLabel={`Text ${headerInfo.title} via SMS`}
              className="h-10 w-10 items-center justify-center rounded-full border border-border bg-surface active:bg-stone"
            >
              <Smartphone size={17} color={Palette.forest} strokeWidth={2} />
            </Pressable>
            <Pressable
              onPress={() =>
                void dialCareContact({ name: headerInfo.title, phone: headerInfo.phone })
              }
              accessibilityRole="button"
              accessibilityLabel={`Call ${headerInfo.title}`}
              className="h-10 w-10 items-center justify-center rounded-full bg-forest active:bg-forest-soft"
            >
              <Phone size={16} color="#FFFFFF" strokeWidth={2} />
            </Pressable>
          </View>
          </View>
        </View>

        {/* Contextual Bar (Oversight or Linked Visit) */}
        {isOversight ? (
          <View className="border-b border-border bg-amber-50/70">
            <View
              style={chatMaxWidth ? { maxWidth: chatMaxWidth, alignSelf: 'center', width: '100%' } : undefined}
              className="flex-row items-center gap-2 px-4 py-2"
            >
              <Eye size={13} color={Palette.amberText} />
              <Text
                numberOfLines={1}
                className="flex-1 font-sans-medium text-[12px] text-amber-900"
              >
                Clinical oversight · replies are signed as {PROVIDER_SENDER_NAME}
              </Text>
            </View>
          </View>
        ) : linkedAppointment ? (
          <View className="border-b border-brand-200/70 bg-brand-50/80">
            <View
              style={chatMaxWidth ? { maxWidth: chatMaxWidth, alignSelf: 'center', width: '100%' } : undefined}
              className="flex-row items-center justify-between px-4 py-2"
            >
              <View className="flex-1 flex-row items-center gap-2 pr-2">
                <Calendar size={13} color={Palette.forest} />
                <Text
                  numberOfLines={1}
                  className="flex-1 font-sans-semibold text-[12px] text-forest"
                >
                  {linkedAppointment.title} · {linkedAppointment.dateLabel} ({linkedAppointment.timeSlot})
                </Text>
              </View>
              <Badge
                label={linkedAppointment.status.replace('_', ' ')}
                tone={linkedAppointment.status === 'en_route' ? 'green' : 'neutral'}
              />
            </View>
          </View>
        ) : null}

        {/* Chat Canvas + Keyboard-Aware Docked Composer */}
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            ref={scrollRef}
            style={styles.chatCanvas}
            contentContainerStyle={[
              styles.chatContent,
              chatMaxWidth
                ? { maxWidth: chatMaxWidth, width: '100%', alignSelf: 'center', paddingHorizontal: 24 }
                : undefined,
            ]}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              scrollRef.current?.scrollToEnd({ animated: false });
            }}
          >
            {/* Private Concierge Trust Pill */}
            <View className="mb-4 items-center">
              <View className="flex-row items-center gap-1.5 rounded-full border border-border/80 bg-white/85 px-3.5 py-1.5">
                <ShieldCheck size={12} color={Palette.brand600} />
                <Text className="font-sans-medium text-[11px] text-ink-muted">
                  Private NovaLife Care Thread · Synced live
                </Text>
              </View>
            </View>

            {messages.length === 0 ? (
              <View className="my-auto items-center px-6 py-12">
                <View className="h-14 w-14 items-center justify-center rounded-full border border-border bg-white">
                  <Sparkles size={22} color={Palette.forest} />
                </View>
                <Text className="mt-4 text-center font-serif text-[21px] text-ink">
                  Direct Concierge Line
                </Text>
                <Text className="mt-1.5 max-w-[280px] text-center font-sans text-[13.5px] leading-[20px] text-ink-secondary">
                  {resolvedViewerRole === 'client' && threadKind === 'nurse'
                    ? `Ask ${headerInfo.title.split(',')[0]} about visit timing, cold-chain prep, or arrival details before requesting.`
                    : `Start a live synced conversation with ${headerInfo.title.split(',')[0]}.`}
                </Text>
              </View>
            ) : (
              <View>
                {messages.map((msg, idx) => {
                  const prev = idx > 0 ? messages[idx - 1] : undefined;
                  const next = idx < messages.length - 1 ? messages[idx + 1] : undefined;

                  const showDayDivider = !prev || getDayKey(prev.createdAt) !== getDayKey(msg.createdAt);
                  const isOwn =
                    msg.senderRole === resolvedViewerRole &&
                    msg.senderId === resolvedViewerActorId;

                  const sameAsPrev =
                    Boolean(prev) &&
                    !showDayDivider &&
                    prev!.senderRole === msg.senderRole &&
                    prev!.senderId === msg.senderId &&
                    isCloseInTime(prev!.createdAt, msg.createdAt);

                  const sameAsNext =
                    Boolean(next) &&
                    getDayKey(next!.createdAt) === getDayKey(msg.createdAt) &&
                    next!.senderRole === msg.senderRole &&
                    next!.senderId === msg.senderId &&
                    isCloseInTime(msg.createdAt, next!.createdAt);

                  const showSenderHeader = !isOwn && !sameAsPrev;
                  const showTimestamp = !sameAsNext;
                  const showAvatar = !isOwn && !sameAsNext;

                  const roleLabel =
                    msg.senderRole === 'provider'
                      ? 'Clinical Desk'
                      : msg.senderRole === 'nurse'
                        ? 'RN'
                        : 'Client';

                  const avatarSource = getAvatarForMessage(msg);
                  const isSeen =
                    isOwn &&
                    counterpartyLastReadMs > 0 &&
                    Date.parse(msg.createdAt) <= counterpartyLastReadMs;

                  return (
                    <View key={msg.id}>
                      {showDayDivider ? (
                        <View className="my-4 items-center">
                          <View className="rounded-full bg-stone/80 px-3 py-1">
                            <Text className="font-sans-semibold text-[11px] text-ink-muted">
                              {formatDayDivider(msg.createdAt)}
                            </Text>
                          </View>
                        </View>
                      ) : null}

                      <View
                        className={`${sameAsPrev ? 'mt-1' : 'mt-3.5'} ${
                          isOwn ? 'items-end' : 'items-start'
                        }`}
                      >
                        {showSenderHeader ? (
                          <Text className="mb-1 ml-10 font-sans-semibold text-[11px] text-ink-muted">
                            {msg.senderName} · {roleLabel}
                          </Text>
                        ) : null}

                        <View
                          className={`flex-row items-end gap-2 ${
                            isOwn ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {!isOwn ? (
                            <View className="w-7 items-center">
                              {showAvatar ? (
                                avatarSource ? (
                                  <Image
                                    source={avatarSource}
                                    contentFit="cover"
                                    contentPosition="top"
                                    style={{ width: 28, height: 28, borderRadius: 14 }}
                                  />
                                ) : (
                                  <View className="h-7 w-7 items-center justify-center rounded-full border border-border bg-white">
                                    <Text className="font-sans-bold text-[10px] text-forest">
                                      {getInitials(msg.senderName)}
                                    </Text>
                                  </View>
                                )
                              ) : null}
                            </View>
                          ) : null}

                          <View
                            style={[
                              isOwn ? styles.ownBubble : styles.incomingBubble,
                              isTablet ? { maxWidth: 520 } : undefined,
                            ]}
                            className={
                              isOwn
                                ? `max-w-[78%] rounded-[20px] px-4 py-2.5 ${
                                    sameAsNext ? 'rounded-br-[14px]' : 'rounded-br-[5px]'
                                  }`
                                : `max-w-[78%] rounded-[20px] px-4 py-2.5 ${
                                    sameAsNext ? 'rounded-bl-[14px]' : 'rounded-bl-[5px]'
                                  }`
                            }
                          >
                            <Text
                              className={`font-sans text-[15px] leading-[21px] ${
                                isOwn ? 'text-white' : 'text-ink'
                              }`}
                            >
                              {msg.body}
                            </Text>
                          </View>
                        </View>

                        {showTimestamp ? (
                          <View
                            className={`mt-1 flex-row items-center gap-1 ${
                              isOwn ? 'pr-1' : 'ml-10'
                            }`}
                          >
                            <Text className="font-sans text-[10.5px] text-ink-muted">
                              {formatTimeOnly(msg.createdAt)}
                            </Text>
                            {isOwn ? (
                              isSeen ? (
                                <CheckCheck size={12} color={Palette.brand600} strokeWidth={2.2} />
                              ) : (
                                <Check size={12} color={Palette.inkMuted} strokeWidth={2.2} />
                              )
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Bottom Docked Composer */}
          <View style={styles.composerTray}>
            <View style={chatMaxWidth ? { maxWidth: chatMaxWidth, width: '100%', alignSelf: 'center' } : undefined}>
            {/* Subtle Quick Replies — hidden while typing */}
            {draft.length === 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.quickReplyRow}
              >
                {quickReplies.map((reply) => (
                  <Pressable
                    key={reply}
                    onPress={() => handleSend(reply)}
                    className="rounded-full border border-border bg-surface px-3.5 py-1.5 active:bg-brand-50"
                  >
                    <Text className="font-sans-medium text-[12.5px] text-ink-secondary">
                      {reply}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <View className="flex-row items-end gap-2 px-4 pb-2 pt-2">
              <View style={styles.inputPill}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={
                    isOversight
                      ? `Reply as ${PROVIDER_SENDER_NAME}...`
                      : `Message ${headerInfo.title.split(',')[0]}...`
                  }
                  placeholderTextColor={Palette.inkMuted}
                  multiline
                  maxLength={1200}
                  textAlignVertical="center"
                  style={styles.textInput}
                />
                <Pressable
                  onPress={() => handleSend()}
                  disabled={!draft.trim()}
                  accessibilityRole="button"
                  accessibilityLabel="Send message"
                  style={[
                    styles.sendButton,
                    draft.trim() ? styles.sendButtonActive : styles.sendButtonIdle,
                  ]}
                >
                  <ArrowUp
                    size={18}
                    color={draft.trim() ? '#FFFFFF' : Palette.inkMuted}
                    strokeWidth={2.5}
                  />
                </Pressable>
              </View>
            </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.card,
  },
  flex: {
    flex: 1,
  },
  headerOuter: {
    backgroundColor: Palette.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chatCanvas: {
    flex: 1,
    backgroundColor: Palette.surface,
  },
  chatContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
  },
  ownBubble: {
    backgroundColor: Palette.forest,
    shadowColor: Palette.obsidian,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  incomingBubble: {
    backgroundColor: Palette.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.border,
    shadowColor: Palette.obsidian,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  composerTray: {
    backgroundColor: Palette.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.border,
    paddingTop: 6,
  },
  quickReplyRow: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 2,
    gap: 8,
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 26,
    paddingLeft: 16,
    paddingRight: 5,
    paddingVertical: 5,
    minHeight: 46,
  },
  textInput: {
    flex: 1,
    maxHeight: 112,
    paddingTop: Platform.OS === 'ios' ? 7 : 5,
    paddingBottom: Platform.OS === 'ios' ? 7 : 5,
    paddingRight: 8,
    fontSize: 15,
    lineHeight: 20,
    color: Palette.ink,
    fontFamily: 'PlusJakartaSans_400Regular',
  },
  sendButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActive: {
    backgroundColor: Palette.forest,
  },
  sendButtonIdle: {
    backgroundColor: Palette.surfaceMuted,
  },
});
