import * as Haptics from 'expo-haptics';
import { RotateCcw, SlidersHorizontal } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { BlockTypeIcon } from '@/components/program/AgendaBlockRow';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { Palette } from '@/constants/palette';
import { applyEnrollmentOverride } from '@/engine/programEngine';
import { useApp } from '@/store/AppContext';
import type { OverrideAction, ProgramBlock } from '@/types/domain';

interface ClientOverridesSheetProps {
  clientId: string | null;
  onClose: () => void;
}

export function ClientOverridesSheet({ clientId, onClose }: ClientOverridesSheetProps) {
  const { state, upsertEnrollmentOverride, removeEnrollmentOverride } = useApp();
  const [editingTarget, setEditingTarget] = useState<{
    enrollmentId: string;
    block: ProgramBlock;
  } | null>(null);
  const [action, setAction] = useState<OverrideAction>('modify');
  const [titleDraft, setTitleDraft] = useState('');
  const [dosageDraft, setDosageDraft] = useState('');
  const [instructionsDraft, setInstructionsDraft] = useState('');
  const [reasonDraft, setReasonDraft] = useState('');

  const client = useMemo(
    () => state.clients.find((c) => c.id === clientId) ?? null,
    [state.clients, clientId],
  );

  const activeEnrollments = useMemo(
    () =>
      client
        ? state.enrollments.filter((e) => e.clientId === client.id && e.status === 'active')
        : [],
    [state.enrollments, client],
  );

  if (!client) return null;

  const openBlockOverride = (enrollmentId: string, block: ProgramBlock) => {
    const existing = state.overrides.find(
      (o) => o.enrollmentId === enrollmentId && o.blockId === block.id,
    );
    setEditingTarget({ enrollmentId, block });
    setAction(existing?.action ?? 'modify');
    setReasonDraft(existing?.reason ?? '');
    setTitleDraft(existing?.overrideTitle ?? block.title);
    if (block.blockType === 'medication_protocol') {
      setDosageDraft(
        (existing?.overridePayload?.dosage as string | undefined) ?? block.payload.dosage,
      );
      setInstructionsDraft(
        (existing?.overridePayload?.instructions as string | undefined) ?? block.payload.instructions,
      );
    } else if (block.blockType === 'meal_prep_nutrition') {
      setDosageDraft('');
      setInstructionsDraft(
        (existing?.overridePayload?.prepSummary as string | undefined) ?? block.payload.prepSummary,
      );
    } else if (block.blockType === 'daily_lifestyle_task') {
      const existingMin = existing?.overridePayload?.durationMin;
      setDosageDraft(
        String(typeof existingMin === 'number' ? existingMin : block.payload.durationMin),
      );
      setInstructionsDraft(
        (existing?.overridePayload?.cue as string | undefined) ?? block.payload.cue,
      );
    } else {
      setDosageDraft('');
      setInstructionsDraft(existing?.overrideTitle ?? block.title);
    }
  };

  const handleSaveOverride = () => {
    if (!editingTarget) return;
    const { enrollmentId, block } = editingTarget;
    let overridePayload: Record<string, unknown> | undefined;
    if (action === 'modify') {
      if (block.blockType === 'medication_protocol') {
        overridePayload = {
          dosage: dosageDraft.trim() || block.payload.dosage,
          instructions: instructionsDraft.trim() || block.payload.instructions,
        };
      } else if (block.blockType === 'meal_prep_nutrition') {
        overridePayload = {
          prepSummary: instructionsDraft.trim() || block.payload.prepSummary,
        };
      } else if (block.blockType === 'daily_lifestyle_task') {
        const parsedMin = Math.max(
          5,
          Number.parseInt(dosageDraft, 10) || block.payload.durationMin,
        );
        overridePayload = {
          durationMin: parsedMin,
          cue: instructionsDraft.trim() || block.payload.cue,
        };
      }
    }

    upsertEnrollmentOverride({
      enrollmentId,
      blockId: block.id,
      action,
      overrideTitle:
        action === 'modify' && block.blockType === 'daily_lifestyle_task'
          ? titleDraft.trim() || undefined
          : action === 'modify' &&
              block.blockType !== 'medication_protocol' &&
              block.blockType !== 'meal_prep_nutrition'
            ? instructionsDraft.trim() || undefined
            : undefined,
      overridePayload,
      reason: reasonDraft.trim() || 'Personalized by Sir Larry',
      createdBy: 'provider',
    });

    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setEditingTarget(null);
  };

  return (
    <DetailSheet
      visible={Boolean(client)}
      onClose={() => {
        setEditingTarget(null);
        onClose();
      }}
      title={`Personalize ${client.fullName.split(' ')[0]}’s Plan`}
      subtitle="Per-client overrides apply ONLY to this client — master templates stay untouched"
    >
      <View className="gap-4 pb-3">
        {editingTarget ? (
          <View className="gap-3.5 rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
            <View className="flex-row items-center justify-between">
              <Text className="font-sans-bold text-[14px] text-brand-900">
                Customize: {editingTarget.block.title}
              </Text>
              <Pressable onPress={() => setEditingTarget(null)}>
                <Text className="font-sans-semibold text-[12px] text-ink-muted">Cancel</Text>
              </Pressable>
            </View>

            <View className="flex-row gap-2">
              {(
                [
                  { id: 'modify', label: 'Adjust Details' },
                  { id: 'disable', label: 'Pause / Hide Block' },
                ] as const
              ).map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => setAction(opt.id)}
                  className={`flex-1 items-center rounded-xl border py-2 ${
                    action === opt.id ? 'border-forest bg-forest' : 'border-border bg-white'
                  }`}
                >
                  <Text
                    className={`font-sans-semibold text-[12px] ${
                      action === opt.id ? 'text-white' : 'text-ink-secondary'
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {action === 'modify' && editingTarget.block.blockType === 'medication_protocol' ? (
              <View className="gap-2">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Adjusted Dosage
                </Text>
                <TextInput
                  value={dosageDraft}
                  onChangeText={setDosageDraft}
                  placeholder="e.g. 25 mg"
                  className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-ink"
                />
              </View>
            ) : null}

            {action === 'modify' && editingTarget.block.blockType === 'daily_lifestyle_task' ? (
              <View className="gap-2.5">
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    Custom Plan Title (e.g. Gym Split or Daily Walk)
                  </Text>
                  <TextInput
                    value={titleDraft}
                    onChangeText={setTitleDraft}
                    placeholder="e.g. Custom Movement: 3×/wk Gym Strength"
                    className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-ink"
                  />
                </View>
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    Target Duration (minutes)
                  </Text>
                  <TextInput
                    value={dosageDraft}
                    onChangeText={setDosageDraft}
                    keyboardType="number-pad"
                    placeholder="35"
                    className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-ink"
                  />
                </View>
              </View>
            ) : null}

            {action === 'modify' ? (
              <View className="gap-2">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  {editingTarget.block.blockType === 'medication_protocol'
                    ? 'Custom Clinical Instructions'
                    : editingTarget.block.blockType === 'meal_prep_nutrition'
                      ? 'Adjusted Nutrition Guidance (e.g. Travel Mode)'
                      : editingTarget.block.blockType === 'daily_lifestyle_task'
                        ? 'Custom Routine Cue / Movement Plan Details'
                        : 'Custom Title'}
                </Text>
                <TextInput
                  value={instructionsDraft}
                  onChangeText={setInstructionsDraft}
                  multiline
                  className="min-h-[64px] rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-ink"
                />
              </View>
            ) : null}

            <View className="gap-1.5">
              <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                Clinical Reason (shown to client & nurse)
              </Text>
              <TextInput
                value={reasonDraft}
                onChangeText={setReasonDraft}
                placeholder="e.g. Gentle week-1 ramp due to heavy travel"
                className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-ink"
              />
            </View>

            <Button label="Apply Override to Client" fullWidth onPress={handleSaveOverride} />
          </View>
        ) : null}

        {activeEnrollments.length === 0 ? (
          <View className="items-center rounded-2xl bg-surface p-6">
            <Text className="font-sans text-[14px] text-ink-secondary">
              No active program enrollments for this client yet.
            </Text>
          </View>
        ) : (
          activeEnrollments.map((enrollment) => {
            const program = state.programs.find((p) => p.id === enrollment.programId);
            const version = state.programVersions.find(
              (v) => v.id === enrollment.programVersionId,
            );
            if (!program || !version) return null;

            return (
              <View key={enrollment.id} className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="font-sans-bold text-[14px] text-ink">{program.title}</Text>
                  <Badge label={`Pinned v${version.versionNumber}`} tone="neutral" />
                </View>

                <View className="gap-2">
                  {version.blocks.map((blk) => {
                    const ov = state.overrides.find(
                      (o) => o.enrollmentId === enrollment.id && o.blockId === blk.id,
                    );
                    const effective = applyEnrollmentOverride(blk, ov);
                    return (
                      <View
                        key={blk.id}
                        className="flex-row items-center gap-3 rounded-2xl border border-border bg-white p-3.5"
                      >
                        <View className="h-9 w-9 items-center justify-center rounded-xl bg-surface">
                          <BlockTypeIcon blockType={blk.blockType} color={Palette.brand700} size={15} />
                        </View>
                        <View className="flex-1 gap-0.5">
                          <Text numberOfLines={1} className="font-sans-semibold text-[13px] text-ink">
                            {effective ? effective.block.title : `${blk.title} (Paused)`}
                          </Text>
                          <Text numberOfLines={1} className="font-sans text-[11px] text-ink-secondary">
                            {ov
                              ? `Override: ${ov.reason}`
                              : blk.blockType === 'medication_protocol'
                                ? `${blk.payload.dosage} · ${blk.payload.route}`
                                : blk.subtitle}
                          </Text>
                        </View>
                        {ov ? (
                          <Pressable
                            onPress={() => removeEnrollmentOverride(ov.id)}
                            className="h-8 w-8 items-center justify-center rounded-full bg-surface"
                            accessibilityLabel="Revert override"
                          >
                            <RotateCcw size={14} color={Palette.inkSecondary} />
                          </Pressable>
                        ) : null}
                        <Pressable
                          onPress={() => openBlockOverride(enrollment.id, blk)}
                          className="flex-row items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1.5"
                        >
                          <SlidersHorizontal size={12} color={Palette.brand700} />
                          <Text className="font-sans-semibold text-[11px] text-brand-800">
                            {ov ? 'Edit' : 'Tune'}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })
        )}
      </View>
    </DetailSheet>
  );
}
