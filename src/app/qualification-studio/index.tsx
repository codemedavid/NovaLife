import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Link2,
  Plus,
  Share2,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddClientSheet } from '@/components/provider/AddClientSheet';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Palette } from '@/constants/palette';
import { buildQualificationShareUrl } from '@/engine/qualificationEngine';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type {
  QualificationCategory,
  QualificationFlow,
  QualificationInvite,
  QualificationInviteStatus,
} from '@/types/qualification';
import { QUALIFICATION_CATEGORY_META } from '@/types/qualification';

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.045,
  shadowRadius: 8,
  elevation: 1,
} as const;

const INVITE_STATUS_META: Record<QualificationInviteStatus, { label: string; tone: BadgeTone }> = {
  sent: { label: 'Sent', tone: 'blue' },
  opened: { label: 'Opened', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  expired: { label: 'Expired', tone: 'neutral' },
};

const CATEGORIES: QualificationCategory[] = [
  'glp1_weight_loss',
  'peptides',
  'longevity',
  'hormone_optimization',
  'sleep_recovery',
  'general',
];

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

function getWebOrigin(): string | undefined {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return undefined;
}

export default function QualificationStudioLibraryScreen() {
  const router = useRouter();
  const {
    state,
    createQualificationFlow,
    duplicateQualificationFlow,
    deleteQualificationFlow,
    deleteQualificationInvite,
  } = useApp();

  const [tab, setTab] = useState<'flows' | 'invites'>('flows');
  const [createOpen, setCreateOpen] = useState(false);
  const [sendLinkFlowId, setSendLinkFlowId] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  // Create flow form state
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newCategory, setNewCategory] = useState<QualificationCategory>('peptides');
  const [newMinutes, setNewMinutes] = useState('3');
  const [newMeds, setNewMeds] = useState('');
  const [newLinkedProgramIds, setNewLinkedProgramIds] = useState<string[]>([]);
  const [cloneFromFlowId, setCloneFromFlowId] = useState<string | null>(null);

  const flowMap = useMemo(() => {
    const map = new Map<string, QualificationFlow>();
    for (const f of state.qualificationFlows) map.set(f.id, f);
    return map;
  }, [state.qualificationFlows]);

  const handleCreateFlow = () => {
    if (!newTitle.trim()) return;
    const sourceFlow = cloneFromFlowId ? flowMap.get(cloneFromFlowId) : undefined;
    const meds = newMeds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const created = createQualificationFlow({
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || undefined,
      category: newCategory,
      estimatedMinutes: Math.max(1, Number(newMinutes) || 3),
      linkedMedications: meds.length > 0 ? meds : sourceFlow?.linkedMedications ?? [],
      linkedProgramIds: newLinkedProgramIds,
      defaultRecommendedProgramId: newLinkedProgramIds[0] ?? sourceFlow?.defaultRecommendedProgramId,
      steps: sourceFlow
        ? sourceFlow.steps.map((s) => ({
            ...s,
            options: s.options ? s.options.map((o) => ({ ...o })) : undefined,
          }))
        : undefined,
    });

    hapticSuccess();
    setCreateOpen(false);
    setNewTitle('');
    setNewSubtitle('');
    setNewMeds('');
    setNewLinkedProgramIds([]);
    setCloneFromFlowId(null);
    router.push(`/qualification-studio/${created.id}`);
  };

  const handleDeleteFlow = (flow: QualificationFlow) => {
    Alert.alert(
      'Delete Qualification Flow',
      `Remove "${flow.title}" and its uncompleted links? Existing client intakes are kept.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteQualificationFlow(flow.id),
        },
      ],
    );
  };

  const handleShareInvite = async (invite: QualificationInvite) => {
    const url = buildQualificationShareUrl(invite.token, getWebOrigin());
    const flow = flowMap.get(invite.flowId);
    const greeting = invite.recipientName ? `Hi ${invite.recipientName}, ` : '';
    try {
      await Share.share({
        message: `${greeting}complete your private ${flow?.title ?? 'NovaLife qualification'} here: ${url}`,
        url,
      });
    } catch {
      // Dismissed
    }
  };

  const handleCopyInvite = async (invite: QualificationInvite) => {
    const url = buildQualificationShareUrl(invite.token, getWebOrigin());
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        await Share.share({ message: url, url });
      }
      setCopiedInviteId(invite.id);
      hapticSuccess();
      setTimeout(() => setCopiedInviteId(null), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      {/* Top Bar */}
      <View className="border-b border-border/70 bg-surface py-3">
        <ResponsiveContainer variant="wide">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(provider)'))}
              className="h-10 w-10 items-center justify-center rounded-full border border-border/80 bg-white active:bg-stone"
            >
              <ArrowLeft size={18} color={Palette.ink} />
            </Pressable>

            <View className="items-center px-2">
              <Text className="font-serif text-[20px] text-ink">Qualification Studio</Text>
              <Text className="font-sans text-[12px] text-ink-muted">
                Customizable onboarding & invite links
              </Text>
            </View>

            <Pressable
              onPress={() => setCreateOpen(true)}
              className="h-10 flex-row items-center gap-1 rounded-full bg-forest px-3.5 active:bg-forest-soft"
            >
              <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
              <Text className="font-sans-semibold text-[13px] text-white">New</Text>
            </Pressable>
          </View>
        </ResponsiveContainer>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer variant="wide" style={{ gap: 16 }}>
        <SegmentedControl<'flows' | 'invites'>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'flows', label: `Flows (${state.qualificationFlows.length})` },
            { key: 'invites', label: `Invite Links (${state.qualificationInvites.length})` },
          ]}
        />

        {tab === 'flows' ? (
          <ResponsiveGrid columns={2} gap={14}>
            {state.qualificationFlows.map((flow) => {
              const inviteCount = state.qualificationInvites.filter(
                (i) => i.flowId === flow.id,
              ).length;
              const completedCount = state.qualificationInvites.filter(
                (i) => i.flowId === flow.id && i.status === 'completed',
              ).length;

              return (
                <View
                  key={flow.id}
                  style={CARD_SHADOW}
                  className="gap-3.5 rounded-[24px] border border-border/80 bg-white p-5"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <Badge
                        label={QUALIFICATION_CATEGORY_META[flow.category]?.shortLabel ?? 'Custom'}
                        tone="green"
                      />
                      <Badge
                        label={flow.status === 'published' ? 'Published' : flow.status === 'draft' ? 'Draft' : 'Archived'}
                        tone={flow.status === 'published' ? 'dark' : 'amber'}
                      />
                    </View>
                    <View className="flex-row items-center gap-1">
                      <Clock size={12} color={Palette.inkMuted} />
                      <Text className="font-sans-medium text-[12px] text-ink-muted">
                        ~{flow.estimatedMinutes}m · {flow.steps.length} steps
                      </Text>
                    </View>
                  </View>

                  <View className="gap-1">
                    <Text className="font-serif text-[21px] leading-[27px] text-ink">
                      {flow.title}
                    </Text>
                    <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                      {flow.subtitle}
                    </Text>
                  </View>

                  {flow.linkedMedications.length > 0 ? (
                    <View className="flex-row flex-wrap gap-1.5">
                      {flow.linkedMedications.map((med) => (
                        <View key={med} className="rounded-full bg-surface px-2.5 py-1">
                          <Text className="font-sans-medium text-[11px] text-ink-secondary">
                            {med}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <Text className="font-sans text-[12px] text-ink-muted">
                    /qualify/{flow.slug} · {inviteCount} links · {completedCount} completed
                  </Text>

                  {/* Action bar */}
                  <View className="flex-row flex-wrap gap-2 border-t border-border/70 pt-3">
                    <Pressable
                      onPress={() => router.push(`/qualification-studio/${flow.id}`)}
                      className="flex-row items-center gap-1.5 rounded-full bg-forest px-3.5 py-2 active:bg-forest-soft"
                    >
                      <Edit3 size={13} color="#FFFFFF" />
                      <Text className="font-sans-semibold text-[12px] text-white">Customize</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setSendLinkFlowId(flow.id)}
                      className="flex-row items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-2 active:bg-brand-100"
                    >
                      <Link2 size={13} color={Palette.brand800} />
                      <Text className="font-sans-semibold text-[12px] text-brand-800">
                        Send Link
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => router.push(`/qualify/${flow.slug}?preview=1`)}
                      className="flex-row items-center gap-1.5 rounded-full border border-border bg-white px-3 py-2 active:bg-stone"
                    >
                      <Eye size={13} color={Palette.inkSecondary} />
                      <Text className="font-sans-semibold text-[12px] text-ink">Preview</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        const copy = duplicateQualificationFlow(flow.id);
                        hapticSuccess();
                        if (copy) router.push(`/qualification-studio/${copy.id}`);
                      }}
                      className="flex-row items-center gap-1 rounded-full border border-border bg-white px-3 py-2 active:bg-stone"
                    >
                      <Copy size={13} color={Palette.inkSecondary} />
                    </Pressable>

                    {state.qualificationFlows.length > 1 ? (
                      <Pressable
                        onPress={() => handleDeleteFlow(flow)}
                        className="flex-row items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 active:bg-rose-100"
                      >
                        <Trash2 size={13} color={Palette.roseText} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </ResponsiveGrid>
        ) : (
          /* INVITE LINKS TAB */
          <View className="gap-3">
            <Button
              label="Generate New Client Qualification Link"
              fullWidth
              icon={<Link2 size={15} color="#FFFFFF" />}
              onPress={() => setSendLinkFlowId(state.qualificationFlows[0]?.id ?? '')}
            />

            {state.qualificationInvites.length === 0 ? (
              <View
                style={CARD_SHADOW}
                className="items-center gap-2 rounded-[22px] border border-border bg-white p-8"
              >
                <Link2 size={24} color={Palette.inkMuted} />
                <Text className="font-serif text-[20px] text-ink">No invite links yet</Text>
                <Text className="text-center font-sans text-[13px] text-ink-secondary">
                  Generate a shareable link for any qualification flow to onboard clients.
                </Text>
              </View>
            ) : (
              state.qualificationInvites.map((invite) => {
                const flow = flowMap.get(invite.flowId);
                const statusMeta = INVITE_STATUS_META[invite.status];
                const url = buildQualificationShareUrl(invite.token, getWebOrigin());
                const isCopied = copiedInviteId === invite.id;

                return (
                  <View
                    key={invite.id}
                    style={CARD_SHADOW}
                    className="gap-3 rounded-[22px] border border-border/80 bg-white p-4"
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1 gap-0.5">
                        <Text className="font-sans-bold text-[15px] text-ink">
                          {invite.recipientName || 'Reusable Invite Link'}
                        </Text>
                        <Text className="font-sans text-[12px] text-ink-secondary">
                          {flow?.title ?? 'Qualification Flow'} · Code {invite.token}
                        </Text>
                      </View>
                      <Badge label={statusMeta.label} tone={statusMeta.tone} />
                    </View>

                    <View className="rounded-xl bg-surface px-3 py-2">
                      <Text numberOfLines={1} selectable className="font-sans-medium text-[12px] text-forest">
                        {url}
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-2">
                      <Pressable
                        onPress={() => handleShareInvite(invite)}
                        className="flex-row items-center gap-1.5 rounded-full bg-forest px-3.5 py-1.5"
                      >
                        <Share2 size={12} color="#FFFFFF" />
                        <Text className="font-sans-semibold text-[12px] text-white">Share</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleCopyInvite(invite)}
                        className="flex-row items-center gap-1.5 rounded-full bg-stone px-3.5 py-1.5"
                      >
                        {isCopied ? (
                          <Check size={12} color={Palette.brand700} />
                        ) : (
                          <Copy size={12} color={Palette.ink} />
                        )}
                        <Text className="font-sans-semibold text-[12px] text-ink">
                          {isCopied ? 'Copied' : 'Copy'}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => router.push(`/qualify/${invite.token}`)}
                        className="flex-row items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5"
                      >
                        <ExternalLink size={12} color={Palette.inkSecondary} />
                        <Text className="font-sans-semibold text-[12px] text-ink">Open</Text>
                      </Pressable>

                      <View className="flex-1" />

                      <Pressable
                        onPress={() => deleteQualificationInvite(invite.id)}
                        className="h-8 w-8 items-center justify-center rounded-full bg-rose-50"
                      >
                        <Trash2 size={13} color={Palette.roseText} />
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
        </ResponsiveContainer>
      </ScrollView>

      {/* CREATE NEW FLOW SHEET */}
      <DetailSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Qualification Flow"
        subtitle="Create a custom onboarding quiz for a program or medication"
      >
        <View className="gap-4 pb-3 pt-1">
          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Flow Name *
            </Text>
            <TextInput
              value={newTitle}
              onChangeText={setNewTitle}
              placeholder="e.g. Tirzepatide Weight Loss Qualification"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Short Description
            </Text>
            <TextInput
              value={newSubtitle}
              onChangeText={setNewSubtitle}
              placeholder="Who this screening is for and what it evaluates"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
            />
          </View>

          <View className="gap-2">
            <SectionHeader title="Clinical Track / Category" className="mb-0" />
            <View className="flex-row flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const active = newCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setNewCategory(cat)}
                    className={cn(
                      'rounded-full border px-3.5 py-2',
                      active ? 'border-forest bg-forest' : 'border-border bg-white',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[12px]',
                        active ? 'text-white' : 'text-ink-secondary',
                      )}
                    >
                      {QUALIFICATION_CATEGORY_META[cat].label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="w-28 gap-1.5">
              <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                Est. Minutes
              </Text>
              <TextInput
                value={newMinutes}
                onChangeText={setNewMinutes}
                keyboardType="numeric"
                className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                Medications / Compounds (comma-separated)
              </Text>
              <TextInput
                value={newMeds}
                onChangeText={setNewMeds}
                placeholder="Tirzepatide, BPC-157, NAD+"
                placeholderTextColor={Palette.inkMuted}
                className="rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
              />
            </View>
          </View>

          <View className="gap-2">
            <SectionHeader title="Start From Template" meta="Optional" className="mb-0" />
            <View className="gap-1.5">
              <Pressable
                onPress={() => setCloneFromFlowId(null)}
                className={cn(
                  'flex-row items-center justify-between rounded-2xl border px-4 py-2.5',
                  cloneFromFlowId === null ? 'border-forest bg-brand-50' : 'border-border bg-white',
                )}
              >
                <Text className="font-sans-semibold text-[13px] text-ink">
                  Clean 4-Step Starter Blueprint
                </Text>
                {cloneFromFlowId === null ? <Check size={15} color={Palette.forest} /> : null}
              </Pressable>
              {state.qualificationFlows.slice(0, 3).map((src) => {
                const active = cloneFromFlowId === src.id;
                return (
                  <Pressable
                    key={src.id}
                    onPress={() => setCloneFromFlowId(src.id)}
                    className={cn(
                      'flex-row items-center justify-between rounded-2xl border px-4 py-2.5',
                      active ? 'border-forest bg-brand-50' : 'border-border bg-white',
                    )}
                  >
                    <View className="flex-1 pr-2">
                      <Text className="font-sans-semibold text-[13px] text-ink">
                        Clone: {src.title}
                      </Text>
                      <Text className="font-sans text-[11px] text-ink-secondary">
                        Copies all {src.steps.length} steps, branching & safety flags
                      </Text>
                    </View>
                    {active ? <Check size={15} color={Palette.forest} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="gap-2">
            <SectionHeader title="Link to Programs" meta="Optional" className="mb-0" />
            <View className="flex-row flex-wrap gap-2">
              {state.programs.filter((p) => p.kind !== 'custom').map((prog) => {
                const active = newLinkedProgramIds.includes(prog.id);
                return (
                  <Pressable
                    key={prog.id}
                    onPress={() =>
                      setNewLinkedProgramIds((prev) =>
                        prev.includes(prog.id)
                          ? prev.filter((id) => id !== prog.id)
                          : [...prev, prog.id],
                      )
                    }
                    className={cn(
                      'rounded-full border px-3 py-1.5',
                      active ? 'border-forest bg-forest' : 'border-border bg-white',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[12px]',
                        active ? 'text-white' : 'text-ink-secondary',
                      )}
                    >
                      {prog.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Button
            label="Create & Customize Flow"
            fullWidth
            disabled={!newTitle.trim()}
            icon={<SlidersHorizontal size={15} color="#FFFFFF" />}
            onPress={handleCreateFlow}
          />
        </View>
      </DetailSheet>

      {/* SEND LINK SHEET PRE-SELECTED TO CHOSEN FLOW */}
      <AddClientSheet
        visible={sendLinkFlowId !== null}
        onClose={() => setSendLinkFlowId(null)}
        initialMode="invite_link"
        initialFlowId={sendLinkFlowId || undefined}
      />
    </SafeAreaView>
  );
}
