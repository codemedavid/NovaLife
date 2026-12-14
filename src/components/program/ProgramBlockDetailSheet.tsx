import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  ExternalLink,
  FlaskConical,
  Footprints,
  Lock,
  Pause,
  Plane,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Sun,
  Syringe,
  Unlock,
  Utensils,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Palette } from '@/constants/palette';
import { MODAL_SUPPORTED_ORIENTATIONS, useResponsive } from '@/hooks/useResponsive';
import type { MaterializedAgendaItem } from '@/engine/programEngine';
import { describeScheduleRule } from '@/engine/programEngine';
import type {
  BlockScheduleRule,
  LogStatus,
  ProgramBlock,
  ProgramLogEntry,
  StructuredCheckinLogPayload,
} from '@/types/domain';
import { BLOCK_TYPE_META } from '@/types/programOs';

const MOVEMENT_ACTIVITY_OPTIONS = [
  'Gym / Strength',
  'Brisk Walk',
  'Zone 2 Cardio',
  'Mobility / Sculpt',
  'Run / Hike',
  'Active Recovery',
] as const;

const MOVEMENT_DURATION_OPTIONS = [15, 20, 30, 45, 60] as const;

const WEEKDAY_CHIPS = [
  { day: 0, label: 'Sun' },
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
] as const;

const MOVEMENT_PLAN_PRESETS = [
  {
    id: 'gym',
    label: 'Gym Strength',
    title: 'Custom Movement: Gym Strength Split',
    durationMin: 45,
    cue: '3×/wk compound resistance training + 10-min incline walk',
    weekdays: [1, 3, 5],
  },
  {
    id: 'walk',
    label: 'Daily Walk',
    title: 'Custom Movement: Daily Brisk Walk',
    durationMin: 30,
    cue: '30-min outdoor or treadmill walk (7,500+ steps daily)',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    id: 'home',
    label: 'Home Sculpt',
    title: 'Custom Movement: Home Dumbbells & Mobility',
    durationMin: 35,
    cue: '35-min home resistance circuit + core & hip mobility',
    weekdays: [1, 2, 4, 6],
  },
] as const;

export interface BlockDetailNavigation {
  contextLabel?: string;
  currentIndex: number;
  total: number;
  previousTitle?: string;
  nextTitle?: string;
  nextLocked?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
}

interface ProgramBlockDetailSheetProps {
  visible: boolean;
  onClose: () => void;
  item: MaterializedAgendaItem | null;
  blockFallback?: ProgramBlock | null;
  readOnly?: boolean;
  navigation?: BlockDetailNavigation | null;
  onLogBlock?: (params: {
    status: LogStatus;
    metricValue?: number;
    entry: ProgramLogEntry;
  }) => void;
  onActivatePeptideIntro?: (
    block: Extract<ProgramBlock, { blockType: 'peptide_intro' }>,
  ) => void;
  onBookMilestone?: (block: Extract<ProgramBlock, { blockType: 'nurse_or_lab_milestone' }>) => void;
  onBookDirectNurse?: (context?: {
    compoundName?: string;
    dosage?: string;
    milestoneBlockId?: string;
    title?: string;
  }) => void;
  onCustomizeMovement?: (params: {
    block: Extract<ProgramBlock, { blockType: 'daily_lifestyle_task' }>;
    title: string;
    durationMin: number;
    cue: string;
    schedule: Partial<BlockScheduleRule>;
    reason: string;
  }) => void;
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

function hapticSelection() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.selectionAsync();
  }
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ProgramBlockDetailSheet(props: ProgramBlockDetailSheetProps) {
  const block = props.item?.block ?? props.blockFallback ?? null;
  if (!props.visible || !block) {
    return null;
  }
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      supportedOrientations={[...MODAL_SUPPORTED_ORIENTATIONS]}
      onRequestClose={props.onClose}
    >
      <ProgramBlockDetailSheetBody key={block.id} {...props} block={block} />
    </Modal>
  );
}

