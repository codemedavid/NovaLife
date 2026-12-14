import { Image } from 'expo-image';
import {
  ChevronRight,
  Eye,
  MessageSquare,
  Search,
  Stethoscope,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { ConciergeMessageSheet } from '@/components/ui/ConciergeMessageSheet';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { getNursePortrait, getSirLarryPortrait } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import {
  formatMessageTimestamp,
  getTotalUnreadCount,
  listVisibleThreads,
} from '@/engine/messagingEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { triggerHaptic } from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { MessageParticipantRole, MessageThreadKind, ThreadListItem } from '@/types/messaging';
import { PROVIDER_SENDER_ID, PROVIDER_SENDER_NAME } from '@/types/messaging';

interface MessagingInboxScreenProps {
  role: MessageParticipantRole;
}

interface ActiveThreadTarget {
  threadId?: string;
  recipientId: string;
  recipientName?: string;
  clientId: string;
  appointmentId?: string;
  contextSubtitle?: string;
}

export function MessagingInboxScreen({ role }: MessagingInboxScreenProps) {
  const { state, activeClient, activeNurse } = useApp();
  const { tabBarBottomClearance } = useResponsive();
  const [providerFilter, setProviderFilter] = useState<'all' | 'direct' | 'oversight'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTarget, setActiveTarget] = useState<ActiveThreadTarget | null>(null);

  const viewerActorId = useMemo(() => {
    if (role === 'client') return activeClient?.id ?? state.activeClientId;
    if (role === 'nurse') return activeNurse?.id ?? state.activeNurseId;
    return PROVIDER_SENDER_ID;
  }, [role, activeClient?.id, state.activeClientId, activeNurse?.id, state.activeNurseId]);

  const viewer = useMemo(
    () => ({ role, actorId: viewerActorId }),
    [role, viewerActorId],
  );

  const visibleThreads = useMemo(
    () =>
      listVisibleThreads(
        state.messageThreads,
        state.messages,
        state.threadReadStates,
        viewer,
      ),
    [state.messageThreads, state.messages, state.threadReadStates, viewer],
  );

  const filteredThreads = useMemo(() => {
    let list = visibleThreads;
    if (role === 'provider') {
      if (providerFilter === 'direct') {
        list = list.filter((item) => !item.isOversightThread);
      } else if (providerFilter === 'oversight') {
        list = list.filter((item) => item.isOversightThread);
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;

    return list.filter((item) => {
      const client = state.clients.find((c) => c.id === item.thread.clientId);
      const nurse = item.thread.nurseId
        ? state.nurses.find((n) => n.id === item.thread.nurseId)
        : undefined;
      const hay = [
        client?.fullName ?? '',
        nurse?.fullName ?? '',
        item.thread.subject,
        item.lastMessage?.body ?? item.thread.lastMessagePreview,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [role, providerFilter, visibleThreads, searchQuery, state.clients, state.nurses]);

  const directUnread = useMemo(
    () =>
      getTotalUnreadCount(
        state.messageThreads,
        state.messages,
        state.threadReadStates,
        viewer,
        { includeOversight: false },
      ),
    [state.messageThreads, state.messages, state.threadReadStates, viewer],
  );

  const openThreadItem = (item: ThreadListItem) => {
    triggerHaptic('selection');
    const client = state.clients.find((c) => c.id === item.thread.clientId);
    const nurse = item.thread.nurseId
      ? state.nurses.find((n) => n.id === item.thread.nurseId)
      : undefined;

    setActiveTarget({
      threadId: item.thread.id,
      recipientId: item.thread.nurseId ?? PROVIDER_SENDER_ID,
      recipientName:
        role === 'client'
          ? item.thread.threadKind === 'provider'
            ? PROVIDER_SENDER_NAME
            : nurse?.fullName
          : client?.fullName,
      clientId: item.thread.clientId,
      appointmentId: item.thread.appointmentId,
    });
  };

  const openNewThread = (params: {
    kind: MessageThreadKind;
    clientId: string;
    nurseId?: string;
    recipientName?: string;
    contextSubtitle?: string;
  }) => {
    triggerHaptic('selection');
    setActiveTarget({
      recipientId: params.kind === 'provider' ? PROVIDER_SENDER_ID : (params.nurseId ?? 'nurse-maya'),
      recipientName: params.recipientName,
      clientId: params.clientId,
      contextSubtitle: params.contextSubtitle,
    });
  };

  const headerMeta = useMemo(() => {
    if (role === 'provider') {
      return {
        title: 'Messages',
        subtitle:
          directUnread > 0
            ? `${directUnread} unread client ${directUnread === 1 ? 'message' : 'messages'}`
            : 'Clinical Desk Inbox',
      };
    }
    if (role === 'nurse') {
      return {
        title: 'Messages',
        subtitle:
          directUnread > 0
            ? `${directUnread} unread client ${directUnread === 1 ? 'note' : 'notes'}`
            : `${activeNurse?.fullName?.split(',')[0] ?? 'Concierge RN'} · Client Inbox`,
      };
    }
    return {
      title: 'Messages',
      subtitle: 'Care Team Concierge',
    };
  }, [role, directUnread, activeNurse?.fullName]);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-surface">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title={headerMeta.title}
          subtitle={headerMeta.subtitle}
          containerVariant="reading"
        />

        <ResponsiveContainer variant="reading" style={{ gap: 20, paddingTop: 4 }}>
          {/* Clean Search Bar */}
          <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-white px-3.5 py-2.5">
            <Search size={16} color={Palette.inkMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={
                role === 'client'
                  ? 'Search messages or nurses...'
                  : 'Search clients, nurses, or messages...'
              }
              placeholderTextColor={Palette.inkMuted}
              className="flex-1 font-sans text-[14px] text-ink"
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <X size={15} color={Palette.inkMuted} />
              </Pressable>
            ) : null}
          </View>
          {/* CLIENT: Direct Clinical Desk + Message Any Nurse Roster */}
          {role === 'client' && activeClient ? (
            <View className="gap-3">
              <Pressable
                onPress={() =>
                  openNewThread({
                    kind: 'provider',
                    clientId: activeClient.id,
                    recipientName: PROVIDER_SENDER_NAME,
                    contextSubtitle: 'Clinical Director · Longevity Concierge',
                  })
                }
                className="flex-row items-center gap-3.5 rounded-3xl border border-brand-200 bg-white p-4 active:bg-surface"
              >
                <Image
                  source={getSirLarryPortrait()}
                  contentFit="cover"
                  contentPosition="top"
                  style={{ width: 52, height: 52, borderRadius: 26 }}
                />
                <View className="flex-1 gap-0.5">
                  <View className="flex-row items-center gap-2">
                    <Text className="font-sans-bold text-[15px] text-ink">
                      {PROVIDER_SENDER_NAME}
                    </Text>
                    <Badge label="Clinical Desk" tone="green" />
                  </View>
                  <Text numberOfLines={1} className="font-sans text-[12.5px] text-ink-secondary">
                    Dosing, lab panels, protocol adjustments & direct support
                  </Text>
                </View>
                <ChevronRight size={18} color={Palette.inkMuted} />
              </Pressable>

              <View className="gap-2">
                <View className="flex-row items-center justify-between px-0.5">
                  <Text className="font-sans-semibold text-[11.5px] uppercase tracking-[0.8px] text-ink-muted">
                    Message a Nurse You Want to Request
                  </Text>
                  <Text className="font-sans text-[11.5px] text-ink-muted">
                    {state.nurses.length} RNs
                  </Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {state.nurses.map((nurse) => (
                    <Pressable
                      key={nurse.id}
                      onPress={() =>
                        openNewThread({
                          kind: 'nurse',
                          clientId: activeClient.id,
                          nurseId: nurse.id,
                          recipientName: nurse.fullName,
                          contextSubtitle: `${nurse.credentials} · ${nurse.specialty}`,
                        })
                      }
                      className="w-[176px] rounded-2xl border border-border bg-white p-3.5 active:bg-surface"
                    >
                      <View className="flex-row items-center gap-2.5">
                        <View className="relative">
                          <Image
                            source={getNursePortrait(nurse.id, nurse.fullName)}
                            contentFit="cover"
                            contentPosition="top"
                            style={{ width: 42, height: 42, borderRadius: 21 }}
                          />
                          <View
                            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                              nurse.available ? 'bg-brand-500' : 'bg-stone'
                            }`}
                          />
                        </View>
                        <View className="flex-1">
                          <Text numberOfLines={1} className="font-sans-bold text-[13px] text-ink">
                            {nurse.fullName.split(',')[0]}
                          </Text>
                          <Text numberOfLines={1} className="font-sans text-[11px] text-ink-muted">
                            {nurse.available ? 'Available today' : 'Next opening'}
                          </Text>
                        </View>
                      </View>
                      <Text
                        numberOfLines={1}
                        className="mt-2 font-sans text-[11.5px] text-ink-secondary"
                      >
                        {nurse.specialty}
                      </Text>
                      <View className="mt-2.5 flex-row items-center justify-center gap-1.5 rounded-full bg-brand-50 py-1.5">
                        <MessageSquare size={12} color={Palette.forest} />
                        <Text className="font-sans-semibold text-[11.5px] text-forest">
                          Message Nurse
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          ) : null}

          {/* PROVIDER: Filter + Quick Message Any Client */}
          {role === 'provider' ? (
            <View className="gap-3">
              <SegmentedControl
                value={providerFilter}
                onChange={(val) => setProviderFilter(val)}
                options={[
                  { key: 'all', label: `All (${visibleThreads.length})` },
                  {
                    key: 'direct',
                    label: `Direct (${visibleThreads.filter((t) => !t.isOversightThread).length})`,
                  },
                  {
                    key: 'oversight',
                    label: `Nurses (${visibleThreads.filter((t) => t.isOversightThread).length})`,
                  },
                ]}
              />

              <View className="gap-2">
                <Text className="px-0.5 font-sans-semibold text-[11.5px] uppercase tracking-[0.8px] text-ink-muted">
                  Message Any Client
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {state.clients.map((client) => (
                    <Pressable
                      key={client.id}
                      onPress={() =>
                        openNewThread({
                          kind: 'provider',
                          clientId: client.id,
                          recipientName: client.fullName,
                        })
                      }
                      className="flex-row items-center gap-2 rounded-full border border-border bg-white px-3.5 py-2 active:bg-brand-50"
                    >
                      <MessageSquare size={13} color={Palette.forest} />
                      <Text className="font-sans-semibold text-[12.5px] text-ink">
                        {client.fullName}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          ) : null}

          {/* NURSE: Quick Message Any Client */}
          {role === 'nurse' && activeNurse ? (
            <View className="gap-2">
              <Text className="px-0.5 font-sans-semibold text-[11.5px] uppercase tracking-[0.8px] text-ink-muted">
                Start Visit Coordination
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {state.clients.map((client) => (
                  <Pressable
                    key={client.id}
                    onPress={() =>
                      openNewThread({
                        kind: 'nurse',
                        clientId: client.id,
                        nurseId: activeNurse.id,
                        recipientName: client.fullName,
                      })
                    }
                    className="flex-row items-center gap-2 rounded-full border border-border bg-white px-3.5 py-2 active:bg-brand-50"
                  >
                    <Stethoscope size={13} color={Palette.forest} />
                    <Text className="font-sans-semibold text-[12.5px] text-ink">
                      {client.fullName}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {/* CONVERSATIONS LIST */}
          <View className="gap-2.5">
            <Text className="px-0.5 font-sans-semibold text-[11.5px] uppercase tracking-[0.8px] text-ink-muted">
              {role === 'client' ? 'Your Conversations' : 'Active Threads'}
            </Text>

            {filteredThreads.length === 0 ? (
              <View className="items-center rounded-3xl border border-dashed border-border bg-white px-6 py-10">
                <MessageSquare size={26} color={Palette.inkMuted} />
                <Text className="mt-3 font-sans-semibold text-[15px] text-ink">
                  No conversations yet
                </Text>
                <Text className="mt-1 text-center font-sans text-[13px] leading-[19px] text-ink-secondary">
                  {role === 'nurse'
                    ? 'When clients message you before or during a visit request, their threads appear here.'
                    : 'Pick a contact above to start a live synced thread.'}
                </Text>
              </View>
            ) : (
              <View className="gap-2.5">
                {filteredThreads.map((item) => {
                  const client = state.clients.find((c) => c.id === item.thread.clientId);
                  const nurse = item.thread.nurseId
                    ? state.nurses.find((n) => n.id === item.thread.nurseId)
                    : undefined;
                  const appt = item.thread.appointmentId
                    ? state.appointments.find((a) => a.id === item.thread.appointmentId)
                    : undefined;

                  const primaryTitle =
                    role === 'client'
                      ? item.thread.threadKind === 'provider'
                        ? PROVIDER_SENDER_NAME
                        : nurse?.fullName ?? item.thread.subject
                      : client?.fullName ?? item.thread.clientId;

                  const portrait =
                    item.thread.threadKind === 'nurse' && nurse
                      ? getNursePortrait(nurse.id, nurse.fullName)
                      : getSirLarryPortrait();

                  const timeLabel = formatMessageTimestamp(
                    item.lastMessage?.createdAt ?? item.thread.lastMessageAt,
                  );

                  return (
                    <Pressable
                      key={item.thread.id}
                      onPress={() => openThreadItem(item)}
                      className="flex-row items-center gap-3.5 rounded-3xl border border-border bg-white p-4 active:bg-surface"
                    >
                      <Image
                        source={portrait}
                        contentFit="cover"
                        contentPosition="top"
                        style={{ width: 48, height: 48, borderRadius: 24 }}
                      />

                      <View className="flex-1 gap-1">
                        <View className="flex-row items-center justify-between gap-2">
                          <Text
                            numberOfLines={1}
                            className="flex-1 font-sans-bold text-[14.5px] text-ink"
                          >
                            {primaryTitle}
                          </Text>
                          {timeLabel ? (
                            <Text className="font-sans text-[11px] text-ink-muted">
                              {timeLabel}
                            </Text>
                          ) : null}
                        </View>

                        <View className="flex-row flex-wrap items-center gap-1.5">
                          {item.isOversightThread && nurse ? (
                            <View className="flex-row items-center gap-1 rounded-full bg-surface px-2 py-0.5">
                              <Eye size={11} color={Palette.inkSecondary} />
                              <Text className="font-sans-semibold text-[10.5px] text-ink-secondary">
                                With {nurse.fullName.split(',')[0]}
                              </Text>
                            </View>
                          ) : item.thread.threadKind === 'provider' ? (
                            <Badge label="Clinical Desk" tone="green" />
                          ) : (
                            <Badge label="Nurse Thread" tone="neutral" />
                          )}
                          {appt ? (
                            <Text
                              numberOfLines={1}
                              className="font-sans-medium text-[11px] text-brand-700"
                            >
                              · {appt.dateLabel}
                            </Text>
                          ) : null}
                        </View>

                        <Text
                          numberOfLines={2}
                          className={`font-sans text-[13px] leading-[18px] ${
                            item.unreadCount > 0 ? 'font-sans-semibold text-ink' : 'text-ink-secondary'
                          }`}
                        >
                          {item.lastMessage?.body || item.thread.lastMessagePreview || 'No messages yet'}
                        </Text>
                      </View>

                      {item.unreadCount > 0 ? (
                        <View className="h-6 min-w-[24px] items-center justify-center rounded-full bg-forest px-1.5">
                          <Text className="font-sans-bold text-[11px] text-white">
                            {item.unreadCount}
                          </Text>
                        </View>
                      ) : (
                        <ChevronRight size={17} color={Palette.inkMuted} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </ResponsiveContainer>
      </ScrollView>

      <ConciergeMessageSheet
        visible={Boolean(activeTarget)}
        onClose={() => setActiveTarget(null)}
        threadId={activeTarget?.threadId}
        recipientId={activeTarget?.recipientId}
        recipientName={activeTarget?.recipientName}
        clientId={activeTarget?.clientId}
        appointmentId={activeTarget?.appointmentId}
        contextSubtitle={activeTarget?.contextSubtitle}
        viewerRole={role}
        viewerActorId={viewerActorId}
      />
    </SafeAreaView>
  );
}