function ProgramBlockDetailSheetBody({
  onClose,
  item,
  block,
  readOnly = false,
  navigation,
  onLogBlock,
  onActivatePeptideIntro,
  onBookMilestone,
  onBookDirectNurse,
  onCustomizeMovement,
}: ProgramBlockDetailSheetProps & { block: ProgramBlock }) {
  const insets = useSafeAreaInsets();
  const { isTablet, horizontalPadding, getMaxWidth } = useResponsive();
  const readingMaxWidth = getMaxWidth('reading');
  const hasSequenceNav = Boolean(navigation && navigation.total > 1);
  const closeIfStandalone = () => {
    if (!hasSequenceNav) {
      onClose();
    }
  };
  const [playing, setPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [selectedMealOption, setSelectedMealOption] = useState<string>(() =>
    block.blockType === 'meal_prep_nutrition'
      ? (item?.latestLog?.entry.selectedOption ?? block.payload.logOptions[0] ?? 'Followed Prep')
      : '',
  );
  const [mealNote, setMealNote] = useState(() => item?.latestLog?.entry.note ?? '');
  const [movementActivity, setMovementActivity] = useState<string>(() => {
    if (block.blockType !== 'daily_lifestyle_task') return 'Gym / Strength';
    const existing = item?.latestLog?.entry.selectedOption?.split('·')[0]?.trim();
    if (existing) return existing;
    return block.title.toLowerCase().includes('walk') ? 'Brisk Walk' : 'Gym / Strength';
  });
  const [movementDuration, setMovementDuration] = useState<number>(() =>
    block.blockType === 'daily_lifestyle_task' ? block.payload.durationMin : 30,
  );
  const [movementNote, setMovementNote] = useState(() => item?.latestLog?.entry.note ?? '');
  const [customizingMovement, setCustomizingMovement] = useState(false);
  const [customMoveTitle, setCustomMoveTitle] = useState(() => block.title);
  const [customMoveDuration, setCustomMoveDuration] = useState(() =>
    block.blockType === 'daily_lifestyle_task' ? String(block.payload.durationMin) : '30',
  );
  const [customMoveCue, setCustomMoveCue] = useState(() =>
    block.blockType === 'daily_lifestyle_task' ? block.payload.cue : '',
  );
  const [customMoveDays, setCustomMoveDays] = useState<number[]>(() =>
    block.schedule.recurrence === 'weekly_days' && block.schedule.weekdays?.length
      ? block.schedule.weekdays
      : [1, 3, 5],
  );
  const [scores, setScores] = useState<Record<string, number>>(() => {
    if (block.blockType !== 'structured_checkin_log') return {};
    const defaults: Record<string, number> = {};
    for (const metric of block.payload.metrics) {
      defaults[metric.key] = item?.latestLog?.entry.scores?.[metric.key] ?? 4;
    }
    return defaults;
  });
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>(
    () => item?.latestLog?.entry.symptoms ?? ['Clear'],
  );
  const [checkinNote, setCheckinNote] = useState(() => item?.latestLog?.entry.note ?? '');

  useEffect(() => {
    if (!playing || block.blockType !== 'video_briefing') return;
    const total = block.payload.durationSec;
    const timer = setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= total) {
          setPlaying(false);
          return total;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [playing, block]);

  const meta = BLOCK_TYPE_META[block.blockType];
  const scheduleLabel = describeScheduleRule(block);

  const toggleSymptom = (tag: string) => {
    if (tag === 'Clear') {
      setSelectedSymptoms(['Clear']);
      return;
    }
    setSelectedSymptoms((prev) => {
      const withoutClear = prev.filter((t) => t !== 'Clear');
      if (withoutClear.includes(tag)) {
        const next = withoutClear.filter((t) => t !== tag);
        return next.length > 0 ? next : ['Clear'];
      }
      return [...withoutClear, tag];
    });
  };

  const handleCheckinSubmit = (payload: StructuredCheckinLogPayload) => {
    if (!onLogBlock) return;
    const primaryMetric = payload.metrics[0];
    const primaryVal = primaryMetric ? scores[primaryMetric.key] : undefined;
    const hasLowAlert = payload.metrics.some((m) => {
      const v = scores[m.key];
      return typeof v === 'number' && m.alertBelow !== undefined && v <= m.alertBelow;
    });
    const hasRealSymptom = selectedSymptoms.some(
      (s) => s.toLowerCase() !== 'clear' && s.toLowerCase() !== 'none',
    );
    const status: LogStatus = hasLowAlert || hasRealSymptom ? 'flagged' : 'completed';

    hapticSuccess();
    onLogBlock({
      status,
      metricValue: primaryVal,
      entry: {
        scores,
        symptoms: selectedSymptoms,
        note: checkinNote.trim() || undefined,
      },
    });
    closeIfStandalone();
  };

  const progressPct =
    hasSequenceNav && navigation
      ? Math.round(((navigation.currentIndex + 1) / Math.max(1, navigation.total)) * 100)
      : 0;
  const hasPrevious = Boolean(navigation?.onPrevious);
  const hasNext = Boolean(navigation?.onNext);
  const isLastInSequence =
    hasSequenceNav && navigation ? navigation.currentIndex >= navigation.total - 1 : false;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 bg-white"
      >
        {/* FULL-SCREEN TOP NAVIGATION BAR */}
        <View
          style={{
            paddingTop: Math.max(insets.top, 12) + 4,
            paddingLeft: Math.max(insets.left, 16),
            paddingRight: Math.max(insets.right, 16),
          }}
          className="border-b border-border/60 bg-white pb-3"
        >
          <View
            style={readingMaxWidth ? { maxWidth: readingMaxWidth, width: '100%', alignSelf: 'center' } : undefined}
          >
          <View className="flex-row items-center justify-between gap-3">
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Back"
              className="h-10 w-10 items-center justify-center rounded-full bg-surface active:bg-stone"
            >
              <ArrowLeft size={19} color={Palette.ink} strokeWidth={2.2} />
            </Pressable>

            <View className="min-w-0 flex-1 items-center">
              {navigation?.contextLabel ? (
                <Text
                  numberOfLines={1}
                  className="font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-ink-muted"
                >
                  {navigation.contextLabel}
                </Text>
              ) : (
                <Text
                  numberOfLines={1}
                  className="font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-ink-muted"
                >
                  {meta.shortLabel}
                </Text>
              )}
              {hasSequenceNav && navigation ? (
                <Text className="mt-0.5 font-sans-bold text-[13px] text-ink">
                  {navigation.currentIndex + 1} of {navigation.total}
                </Text>
              ) : null}
            </View>

            <View className="w-10 items-end">
              {item?.isCompleted ? (
                <View className="h-8 w-8 items-center justify-center rounded-full bg-brand-100">
                  <Check size={15} color={Palette.brand700} strokeWidth={2.6} />
                </View>
              ) : null}
            </View>
          </View>

          {hasSequenceNav ? (
            <View className="mt-3 h-1 overflow-hidden rounded-full bg-surface-muted">
              <View
                className="h-full rounded-full bg-brand-700"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </View>
          ) : null}
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingLeft: insets.left + horizontalPadding,
            paddingRight: insets.right + horizontalPadding,
            paddingTop: isTablet ? 28 : 20,
            paddingBottom: hasSequenceNav ? 28 : Math.max(insets.bottom, 24) + 16,
            maxWidth: readingMaxWidth ? readingMaxWidth + horizontalPadding * 2 : undefined,
            width: '100%',
            alignSelf: 'center',
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="gap-4">
            {/* Full-screen Title Header */}
            <View className="gap-1">
              <Text className="font-serif text-[27px] leading-[33px] tracking-[-0.3px] text-ink">
                {block.title}
              </Text>
              <Text className="font-sans text-[14px] leading-[20px] text-ink-secondary">
                {meta.shortLabel} · {scheduleLabel}
              </Text>
            </View>
        {/* Authority & Override provenance strip */}
        <View className="flex-row flex-wrap items-center gap-2">
          <Badge
            label={
              block.authority === 'clinician_locked'
                ? 'Clinician Prescribed'
                : 'Flexible Lifestyle'
            }
            tone={block.authority === 'clinician_locked' ? 'green' : 'neutral'}
          />
          {item?.isOverridden ? (
            <Badge label="Personalized for You" tone="blue" />
          ) : null}
          {item?.isCompleted ? <Badge label="Logged Today" tone="green" /> : null}
          {item?.isFlagged ? <Badge label="Flagged for Review" tone="amber" /> : null}
        </View>

        {item?.isOverridden && item.overrideReason ? (
          <View className="flex-row items-start gap-2.5 rounded-2xl bg-blue-bg px-3.5 py-3">
            <SlidersHorizontal size={15} color={Palette.blueText} />
            <View className="flex-1 gap-0.5">
              <Text className="font-sans-semibold text-[12px] text-blue-text">
                Clinician Adjustment
              </Text>
              <Text className="font-sans text-[13px] leading-[19px] text-ink">
                {item.overrideReason}
              </Text>
            </View>
          </View>
        ) : null}

        {item?.conflict ? (
          <View className="rounded-2xl bg-rose-bg px-3.5 py-3">
            <Text className="font-sans-semibold text-[12px] text-rose-text">
              Multi-Program Dosage Conflict
            </Text>
            <Text className="mt-1 font-sans text-[13px] leading-[19px] text-ink">
              {item.conflict.message}
            </Text>
          </View>
        ) : null}

        {/* 1. MEDICATION PROTOCOL */}
        {block.blockType === 'medication_protocol' ? (
          <View className="gap-3.5">
            <View className="flex-row gap-2.5">
              <View className="flex-1 rounded-2xl bg-surface p-3.5">
                <Text className="font-sans-medium text-[11px] uppercase tracking-[0.5px] text-ink-muted">
                  Dosage
                </Text>
                <Text className="mt-0.5 font-sans-bold text-[16px] text-ink">
                  {block.payload.dosage}
                </Text>
              </View>
              <View className="flex-1 rounded-2xl bg-surface p-3.5">
                <Text className="font-sans-medium text-[11px] uppercase tracking-[0.5px] text-ink-muted">
                  Route
                </Text>
                <Text className="mt-0.5 font-sans-semibold text-[14px] text-ink">
                  {block.payload.route}
                </Text>
              </View>
            </View>

            <View className="gap-2 rounded-2xl border border-border bg-white p-4">
              <View className="flex-row items-center gap-2">
                <Syringe size={15} color={Palette.brand700} />
                <Text className="font-sans-bold text-[13px] text-ink">
                  Clinical Instructions ({block.payload.administeredBy === 'nurse' ? 'Nurse Guided' : 'Self-Administered'})
                </Text>
              </View>
              <Text className="font-sans text-[14px] leading-[21px] text-ink-secondary">
                {block.payload.instructions}
              </Text>
              {block.payload.storageNote ? (
                <Text className="font-sans-medium text-[12px] text-brand-700">
                  Storage: {block.payload.storageNote}
                </Text>
              ) : null}
            </View>

            {!readOnly && onLogBlock ? (
              <Button
                label={item?.isCompleted ? 'Log Another Dose Entry' : 'Log Dose Taken'}
                fullWidth
                icon={<Check size={16} color="#FFFFFF" />}
                onPress={() => {
                  hapticSuccess();
                  onLogBlock({
                    status: 'completed',
                    entry: { administeredBy: block.payload.administeredBy },
                  });
                  closeIfStandalone();
                }}
              />
            ) : null}

            {onBookDirectNurse ? (
              <Button
                label="Book Direct Concierge Nurse"
                variant="outline"
                fullWidth
                icon={<Stethoscope size={15} color={Palette.brand700} />}
                onPress={() => {
                  onClose();
                  onBookDirectNurse({
                    compoundName: block.payload.compoundName,
                    dosage: block.payload.dosage,
                    title: `Concierge RN Visit · ${block.payload.compoundName}`,
                  });
                }}
              />
            ) : null}
          </View>
        ) : null}

        {/* 1B. PEPTIDE INTRODUCTION FLOW BLOCK */}
        {block.blockType === 'peptide_intro' ? (
          <View className="gap-4">
            {/* Editorial Peptide Stage Spotlight */}
            <View className="gap-2.5 overflow-hidden rounded-[22px] bg-forest p-5">
              <View className="flex-row items-center justify-between gap-2">
                <View className="min-w-0 flex-1 flex-row">
                  <View className="max-w-full flex-row items-center gap-1.5 rounded-full bg-white/15 px-3 py-1">
                    <FlaskConical size={12} color="#C2E3D0" />
                    <Text
                      numberOfLines={1}
                      className="flex-shrink font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-brand-100"
                    >
                      {block.payload.stageLabel}
                    </Text>
                  </View>
                </View>
                {item?.isCompleted ? (
                  <View className="shrink-0 flex-row items-center gap-1 rounded-full bg-brand-400/25 px-2.5 py-1">
                    <Check size={11} color="#C2E3D0" />
                    <Text className="font-sans-semibold text-[11px] text-brand-100">
                      {block.payload.activationMode === 'self_unlock' ? 'Unlocked' : 'Reviewed'}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text className="font-serif text-[23px] leading-[29px] text-white">
                {block.payload.compoundName}
              </Text>
              <Text className="font-sans text-[13px] leading-[19px] text-white/80">
                {block.payload.category} · {block.payload.dosageOverview}
              </Text>
            </View>

            {/* Why Now */}
            <View className="gap-1.5 rounded-2xl bg-surface p-4">
              <Text className="font-sans-bold text-[13px] text-ink">
                Why This Peptide Is Introduced Here
              </Text>
              <Text className="font-sans text-[14px] leading-[21px] text-ink-secondary">
                {block.payload.whyNow}
              </Text>
            </View>

            {/* Clinical Benefits */}
            {block.payload.benefits.length > 0 ? (
              <View className="gap-2 rounded-2xl border border-border bg-white p-4">
                <Text className="font-sans-bold text-[13px] text-ink">Key Clinical Benefits</Text>
                {block.payload.benefits.map((benefit, idx) => (
                  <View key={idx} className="flex-row items-start gap-2.5">
                    <CheckCircle2 size={15} color={Palette.brand700} style={{ marginTop: 2 }} />
                    <Text className="flex-1 font-sans text-[13px] leading-[20px] text-ink-secondary">
                      {benefit}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Protocol Snapshot */}
            <View className="flex-row gap-2.5">
              <View className="flex-1 gap-0.5 rounded-2xl bg-brand-50 p-3.5">
                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.6px] text-brand-700">
                  Route
                </Text>
                <Text className="font-sans-bold text-[14px] text-ink">{block.payload.route}</Text>
              </View>
              <View className="flex-1 gap-0.5 rounded-2xl bg-brand-50 p-3.5">
                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.6px] text-brand-700">
                  Administration
                </Text>
                <Text className="font-sans-bold text-[14px] text-ink">
                  {block.payload.administeredBy === 'nurse' ? 'Concierge RN / Self' : 'Self-Administered'}
                </Text>
              </View>
            </View>

            {/* Safety Guardrails */}
            {block.payload.safetyNote ? (
              <View className="flex-row items-start gap-2.5 rounded-2xl bg-amber-bg p-3.5">
                <ShieldAlert size={15} color={Palette.amberText} style={{ marginTop: 2 }} />
                <View className="flex-1 gap-0.5">
                  <Text className="font-sans-bold text-[12px] text-amber-text">
                    Clinical Guidance & Storage
                  </Text>
                  <Text className="font-sans text-[13px] leading-[19px] text-ink">
                    {block.payload.safetyNote}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Activation / Consult Action */}
            {!readOnly ? (
              block.payload.activationMode === 'self_unlock' ? (
                <Button
                  label={
                    item?.isCompleted
                      ? 'Peptide Protocol Unlocked ✓'
                      : 'Unlock & Activate Peptide Protocol'
                  }
                  fullWidth
                  icon={<Unlock size={15} color="#FFFFFF" />}
                  onPress={() => {
                    hapticSuccess();
                    if (onActivatePeptideIntro) {
                      onActivatePeptideIntro(block);
                    } else if (onLogBlock) {
                      onLogBlock({
                        status: 'completed',
                        entry: { readCompleted: true, selectedOption: 'Protocol Unlocked & Activated' },
                      });
                    }
                    closeIfStandalone();
                  }}
                />
              ) : (
                <View className="gap-2.5">
                  <Button
                    label={
                      item?.isCompleted
                        ? 'Consult Requested — Book Time'
                        : 'Request Provider Activation'
                    }
                    fullWidth
                    icon={<Sparkles size={15} color="#FFFFFF" />}
                    onPress={() => {
                      hapticSuccess();
                      if (onActivatePeptideIntro) {
                        onActivatePeptideIntro(block);
                      } else if (onLogBlock) {
                        onLogBlock({
                          status: 'completed',
                          entry: { readCompleted: true, selectedOption: 'Provider Consult Requested' },
                        });
                      }
                      onClose();
                    }}
                  />
                </View>
              )
            ) : null}
          </View>
        ) : null}

        {/* 2. VIDEO BRIEFING */}
        {block.blockType === 'video_briefing' ? (
          <View className="gap-4">
            <View className="overflow-hidden rounded-[22px] bg-forest p-5">
              <View className="flex-row items-center justify-between">
                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.8px] text-brand-200">
                  {block.payload.contextLabel}
                </Text>
                <Text className="font-sans-medium text-[12px] text-white/80">
                  {formatDuration(elapsedSec)} / {formatDuration(block.payload.durationSec)}
                </Text>
              </View>

              <View className="my-5 items-center gap-3">
                <Pressable
                  onPress={() => setPlaying((p) => !p)}
                  className="h-14 w-14 items-center justify-center rounded-full bg-white/15 active:bg-white/25"
                  accessibilityRole="button"
                  accessibilityLabel={playing ? 'Pause briefing' : 'Play briefing'}
                >
                  {playing ? (
                    <Pause size={24} color="#FFFFFF" />
                  ) : (
                    <Play size={24} color="#FFFFFF" />
                  )}
                </Pressable>
                <Text className="font-sans-medium text-[13px] text-white/90">
                  {block.payload.speaker}
                </Text>
              </View>

              <View className="h-1.5 overflow-hidden rounded-full bg-white/20">
                <View
                  className="h-full rounded-full bg-brand-300"
                  style={{
                    width: `${Math.min(100, Math.round((elapsedSec / Math.max(1, block.payload.durationSec)) * 100))}%`,
                  }}
                />
              </View>

              {block.payload.videoUrl ? (
                <Pressable
                  onPress={() => void WebBrowser.openBrowserAsync(block.payload.videoUrl)}
                  className="mt-3.5 flex-row items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 active:bg-white/20"
                >
                  <ExternalLink size={13} color="#C2E3D0" />
                  <Text className="font-sans-semibold text-[12px] text-brand-100">
                    Open HD Video Link
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View className="gap-2 rounded-2xl bg-surface p-4">
              <Text className="font-sans-bold text-[13px] text-ink">Key Clinical Takeaways</Text>
              {block.payload.keyTakeaways.map((point) => (
                <View key={point} className="flex-row items-start gap-2">
                  <CheckCircle2 size={15} color={Palette.brand700} style={{ marginTop: 2 }} />
                  <Text className="flex-1 font-sans text-[13px] leading-[20px] text-ink">
                    {point}
                  </Text>
                </View>
              ))}
            </View>

            <View className="gap-1 rounded-2xl border border-border bg-white p-4">
              <Text className="font-sans-bold text-[12px] uppercase tracking-[0.6px] text-ink-muted">
                Briefing Summary
              </Text>
              <Text className="font-sans text-[13px] leading-[20px] text-ink-secondary">
                {block.payload.transcriptSummary}
              </Text>
            </View>

            {!readOnly && onLogBlock ? (
              <Button
                label={item?.isCompleted ? 'Watched ✓' : 'Mark Briefing Watched'}
                fullWidth
                variant={item?.isCompleted ? 'secondary' : 'primary'}
                onPress={() => {
                  hapticSuccess();
                  onLogBlock({
                    status: 'completed',
                    entry: { watchedPct: 100 },
                  });
                  closeIfStandalone();
                }}
              />
            ) : null}
          </View>
        ) : null}

        {/* 3. RESOURCE GUIDE */}
        {block.blockType === 'resource_guide' ? (
          <View className="gap-3.5">
            <View className="flex-row items-center gap-2">
              <BookOpen size={15} color={Palette.brand700} />
              <Text className="font-sans-medium text-[13px] text-ink-secondary">
                {block.payload.readTimeMin} min read · {block.payload.format.replace('_', ' ')}
              </Text>
            </View>

            {block.payload.sections.map((section) => (
              <View key={section.heading} className="gap-2 rounded-2xl bg-surface p-4">
                <Text className="font-sans-bold text-[14px] text-ink">{section.heading}</Text>
                {section.bullets.map((b) => (
                  <View key={b} className="flex-row items-start gap-2">
                    <Text className="font-sans-bold text-brand-700">•</Text>
                    <Text className="flex-1 font-sans text-[13px] leading-[20px] text-ink">
                      {b}
                    </Text>
                  </View>
                ))}
              </View>
            ))}

            {block.payload.url ? (
              <Button
                label="Open Full Playbook PDF"
                variant="outline"
                fullWidth
                icon={<ExternalLink size={15} color={Palette.brand700} />}
                onPress={() => void WebBrowser.openBrowserAsync(block.payload.url!)}
              />
            ) : null}

            {!readOnly && onLogBlock ? (
              <Button
                label={item?.isCompleted ? 'Marked as Read ✓' : 'Mark Resource Read'}
                fullWidth
                variant={item?.isCompleted ? 'secondary' : 'primary'}
                onPress={() => {
                  hapticSuccess();
                  onLogBlock({
                    status: 'completed',
                    entry: { readCompleted: true },
                  });
                  closeIfStandalone();
                }}
              />
            ) : null}
          </View>
        ) : null}

        {/* 4. MEAL PREP & NUTRITION */}
        {block.blockType === 'meal_prep_nutrition' ? (
          <View className="gap-4">
            <View className="flex-row gap-2">
              <View className="flex-1 rounded-2xl bg-brand-50 p-3">
                <Text className="font-sans-medium text-[11px] text-brand-800">Protein</Text>
                <Text className="font-sans-bold text-[16px] text-brand-900">
                  {block.payload.targetMacros.proteinG}g
                </Text>
              </View>
              {block.payload.targetMacros.carbsG !== undefined ? (
                <View className="flex-1 rounded-2xl bg-surface p-3">
                  <Text className="font-sans-medium text-[11px] text-ink-muted">Carbs</Text>
                  <Text className="font-sans-bold text-[16px] text-ink">
                    {block.payload.targetMacros.carbsG}g
                  </Text>
                </View>
              ) : null}
              {block.payload.targetMacros.fatsG !== undefined ? (
                <View className="flex-1 rounded-2xl bg-surface p-3">
                  <Text className="font-sans-medium text-[11px] text-ink-muted">Fats</Text>
                  <Text className="font-sans-bold text-[16px] text-ink">
                    {block.payload.targetMacros.fatsG}g
                  </Text>
                </View>
              ) : null}
            </View>

            <Text className="font-sans text-[14px] leading-[21px] text-ink">
              {block.payload.prepSummary}
            </Text>

            <View className="gap-2 rounded-2xl bg-surface p-4">
              <View className="flex-row items-center gap-1.5">
                <Utensils size={14} color={Palette.brand700} />
                <Text className="font-sans-bold text-[13px] text-ink">
                  {block.payload.mode === 'weekly_prep' ? 'Batch Prep Checklist' : 'Plate Blueprint'}
                </Text>
              </View>
              {block.payload.prepSteps.map((step, idx) => (
                <Text key={step} className="font-sans text-[13px] leading-[20px] text-ink">
                  {idx + 1}. {step}
                </Text>
              ))}
            </View>

            {block.payload.shoppingList && block.payload.shoppingList.length > 0 ? (
              <View className="gap-1.5 rounded-2xl border border-border bg-white p-4">
                <Text className="font-sans-bold text-[13px] text-ink">
                  Shopping / Delegation List
                </Text>
                {block.payload.shoppingList.map((entry) => (
                  <Text key={entry} className="font-sans text-[13px] text-ink-secondary">
                    • {entry}
                  </Text>
                ))}
              </View>
            ) : null}

            <View className="flex-row items-start gap-2.5 rounded-2xl bg-amber-bg p-3.5">
              <Plane size={15} color={Palette.amberText} style={{ marginTop: 2 }} />
              <View className="flex-1 gap-0.5">
                <Text className="font-sans-bold text-[12px] text-amber-text">
                  Executive Travel Swap
                </Text>
                <Text className="font-sans text-[13px] leading-[19px] text-ink">
                  {block.payload.travelSwap}
                </Text>
              </View>
            </View>

            {!readOnly && onLogBlock ? (
              <View className="gap-3">
                <Text className="font-sans-bold text-[13px] text-ink">Log Today’s Nutrition</Text>
                <View className="flex-row flex-wrap gap-2">
                  {block.payload.logOptions.map((opt) => {
                    const active = selectedMealOption === opt;
                    return (
                      <Pressable
                        key={opt}
                        onPress={() => setSelectedMealOption(opt)}
                        className={`rounded-full border px-3.5 py-2 ${
                          active
                            ? 'border-forest bg-forest'
                            : 'border-border bg-white'
                        }`}
                      >
                        <Text
                          className={`font-sans-semibold text-[12px] ${
                            active ? 'text-white' : 'text-ink-secondary'
                          }`}
                        >
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TextInput
                  value={mealNote}
                  onChangeText={setMealNote}
                  placeholder="Optional note (e.g. client lunch at steakhouse)"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[13px] text-ink"
                />

                <Button
                  label="Save Meal Log"
                  fullWidth
                  onPress={() => {
                    const lower = selectedMealOption.toLowerCase();
                    const status: LogStatus = lower.includes('skip')
                      ? 'skipped'
                      : lower.includes('mod') || lower.includes('partial')
                        ? 'partial'
                        : 'completed';
                    hapticSuccess();
                    onLogBlock({
                      status,
                      entry: {
                        selectedOption: selectedMealOption,
                        note: mealNote.trim() || undefined,
                      },
                    });
                    closeIfStandalone();
                  }}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {/* 5. DAILY LIFESTYLE TASK (ENHANCED FOR MOVEMENT LOGS & CUSTOM PLANS) */}
        {block.blockType === 'daily_lifestyle_task' ? (
          <View className="gap-4">
            <View className="flex-row items-center gap-2 rounded-2xl bg-surface p-3.5">
              {block.payload.habitCategory === 'movement' ? (
                block.title.toLowerCase().includes('walk') ? (
                  <Footprints size={16} color={Palette.brand700} />
                ) : (
                  <Dumbbell size={16} color={Palette.brand700} />
                )
              ) : (
                <Sun size={16} color={Palette.brand700} />
              )}
              <Text className="flex-1 font-sans-semibold text-[13px] text-ink">
                Cue: {block.payload.cue}
              </Text>
              <View className="flex-row items-center gap-1 rounded-full bg-white px-2.5 py-1">
                <Clock size={12} color={Palette.inkMuted} />
                <Text className="font-sans-semibold text-[11px] text-ink-secondary">
                  {block.payload.durationMin}m
                </Text>
              </View>
            </View>

            <View className="gap-1.5 rounded-2xl border border-border bg-white p-4">
              <View className="flex-row items-center gap-1.5">
                <Sparkles size={14} color={Palette.brand700} />
                <Text className="font-sans-bold text-[13px] text-ink">Why It Matters</Text>
              </View>
              <Text className="font-sans text-[13px] leading-[20px] text-ink-secondary">
                {block.payload.whyItMatters}
              </Text>
            </View>

            {/* CUSTOMIZE PERSONAL MOVEMENT PLAN (PER-CLIENT OVERRIDE) */}
            {!readOnly &&
            block.payload.habitCategory === 'movement' &&
            block.authority === 'client_flexible' &&
            onCustomizeMovement ? (
              <View className="gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-1.5">
                    <SlidersHorizontal size={14} color={Palette.brand700} />
                    <Text className="font-sans-bold text-[13px] text-brand-900">
                      Personalize Movement Plan
                    </Text>
                  </View>
                  <Pressable onPress={() => setCustomizingMovement((v) => !v)}>
                    <Text className="font-sans-semibold text-[12px] text-brand-700">
                      {customizingMovement ? 'Hide' : 'Customize'}
                    </Text>
                  </Pressable>
                </View>

                {!customizingMovement ? (
                  <Text className="font-sans text-[12px] leading-[18px] text-ink-secondary">
                    Tailor this slot to your preferred routine (gym strength, daily walks, or home
                    workouts) — changes apply only to your plan.
                  </Text>
                ) : (
                  <View className="gap-3">
                    <View className="flex-row flex-wrap gap-1.5">
                      {MOVEMENT_PLAN_PRESETS.map((preset) => (
                        <Pressable
                          key={preset.id}
                          onPress={() => {
                            setCustomMoveTitle(preset.title);
                            setCustomMoveDuration(String(preset.durationMin));
                            setCustomMoveCue(preset.cue);
                            setCustomMoveDays([...preset.weekdays]);
                          }}
                          className="rounded-full border border-brand-300 bg-white px-3 py-1.5 active:bg-brand-100"
                        >
                          <Text className="font-sans-semibold text-[11.5px] text-brand-800">
                            {preset.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <View className="gap-1">
                      <Text className="font-sans-semibold text-[11.5px] text-ink-secondary">
                        Plan Title
                      </Text>
                      <TextInput
                        value={customMoveTitle}
                        onChangeText={setCustomMoveTitle}
                        placeholder="e.g. Custom Movement: 4×/wk Gym Split"
                        placeholderTextColor={Palette.inkMuted}
                        className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
                      />
                    </View>

                    <View className="flex-row gap-2">
                      <View className="w-24 gap-1">
                        <Text className="font-sans-semibold text-[11.5px] text-ink-secondary">
                          Minutes
                        </Text>
                        <TextInput
                          value={customMoveDuration}
                          onChangeText={setCustomMoveDuration}
                          keyboardType="number-pad"
                          placeholder="35"
                          placeholderTextColor={Palette.inkMuted}
                          className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
                        />
                      </View>
                      <View className="flex-1 gap-1">
                        <Text className="font-sans-semibold text-[11.5px] text-ink-secondary">
                          Routine Cue
                        </Text>
                        <TextInput
                          value={customMoveCue}
                          onChangeText={setCustomMoveCue}
                          placeholder="e.g. 30-min evening walk or gym session"
                          placeholderTextColor={Palette.inkMuted}
                          className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
                        />
                      </View>
                    </View>

                    <View className="gap-1.5">
                      <Text className="font-sans-semibold text-[11.5px] text-ink-secondary">
                        Target Days
                      </Text>
                      <View className="flex-row flex-wrap gap-1.5">
                        {WEEKDAY_CHIPS.map(({ day, label }) => {
                          const active = customMoveDays.includes(day);
                          return (
                            <Pressable
                              key={day}
                              onPress={() =>
                                setCustomMoveDays((prev) => {
                                  if (prev.includes(day)) {
                                    const next = prev.filter((d) => d !== day);
                                    return next.length > 0 ? next : [day];
                                  }
                                  return [...prev, day].sort((a, b) => a - b);
                                })
                              }
                              className={`rounded-lg border px-2.5 py-1.5 ${
                                active
                                  ? 'border-forest bg-forest'
                                  : 'border-border bg-white'
                              }`}
                            >
                              <Text
                                className={`font-sans-semibold text-[11px] ${
                                  active ? 'text-white' : 'text-ink-secondary'
                                }`}
                              >
                                {label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <Button
                      label="Save Custom Movement Plan"
                      size="sm"
                      fullWidth
                      onPress={() => {
                        const parsedMin = Math.max(
                          5,
                          Number.parseInt(customMoveDuration, 10) || block.payload.durationMin,
                        );
                        const isEveryDay = customMoveDays.length === 7;
                        hapticSuccess();
                        onCustomizeMovement({
                          block,
                          title: customMoveTitle.trim() || block.title,
                          durationMin: parsedMin,
                          cue: customMoveCue.trim() || block.payload.cue,
                          schedule: isEveryDay
                            ? { recurrence: 'daily', weekdays: undefined }
                            : { recurrence: 'weekly_days', weekdays: customMoveDays },
                          reason: 'Customized movement plan by client',
                        });
                        setCustomizingMovement(false);
                        closeIfStandalone();
                      }}
                    />
                  </View>
                )}
              </View>
            ) : null}

            {/* INTERACTIVE MOVEMENT SESSION LOGGER */}
            {!readOnly && onLogBlock && block.payload.habitCategory === 'movement' ? (
              <View className="gap-3">
                <Text className="font-sans-bold text-[13px] text-ink">
                  Log Today’s Movement Session
                </Text>

                <View className="flex-row flex-wrap gap-2">
                  {MOVEMENT_ACTIVITY_OPTIONS.map((act) => {
                    const active = movementActivity === act;
                    return (
                      <Pressable
                        key={act}
                        onPress={() => setMovementActivity(act)}
                        className={`rounded-full border px-3.5 py-2 ${
                          active ? 'border-forest bg-forest' : 'border-border bg-white'
                        }`}
                      >
                        <Text
                          className={`font-sans-semibold text-[12px] ${
                            active ? 'text-white' : 'text-ink-secondary'
                          }`}
                        >
                          {act}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    Duration
                  </Text>
                  <View className="flex-row gap-2">
                    {MOVEMENT_DURATION_OPTIONS.map((mins) => {
                      const active = movementDuration === mins;
                      return (
                        <Pressable
                          key={mins}
                          onPress={() => setMovementDuration(mins)}
                          className={`flex-1 items-center rounded-xl border py-2 ${
                            active ? 'border-forest bg-forest' : 'border-border bg-white'
                          }`}
                        >
                          <Text
                            className={`font-sans-semibold text-[12px] ${
                              active ? 'text-white' : 'text-ink-secondary'
                            }`}
                          >
                            {mins}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <TextInput
                  value={movementNote}
                  onChangeText={setMovementNote}
                  placeholder="Optional log note (e.g. Upper body gym + 4,200 steps)"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[13px] text-ink"
                />

                <Button
                  label={
                    item?.isCompleted
                      ? 'Log Another Movement Session'
                      : `Log ${movementActivity} (${movementDuration}m)`
                  }
                  fullWidth
                  icon={<Check size={15} color="#FFFFFF" />}
                  onPress={() => {
                    hapticSuccess();
                    onLogBlock({
                      status: 'completed',
                      entry: {
                        selectedOption: `${movementActivity} · ${movementDuration} min`,
                        note: movementNote.trim() || undefined,
                      },
                    });
                    closeIfStandalone();
                  }}
                />
              </View>
            ) : !readOnly && onLogBlock ? (
              <Button
                label={item?.isCompleted ? 'Completed Today ✓' : 'Mark Habit Completed'}
                fullWidth
                onPress={() => {
                  hapticSuccess();
                  onLogBlock({ status: 'completed', entry: {} });
                  closeIfStandalone();
                }}
              />
            ) : null}
          </View>
        ) : null}

        {/* 6. STRUCTURED CHECK-IN LOG */}
        {block.blockType === 'structured_checkin_log' ? (
          <View className="gap-4">
            <Text className="font-sans text-[14px] leading-[21px] text-ink">
              {block.payload.prompt}
            </Text>

            {block.payload.metrics.map((metric) => {
              const currentVal = scores[metric.key] ?? 4;
              return (
                <View key={metric.key} className="gap-2 rounded-2xl bg-surface p-3.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans-bold text-[13px] text-ink">{metric.label}</Text>
                    <Text className="font-sans-semibold text-[13px] text-brand-700">
                      {currentVal} / 5
                    </Text>
                  </View>
                  <View className="flex-row gap-2">
                    {[1, 2, 3, 4, 5].map((num) => {
                      const active = currentVal === num;
                      const isLow = metric.alertBelow !== undefined && num <= metric.alertBelow;
                      return (
                        <Pressable
                          key={num}
                          onPress={() => setScores((prev) => ({ ...prev, [metric.key]: num }))}
                          className={`flex-1 items-center justify-center rounded-xl border py-2.5 ${
                            active
                              ? isLow
                                ? 'border-amber-text bg-amber-bg'
                                : 'border-forest bg-forest'
                              : 'border-border bg-white'
                          }`}
                        >
                          <Text
                            className={`font-sans-bold text-[14px] ${
                              active
                                ? isLow
                                  ? 'text-amber-text'
                                  : 'text-white'
                                : 'text-ink'
                            }`}
                          >
                            {num}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            {block.payload.symptomTags.length > 0 ? (
              <View className="gap-2">
                <Text className="font-sans-bold text-[13px] text-ink">
                  How do you feel? (Shared with Sir Larry)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {block.payload.symptomTags.map((tag) => {
                    const active = selectedSymptoms.includes(tag);
                    return (
                      <Pressable
                        key={tag}
                        onPress={() => toggleSymptom(tag)}
                        className={`rounded-full border px-3 py-1.5 ${
                          active
                            ? tag === 'Clear'
                              ? 'border-brand-700 bg-brand-100'
                              : 'border-amber-text bg-amber-bg'
                            : 'border-border bg-white'
                        }`}
                      >
                        <Text
                          className={`font-sans-semibold text-[12px] ${
                            active
                              ? tag === 'Clear'
                                ? 'text-brand-800'
                                : 'text-amber-text'
                              : 'text-ink-secondary'
                          }`}
                        >
                          {tag}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {block.payload.allowNote ? (
              <TextInput
                value={checkinNote}
                onChangeText={setCheckinNote}
                placeholder="Optional note (sleep, travel, focus observations)..."
                placeholderTextColor={Palette.inkMuted}
                multiline
                className="min-h-[68px] rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[13px] text-ink"
              />
            ) : null}

            {!readOnly && onLogBlock ? (
              <Button
                label="Save Telemetry Check-In"
                fullWidth
                icon={<Activity size={15} color="#FFFFFF" />}
                onPress={() => handleCheckinSubmit(block.payload)}
              />
            ) : null}
          </View>
        ) : null}

        {/* 7. NURSE / LAB MILESTONE */}
        {block.blockType === 'nurse_or_lab_milestone' ? (
          <View className="gap-4">
            <View className="gap-2 rounded-2xl bg-brand-50 p-4">
              <View className="flex-row items-center gap-2">
                <Stethoscope size={16} color={Palette.brand700} />
                <Text className="font-sans-bold text-[14px] text-brand-900">
                  {block.payload.recommendedAction}
                </Text>
              </View>
              <Text className="font-sans text-[13px] leading-[20px] text-ink-secondary">
                {block.payload.prepInstructions}
              </Text>
            </View>

            {!readOnly && onBookMilestone ? (
              <Button
                label="Book Concierge Nurse / Visit"
                fullWidth
                icon={<Calendar size={15} color="#FFFFFF" />}
                onPress={() => {
                  onClose();
                  onBookMilestone(block);
                }}
              />
            ) : null}

            {!readOnly && onLogBlock ? (
              <Button
                label="Mark Milestone Completed"
                variant="outline"
                fullWidth
                onPress={() => {
                  hapticSuccess();
                  onLogBlock({ status: 'completed', entry: {} });
                  closeIfStandalone();
                }}
              />
            ) : null}
          </View>
        ) : null}

        {block.authority === 'clinician_locked' ? (
          <View className="flex-row items-center justify-center gap-1.5 pt-1">
            <Lock size={12} color={Palette.inkMuted} />
            <Text className="font-sans text-[11px] text-ink-muted">
              Prescribed by Sir Larry’s clinical team · Contact concierge to adjust dosage
            </Text>
          </View>
        ) : null}
          </View>
        </ScrollView>

        {/* STICKY PREVIOUS / NEXT FOOTER FOR COURSES & RESOURCES */}
        {hasSequenceNav && navigation ? (
          <View
            style={{
              paddingBottom: Math.max(insets.bottom, 16),
              paddingLeft: Math.max(insets.left, 16),
              paddingRight: Math.max(insets.right, 16),
            }}
            className="border-t border-border/70 bg-white pt-3"
          >
            <View
              style={
                readingMaxWidth
                  ? { maxWidth: readingMaxWidth, width: '100%', alignSelf: 'center' }
                  : undefined
              }
              className="flex-row items-center gap-2.5"
            >
            <Pressable
              disabled={!hasPrevious}
              onPress={() => {
                if (!navigation.onPrevious) return;
                hapticSelection();
                navigation.onPrevious();
              }}
              accessibilityRole="button"
              accessibilityLabel="Previous item"
              className={`flex-1 flex-row items-center gap-2 rounded-2xl border px-3.5 py-3 ${
                hasPrevious
                  ? 'border-border bg-surface active:bg-stone'
                  : 'border-border/50 bg-surface/50 opacity-40'
              }`}
            >
              <ChevronLeft size={18} color={Palette.ink} strokeWidth={2.2} />
              <View className="min-w-0 flex-1">
                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.5px] text-ink-muted">
                  Previous
                </Text>
                {navigation.previousTitle ? (
                  <Text numberOfLines={1} className="font-sans-semibold text-[12.5px] text-ink">
                    {navigation.previousTitle}
                  </Text>
                ) : (
                  <Text numberOfLines={1} className="font-sans text-[12px] text-ink-muted">
                    Start of list
                  </Text>
                )}
              </View>
            </Pressable>

            {isLastInSequence ? (
              <Pressable
                onPress={() => {
                  hapticSelection();
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Finish and return"
                className="flex-1 flex-row items-center justify-between gap-2 rounded-2xl bg-forest px-3.5 py-3 active:bg-forest-soft"
              >
                <View className="min-w-0 flex-1">
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.5px] text-brand-200">
                    Finish
                  </Text>
                  <Text numberOfLines={1} className="font-sans-semibold text-[12.5px] text-white">
                    Back to {navigation.contextLabel ?? 'Program'}
                  </Text>
                </View>
                <Check size={18} color="#C2E3D0" strokeWidth={2.4} />
              </Pressable>
            ) : (
              <Pressable
                disabled={!hasNext || navigation.nextLocked}
                onPress={() => {
                  if (!navigation.onNext || navigation.nextLocked) return;
                  hapticSelection();
                  navigation.onNext();
                }}
                accessibilityRole="button"
                accessibilityLabel={navigation.nextLocked ? 'Next step locked' : 'Next item'}
                className={`flex-1 flex-row items-center justify-between gap-2 rounded-2xl px-3.5 py-3 ${
                  navigation.nextLocked || !hasNext
                    ? 'border border-border bg-surface opacity-55'
                    : 'bg-forest active:bg-forest-soft'
                }`}
              >
                <View className="min-w-0 flex-1">
                  <Text
                    className={`font-sans-semibold text-[11px] uppercase tracking-[0.5px] ${
                      navigation.nextLocked || !hasNext ? 'text-ink-muted' : 'text-brand-200'
                    }`}
                  >
                    {navigation.nextLocked ? 'Locked Next' : 'Next'}
                  </Text>
                  {navigation.nextTitle ? (
                    <Text
                      numberOfLines={1}
                      className={`font-sans-semibold text-[12.5px] ${
                        navigation.nextLocked || !hasNext ? 'text-ink-secondary' : 'text-white'
                      }`}
                    >
                      {navigation.nextTitle}
                    </Text>
                  ) : null}
                </View>
                {navigation.nextLocked ? (
                  <Lock size={16} color={Palette.inkMuted} />
                ) : (
                  <ChevronRight size={18} color="#C2E3D0" strokeWidth={2.2} />
                )}
              </Pressable>
            )}
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </GestureHandlerRootView>
  );
}
