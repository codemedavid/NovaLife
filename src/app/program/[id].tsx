import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Dumbbell,
  FlaskConical,
  Footprints,
  Layers,
  Lock,
  Plane,
  PlayCircle,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Sun,
  Syringe,
  Unlock,
  Utensils,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlockTypeIcon } from '@/components/program/AgendaBlockRow';
import {
  DirectNurseBookingSheet,
  pickRecommendedNurseForProgram,
  type DirectNurseBookingContext,
} from '@/components/program/DirectNurseBookingSheet';
import {
  ProgramBlockDetailSheet,
  type BlockDetailNavigation,
} from '@/components/program/ProgramBlockDetailSheet';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getNursePortrait, getProgramCover, getSirLarryPortrait } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import {
  applyEnrollmentOverride,
  computeClientTriageSummary,
  computeCourseFlowSummary,
  describeScheduleRule,
  getBlocksForSection,
  getBlocksForTab,
  getEnrollmentProgress,
  materializeDailyAgenda,
  type MaterializedAgendaItem,
  resolveProgramTabs,
  resolveTabSections,
  toISODate,
} from '@/engine/programEngine';
import { resolveQualificationFlowForProgram } from '@/engine/qualificationEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { LogStatus, ProgramBlock, ProgramLogEntry, ProgramTab } from '@/types/domain';
import { BLOCK_TYPE_META } from '@/types/programOs';

export default function ProgramWorkspaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { horizontalPadding, getMaxWidth } = useResponsive();
  const workspaceMaxWidth = getMaxWidth('standard');
  const {
    state,
    activeClient,
    assignProgramToClient,
    logProgramBlockEvent,
    activatePeptideFromIntro,
    upsertEnrollmentOverride,
  } = useApp();

  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<ProgramBlock | null>(null);
  const [nurseBookingOpen, setNurseBookingOpen] = useState(false);
  const [nurseBookingContext, setNurseBookingContext] =
    useState<DirectNurseBookingContext | null>(null);

  const todayISO = useMemo(() => toISODate(), []);

  const program = useMemo(
    () => state.programs.find((p) => p.id === id),
    [state.programs, id],
  );

  const enrollment = useMemo(
    () =>
      state.enrollments.find(
        (e) => e.clientId === activeClient.id && e.programId === id && e.status === 'active',
      ),
    [state.enrollments, activeClient.id, id],
  );

  const version = useMemo(() => {
    if (!program) return undefined;
    if (enrollment) {
      const pinned = state.programVersions.find((v) => v.id === enrollment.programVersionId);
      if (pinned) return pinned;
    }
    return (
      state.programVersions.find((v) => v.id === program.latestVersionId) ??
      state.programVersions.find((v) => v.programId === program.id && v.status === 'published') ??
      state.programVersions.find((v) => v.programId === program.id)
    );
  }, [program, enrollment, state.programVersions]);

  const tabs = useMemo<ProgramTab[]>(
    () => (version ? resolveProgramTabs(version) : []),
    [version],
  );

  const activeTab: ProgramTab | undefined = useMemo(() => {
    if (tabs.length === 0) return undefined;
    if (selectedTabId) {
      const found = tabs.find((t) => t.id === selectedTabId);
      if (found) return found;
    }
    return tabs[0];
  }, [tabs, selectedTabId]);

  const progress = useMemo(
    () => (enrollment && version ? getEnrollmentProgress(enrollment, version, todayISO) : null),
    [enrollment, version, todayISO],
  );

  const enrollmentOverrides = useMemo(
    () => (enrollment ? state.overrides.filter((o) => o.enrollmentId === enrollment.id) : []),
    [state.overrides, enrollment],
  );

  const effectiveBlocks = useMemo(() => {
    if (!version) return [];
    const ovMap = new Map(enrollmentOverrides.map((o) => [o.blockId, o]));
    return [...version.blocks]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((blk) => applyEnrollmentOverride(blk, ovMap.get(blk.id)))
      .filter((res): res is NonNullable<typeof res> => res !== null);
  }, [version, enrollmentOverrides]);

  const todayAgenda = useMemo(
    () =>
      materializeDailyAgenda({
        clientId: activeClient.id,
        dateISO: todayISO,
        programs: state.programs,
        versions: state.programVersions,
        enrollments: enrollment ? [enrollment] : [],
        overrides: state.overrides,
        logs: state.programLogs,
      }),
    [
      activeClient.id,
      todayISO,
      state.programs,
      state.programVersions,
      enrollment,
      state.overrides,
      state.programLogs,
    ],
  );

  const triage = useMemo(
    () =>
      computeClientTriageSummary({
        clientId: activeClient.id,
        asOfDateISO: todayISO,
        windowDays: 7,
        programs: state.programs,
        versions: state.programVersions,
        enrollments: enrollment ? [enrollment] : [],
        overrides: state.overrides,
        logs: state.programLogs,
      }),
    [
      activeClient.id,
      todayISO,
      state.programs,
      state.programVersions,
      enrollment,
      state.overrides,
      state.programLogs,
    ],
  );

  const programLogs = useMemo(() => {
    if (!enrollment) return [];
    return state.programLogs
      .filter((l) => l.enrollmentId === enrollment.id)
      .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
  }, [state.programLogs, enrollment]);

  const everCompletedBlockIds = useMemo(() => {
    const ids = new Set<string>();
    for (const log of programLogs) {
      if (log.status === 'completed' || log.status === 'partial') {
        ids.add(log.blockId);
      }
    }
    return ids;
  }, [programLogs]);

  const activeTabBlocks = useMemo(
    () => (version && activeTab ? getBlocksForTab(version, effectiveBlocks, activeTab) : []),
    [version, effectiveBlocks, activeTab],
  );

  const flowSummary = useMemo(
    () =>
      activeTab?.layout === 'flow'
        ? computeCourseFlowSummary(
            activeTabBlocks,
            effectiveBlocks.map((e) => e.block),
            everCompletedBlockIds,
          )
        : null,
    [activeTab, activeTabBlocks, effectiveBlocks, everCompletedBlockIds],
  );

  const phaseById = useMemo(
    () => new Map((version?.phases ?? []).map((ph) => [ph.id, ph])),
    [version],
  );

  const recommendedNurse = useMemo(
    () => (program ? pickRecommendedNurseForProgram(program, state.nurses) : undefined),
    [program, state.nurses],
  );

  const programQualification = program
    ? activeClient.intake.programQualifications?.[program.id]
    : undefined;

  const requiredQualificationFlow = useMemo(
    () =>
      program && program.requiresQualification
        ? resolveQualificationFlowForProgram(program, state.qualificationFlows)
        : undefined,
    [program, state.qualificationFlows],
  );

  const needsQualificationFirst = Boolean(
    program?.requiresQualification &&
      !enrollment &&
      programQualification?.eligibilityResult !== 'qualified',
  );

  const isPendingClinicianReview = Boolean(
    needsQualificationFirst &&
      programQualification &&
      (programQualification.eligibilityResult === 'needs_review' ||
        programQualification.eligibilityResult === 'ineligible'),
  );

  const nextProgramNurseVisit = useMemo(
    () =>
      state.appointments.find(
        (a) =>
          a.clientId === activeClient.id &&
          a.status !== 'completed' &&
          a.status !== 'cancelled' &&
          ((enrollment && a.enrollmentId === enrollment.id) ||
            (program && a.title.toLowerCase().includes(program.title.toLowerCase()))),
      ),
    [state.appointments, activeClient.id, enrollment, program],
  );

  const openDirectNurseBooking = (ctx?: DirectNurseBookingContext) => {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      void Haptics.selectionAsync();
    }
    setNurseBookingContext(ctx ?? null);
    setNurseBookingOpen(true);
  };

  // Determine which pillars actually exist in this program so Logs never shows empty "Meals"
  const activePillarRows = useMemo(() => {
    const present = new Set(effectiveBlocks.map((eb) => eb.block.pillar));
    const candidates: {
      pillar: 'clinical' | 'nutrition' | 'lifestyle' | 'telemetry';
      label: string;
      val: number | null;
    }[] = [
      { pillar: 'clinical', label: 'Protocols', val: triage.pillarAdherence.clinical },
      { pillar: 'nutrition', label: 'Nutrition', val: triage.pillarAdherence.nutrition },
      { pillar: 'lifestyle', label: 'Tasks', val: triage.pillarAdherence.lifestyle },
      { pillar: 'telemetry', label: 'Logs', val: triage.pillarAdherence.telemetry },
    ];
    const filtered = candidates.filter((c) => present.has(c.pillar));
    return filtered.length > 0 ? filtered : candidates.filter((c) => c.pillar !== 'nutrition');
  }, [effectiveBlocks, triage.pillarAdherence]);

  if (!program || !version || !activeTab) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-surface px-6">
        <Text className="font-serif text-[22px] text-ink">Program not found</Text>
        <View className="mt-4">
          <Button label="Back to Programs" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const selectedAgendaItem: MaterializedAgendaItem | null = selectedBlock
    ? todayAgenda.items.find((i) => i.block.id === selectedBlock.id) ??
      todayAgenda.pinnedBriefings.find((i) => i.block.id === selectedBlock.id) ??
      todayAgenda.vaultResources.find((i) => i.block.id === selectedBlock.id) ??
      (enrollment
        ? {
            key: `${enrollment.id}:${selectedBlock.id}`,
            enrollmentId: enrollment.id,
            programId: program.id,
            programTitle: program.title,
            programDay: progress?.programDay ?? 1,
            phaseTitle: progress?.activePhase?.title ?? 'Phase 1',
            block: selectedBlock,
            isOverridden: enrollmentOverrides.some((o) => o.blockId === selectedBlock.id),
            overrideReason: enrollmentOverrides.find((o) => o.blockId === selectedBlock.id)?.reason,
            lockedByPrerequisite: Boolean(
              selectedBlock.schedule.prerequisiteBlockId &&
                !everCompletedBlockIds.has(selectedBlock.schedule.prerequisiteBlockId),
            ),
            isCompleted:
              selectedBlock.blockType === 'video_briefing' ||
              selectedBlock.blockType === 'resource_guide' ||
              selectedBlock.blockType === 'peptide_intro'
                ? everCompletedBlockIds.has(selectedBlock.id)
                : programLogs.some(
                    (l) =>
                      l.blockId === selectedBlock.id &&
                      l.logDate === todayISO &&
                      l.status === 'completed',
                  ),
            isFlagged: false,
            sharedProgramTitles: [program.title],
          }
        : null)
    : null;

  const selectedBlockNavigation: BlockDetailNavigation | null = (() => {
    if (!selectedBlock) return null;
    if (activeTab.layout === 'flow' && flowSummary && flowSummary.steps.length > 0) {
      const idx = flowSummary.steps.findIndex((s) => s.effective.block.id === selectedBlock.id);
      if (idx === -1) return null;
      const prevStep = idx > 0 ? flowSummary.steps[idx - 1] : undefined;
      const nextStep = idx < flowSummary.steps.length - 1 ? flowSummary.steps[idx + 1] : undefined;
      return {
        contextLabel: activeTab.title,
        currentIndex: idx,
        total: flowSummary.steps.length,
        previousTitle: prevStep?.effective.block.title,
        nextTitle: nextStep?.effective.block.title,
        nextLocked: nextStep?.status === 'locked',
        onPrevious: prevStep ? () => setSelectedBlock(prevStep.effective.block) : undefined,
        onNext:
          nextStep && nextStep.status !== 'locked'
            ? () => setSelectedBlock(nextStep.effective.block)
            : undefined,
      };
    }

    if (activeTab.layout === 'collection' && activeTabBlocks.length > 0) {
      const idx = activeTabBlocks.findIndex((e) => e.block.id === selectedBlock.id);
      if (idx === -1) return null;
      const prevBlock = idx > 0 ? activeTabBlocks[idx - 1].block : undefined;
      const nextBlock = idx < activeTabBlocks.length - 1 ? activeTabBlocks[idx + 1].block : undefined;
      return {
        contextLabel: activeTab.title,
        currentIndex: idx,
        total: activeTabBlocks.length,
        previousTitle: prevBlock?.title,
        nextTitle: nextBlock?.title,
        onPrevious: prevBlock ? () => setSelectedBlock(prevBlock) : undefined,
        onNext: nextBlock ? () => setSelectedBlock(nextBlock) : undefined,
      };
    }

    return null;
  })();

  const handleEnroll = () => {
    if (needsQualificationFirst) {
      if (isPendingClinicianReview) return;
      if (Platform.OS === 'ios' || Platform.OS === 'android') {
        void Haptics.selectionAsync();
      }
      if (requiredQualificationFlow) {
        router.push({
          pathname: '/qualify/[token]',
          params: {
            token: requiredQualificationFlow.slug,
            programId: program.id,
            mode: 'program_join',
          },
        });
      } else {
        router.push('/onboarding-intake');
      }
      return;
    }

    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    assignProgramToClient(activeClient.id, program.id);
  };

  const handleLogFromWorkspace = (params: {
    status: LogStatus;
    metricValue?: number;
    entry: ProgramLogEntry;
  }) => {
    if (!enrollment || !selectedBlock) return;
    logProgramBlockEvent({
      clientId: activeClient.id,
      enrollmentId: enrollment.id,
      block: selectedBlock,
      logDate: todayISO,
      programDay: progress?.programDay ?? 1,
      status: params.status,
      metricValue: params.metricValue,
      entry: params.entry,
    });
  };

  const handleActivatePeptideIntro = (
    introBlock: Extract<ProgramBlock, { blockType: 'peptide_intro' }>,
  ) => {
    if (!enrollment) return;
    const linked = introBlock.payload.linkedProtocolBlockId
      ? effectiveBlocks.find(
          (eb) =>
            eb.block.id === introBlock.payload.linkedProtocolBlockId &&
            eb.block.blockType === 'medication_protocol',
        )?.block
      : undefined;

    activatePeptideFromIntro({
      clientId: activeClient.id,
      enrollmentId: enrollment.id,
      introBlock,
      programDay: progress?.programDay ?? 1,
      linkedProtocolBlock:
        linked && linked.blockType === 'medication_protocol' ? linked : undefined,
    });

    if (introBlock.payload.activationMode === 'provider_consult') {
      router.push('/(client)/book');
    }
  };

  const renderCollectionCard = (block: ProgramBlock, isOverridden: boolean) => {
    const done = everCompletedBlockIds.has(block.id);

    if (block.blockType === 'peptide_intro') {
      return (
        <Pressable
          key={block.id}
          onPress={() => setSelectedBlock(block)}
          className="gap-3 overflow-hidden rounded-[22px] bg-forest p-5 active:bg-forest-soft"
        >
          <View className="flex-row items-center justify-between gap-2">
            <View className="min-w-0 flex-1 flex-row">
              <View className="max-w-full flex-row items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1">
                <FlaskConical size={12} color="#C2E3D0" />
                <Text
                  numberOfLines={1}
                  className="flex-shrink font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-brand-200"
                >
                  {block.payload.stageLabel}
                </Text>
              </View>
            </View>
            {done ? (
              <View className="shrink-0 flex-row items-center gap-1 rounded-full bg-brand-400/25 px-2.5 py-1">
                <Check size={11} color="#C2E3D0" />
                <Text className="font-sans-semibold text-[11px] text-brand-100">
                  {block.payload.activationMode === 'self_unlock' ? 'Unlocked' : 'Requested'}
                </Text>
              </View>
            ) : (
              <View className="shrink-0 flex-row items-center gap-1 rounded-full bg-white px-2.5 py-1">
                <Sparkles size={11} color={Palette.forest} />
                <Text className="font-sans-bold text-[11px] text-forest">Peptide</Text>
              </View>
            )}
          </View>
          <View className="gap-1">
            <Text className="font-serif text-[20px] leading-[25px] text-white">
              {block.title}
            </Text>
            <Text numberOfLines={2} className="font-sans text-[13px] leading-[19px] text-white/80">
              {block.payload.whyNow}
            </Text>
          </View>
          <View className="flex-row items-center justify-between border-t border-white/15 pt-3">
            <Text numberOfLines={1} className="flex-1 pr-2 font-sans-medium text-[12px] text-brand-200">
              {block.payload.dosageOverview}
            </Text>
            <View className="shrink-0 flex-row items-center gap-0.5">
              <Text className="font-sans-semibold text-[12px] text-white">
                {done ? 'Review' : 'Explore'}
              </Text>
              <ChevronRight size={14} color="#C2E3D0" />
            </View>
          </View>
        </Pressable>
      );
    }

    if (block.blockType === 'video_briefing') {
      return (
        <Pressable
          key={block.id}
          onPress={() => setSelectedBlock(block)}
          className="gap-3 rounded-[22px] bg-forest p-5 active:bg-forest-soft"
        >
          <View className="flex-row items-center justify-between">
            <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-brand-200">
              {block.payload.contextLabel}
            </Text>
            {done ? (
              <View className="flex-row items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5">
                <Check size={11} color="#C2E3D0" />
                <Text className="font-sans-semibold text-[11px] text-brand-100">Watched</Text>
              </View>
            ) : null}
          </View>
          <View className="flex-row items-center gap-3.5">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <PlayCircle size={24} color="#FFFFFF" />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="font-serif text-[19px] leading-[24px] text-white">
                {block.title}
              </Text>
              <Text className="font-sans text-[12px] text-white/75">{block.payload.speaker}</Text>
            </View>
          </View>
          <Text numberOfLines={2} className="font-sans text-[13px] leading-[19px] text-white/85">
            {block.payload.transcriptSummary}
          </Text>
        </Pressable>
      );
    }

    if (block.blockType === 'resource_guide') {
      return (
        <Pressable
          key={block.id}
          onPress={() => setSelectedBlock(block)}
          className="gap-2.5 rounded-[22px] border border-border bg-white p-4 active:bg-surface"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <BookOpen size={16} color={Palette.brand700} />
              <Text className="font-sans-semibold text-[12px] uppercase tracking-[0.6px] text-brand-700">
                {block.payload.format.replace('_', ' ')} · {block.payload.readTimeMin} min
              </Text>
            </View>
            {done ? <Badge label="Read" tone="green" /> : null}
          </View>
          <Text className="font-sans-bold text-[16px] text-ink">{block.title}</Text>
          <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
            {block.subtitle}
          </Text>
        </Pressable>
      );
    }

    if (block.blockType === 'meal_prep_nutrition') {
      return (
        <Pressable
          key={block.id}
          onPress={() => setSelectedBlock(block)}
          className="gap-3 rounded-[22px] border border-border bg-white p-4 active:bg-surface"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Utensils size={15} color={Palette.brand700} />
              <Text className="font-sans-semibold text-[12px] text-brand-700">
                {describeScheduleRule(block)}
              </Text>
            </View>
            <Badge label={`${block.payload.targetMacros.proteinG}g protein`} tone="green" />
          </View>
          <Text className="font-sans-bold text-[16px] text-ink">{block.title}</Text>
          <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
            {block.payload.prepSummary}
          </Text>
          <View className="flex-row items-start gap-2 rounded-xl bg-amber-bg px-3 py-2.5">
            <Plane size={13} color={Palette.amberText} style={{ marginTop: 2 }} />
            <Text numberOfLines={2} className="flex-1 font-sans text-[12px] text-ink">
              Travel Swap: {block.payload.travelSwap}
            </Text>
          </View>
        </Pressable>
      );
    }

    if (block.blockType === 'daily_lifestyle_task') {
      const isMovement = block.payload.habitCategory === 'movement';
      const isWalk = block.title.toLowerCase().includes('walk');
      return (
        <Pressable
          key={block.id}
          onPress={() => setSelectedBlock(block)}
          className="gap-2 rounded-[22px] border border-border bg-white p-4 active:bg-surface"
        >
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              {isMovement ? (
                isWalk ? (
                  <Footprints size={15} color={Palette.brand700} />
                ) : (
                  <Dumbbell size={15} color={Palette.brand700} />
                )
              ) : (
                <Sun size={15} color={Palette.brand700} />
              )}
              <Text className="font-sans-semibold text-[12px] text-brand-700">
                {describeScheduleRule(block)}
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              {isOverridden ? <Badge label="Custom Plan" tone="blue" /> : null}
              <Badge label={`${block.payload.durationMin} min`} tone="neutral" />
            </View>
          </View>
          <Text className="font-sans-bold text-[15px] text-ink">{block.title}</Text>
          <Text className="font-sans text-[13px] text-ink-secondary">{block.payload.cue}</Text>
        </Pressable>
      );
    }

    if (block.blockType === 'medication_protocol') {
      return (
        <Pressable
          key={block.id}
          onPress={() => setSelectedBlock(block)}
          className="gap-2.5 rounded-[22px] border border-border bg-white p-4 active:bg-surface"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Syringe size={15} color={Palette.brand700} />
              <Text className="font-sans-semibold text-[12px] text-brand-700">
                {block.payload.dosage} · {block.payload.route}
              </Text>
            </View>
            <Badge
              label={isOverridden ? 'Personalized' : block.payload.administeredBy === 'nurse' ? 'RN Visit' : 'Self'}
              tone={isOverridden ? 'blue' : 'green'}
            />
          </View>
          <Text className="font-sans-bold text-[16px] text-ink">{block.title}</Text>
          <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
            {block.payload.instructions}
          </Text>
        </Pressable>
      );
    }

    if (block.blockType === 'nurse_or_lab_milestone') {
      return (
        <Pressable
          key={block.id}
          onPress={() => setSelectedBlock(block)}
          className="gap-2 rounded-[22px] border border-brand-200 bg-brand-50 p-4 active:bg-brand-100"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Stethoscope size={15} color={Palette.brand700} />
              <Text className="font-sans-semibold text-[12px] text-brand-800">
                {describeScheduleRule(block)}
              </Text>
            </View>
            <Badge label={done ? 'Completed' : 'Milestone'} tone={done ? 'green' : 'blue'} />
          </View>
          <Text className="font-sans-bold text-[15px] text-ink">{block.title}</Text>
          <Text className="font-sans text-[13px] text-ink-secondary">
            {block.payload.recommendedAction}
          </Text>
        </Pressable>
      );
    }

    return (
      <Pressable
        key={block.id}
        onPress={() => setSelectedBlock(block)}
        className="flex-row items-center gap-3 rounded-[22px] border border-border bg-white p-4 active:bg-surface"
      >
        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-brand-50">
          <BlockTypeIcon blockType={block.blockType} color={Palette.brand700} size={17} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-sans-bold text-[15px] text-ink">{block.title}</Text>
          <Text className="font-sans text-[12px] text-ink-secondary">
            {describeScheduleRule(block)}
          </Text>
        </View>
        <ChevronRight size={15} color={Palette.inkMuted} />
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-surface">
      <StatusBar style="light" />
      {/* Editorial Cover Photo Top Banner (bleeds cleanly behind status bar) */}
      <View
        className="relative overflow-hidden bg-forest pb-5"
        style={{ paddingTop: insets.top + 8 }}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image
            source={getProgramCover(program.id, program.category)}
            contentFit="cover"
            transition={250}
            style={[StyleSheet.absoluteFill, { opacity: 0.48 }]}
          />
          <ScrimOverlay variant="hero" tint="#0A1D15" />
        </View>
        <ResponsiveContainer>
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full bg-black/30 active:bg-black/45"
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ArrowLeft size={18} color="#FFFFFF" />
          </Pressable>
          <View className="flex-row items-center gap-2">
            <View className="flex-row items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1">
              <Image
                source={getSirLarryPortrait()}
                contentFit="cover"
                contentPosition="top"
                style={{ width: 18, height: 18, borderRadius: 9 }}
              />
              <Text className="font-sans-semibold text-[11px] text-white/95">
                Sir Larry · {program.durationWeeks}w
              </Text>
            </View>
            {enrollmentOverrides.length > 0 ? (
              <View className="flex-row items-center gap-1 rounded-full bg-brand-400/25 px-2.5 py-1">
                <SlidersHorizontal size={11} color="#C2E3D0" />
                <Text className="font-sans-semibold text-[11px] text-brand-100">Personalized</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View className="mt-4 gap-1.5">
          <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-brand-200">
            {progress
              ? `${progress.activePhase?.title ?? 'Active'} · Day ${progress.programDay} of ${progress.durationDays}`
              : `${program.category} · ${program.targetAudience}`}
          </Text>
          <Text className="font-serif text-[26px] leading-[32px] text-white">{program.title}</Text>
          <Text className="font-sans text-[13px] leading-[19px] text-white/80">
            {program.subtitle}
          </Text>
        </View>

        {progress ? (
          <View className="mt-4 gap-1.5">
            <View className="h-1.5 overflow-hidden rounded-full bg-white/20">
              <View
                className="h-full rounded-full bg-brand-300"
                style={{ width: `${Math.max(4, progress.progressPct)}%` }}
              />
            </View>
            <View className="flex-row justify-between">
              <Text className="font-sans text-[11px] text-brand-200">
                {progress.progressPct}% through program
              </Text>
              <Text className="font-sans text-[11px] text-white/75">
                {progress.daysRemaining} days left
              </Text>
            </View>
          </View>
        ) : isPendingClinicianReview ? (
          <View className="mt-4 gap-2 rounded-2xl border border-white/20 bg-white/12 p-3.5">
            <View className="flex-row items-center gap-2">
              <Clock size={15} color="#FDE68A" />
              <Text className="font-sans-bold text-[13.5px] text-white">
                {programQualification?.eligibilityResult === 'ineligible'
                  ? 'Live Clinical Consult Required'
                  : 'Qualification Under Clinician Review'}
              </Text>
            </View>
            <Text className="font-sans text-[12px] leading-[17px] text-white/80">
              Sir Larry’s medical team received your screening for this program and will unlock
              enrollment once reviewed.
            </Text>
          </View>
        ) : needsQualificationFirst ? (
          <View className="mt-4 gap-2">
            <Pressable
              onPress={handleEnroll}
              accessibilityRole="button"
              accessibilityLabel="Complete Qualification to Join"
              className="min-h-[48px] w-full flex-row items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 active:bg-brand-50"
            >
              <ShieldCheck size={17} color={Palette.forest} />
              <Text className="font-sans-bold text-[15px] text-forest">
                Complete Qualification to Join
              </Text>
            </Pressable>
            <Text className="text-center font-sans text-[11.5px] text-white/75">
              Quick clinical screening
              {requiredQualificationFlow
                ? ` (~${requiredQualificationFlow.estimatedMinutes} min)`
                : ''}{' '}
              required before activating this protocol.
            </Text>
          </View>
        ) : (
          <View className="mt-4">
            <Pressable
              onPress={handleEnroll}
              accessibilityRole="button"
              accessibilityLabel="Activate This Program"
              className="min-h-[48px] w-full flex-row items-center justify-center rounded-2xl bg-white px-5 py-3 active:bg-brand-50"
            >
              <Text className="font-sans-bold text-[15px] text-forest">
                Activate This Program
              </Text>
            </Pressable>
          </View>
        )}
        </ResponsiveContainer>
      </View>

      {/* DYNAMIC CUSTOM PROGRAM TAB BAR */}
      <View className="border-b border-border/70 bg-white">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingLeft: insets.left + horizontalPadding,
            paddingRight: insets.right + horizontalPadding,
            paddingVertical: 12,
            gap: 8,
            minWidth: workspaceMaxWidth ? undefined : '100%',
          }}
          style={
            workspaceMaxWidth
              ? { maxWidth: workspaceMaxWidth, width: '100%', alignSelf: 'center' }
              : undefined
          }
        >
          {tabs.map((tabItem) => {
            const isActive = tabItem.id === activeTab.id;
            return (
              <Pressable
                key={tabItem.id}
                onPress={() => {
                  if (Platform.OS === 'ios' || Platform.OS === 'android') {
                    void Haptics.selectionAsync();
                  }
                  setSelectedTabId(tabItem.id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                className={cn(
                  'flex-row items-center gap-1.5 rounded-full px-4 py-2',
                  isActive
                    ? 'bg-forest'
                    : 'border border-border bg-surface active:bg-stone',
                )}
              >
                {tabItem.layout === 'flow' ? (
                  <Layers size={13} color={isActive ? '#C2E3D0' : Palette.brand700} />
                ) : tabItem.layout === 'logs' ? (
                  <Activity size={13} color={isActive ? '#C2E3D0' : Palette.inkSecondary} />
                ) : null}
                <Text
                  className={cn(
                    'font-sans-semibold text-[13px]',
                    isActive ? 'text-white' : 'text-ink-secondary',
                  )}
                >
                  {tabItem.title}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: Math.max(insets.bottom, 24) + 72 }}
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer style={{ gap: 18 }}>
        {/* DIRECT CONCIERGE NURSE BOOKING CARD (AVAILABLE ON EVERY PROGRAM) */}
        <Pressable
          onPress={() => openDirectNurseBooking()}
          accessibilityRole="button"
          accessibilityLabel={`Book direct concierge nurse for ${program.title}`}
          className="flex-row items-center gap-3.5 rounded-[22px] border border-brand-200 bg-white p-3.5 active:bg-brand-50/50"
        >
          <View className="relative">
            <View className="h-12 w-12 overflow-hidden rounded-full border border-brand-200 bg-stone">
              <Image
                source={getNursePortrait(
                  nextProgramNurseVisit?.nurseId ?? recommendedNurse?.id,
                  nextProgramNurseVisit?.nurseName ?? recommendedNurse?.fullName,
                )}
                contentFit="cover"
                contentPosition="top"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View className="absolute -bottom-0.5 -right-0.5 h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-forest">
              <Stethoscope size={10} color="#C2E3D0" />
            </View>
          </View>

          <View className="flex-1 gap-0.5">
            <Text className="font-sans-semibold text-[10.5px] uppercase tracking-[0.7px] text-brand-700">
              {nextProgramNurseVisit ? 'Upcoming Program RN Visit' : 'Direct Concierge Nurse'}
            </Text>
            <Text numberOfLines={1} className="font-sans-bold text-[14.5px] text-ink">
              {nextProgramNurseVisit
                ? `${nextProgramNurseVisit.dateLabel} · ${nextProgramNurseVisit.timeSlot}`
                : `Book ${recommendedNurse?.fullName ?? 'Concierge RN'} for this plan`}
            </Text>
            <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
              {nextProgramNurseVisit
                ? `${nextProgramNurseVisit.nurseName ?? 'Concierge RN'} · Tap to book another visit`
                : 'In-home peptide injection, vitals check, or baseline lab draw'}
            </Text>
          </View>

          <View className="rounded-full bg-forest px-3.5 py-2">
            <Text className="font-sans-semibold text-[12px] text-white">
              {nextProgramNurseVisit ? 'Book +' : 'Book RN'}
            </Text>
          </View>
        </Pressable>

        {/* LAYOUT 1: COURSE FLOW (SEQUENTIAL FLOW BLOCKS + PEPTIDE INTRODUCTIONS) */}
        {activeTab.layout === 'flow' && flowSummary ? (
          <View className="gap-5">
            {/* Course Flow Progress Card */}
            <Card className="gap-3">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1 gap-0.5">
                  <Text className="font-sans-bold text-[15px] text-ink">{activeTab.title}</Text>
                  <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                    {activeTab.subtitle || program.summary}
                  </Text>
                </View>
                <Badge
                  label={`${flowSummary.completedCount}/${flowSummary.totalCount} done`}
                  tone={flowSummary.progressPct === 100 ? 'green' : 'blue'}
                />
              </View>

              <View className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <View
                  className="h-full rounded-full bg-brand-700"
                  style={{ width: `${Math.max(4, flowSummary.progressPct)}%` }}
                />
              </View>

              {enrollment && flowSummary.nextStep ? (
                <Pressable
                  onPress={() => setSelectedBlock(flowSummary.nextStep!.effective.block)}
                  className="flex-row items-center justify-between rounded-2xl bg-brand-50 px-3.5 py-2.5 active:bg-brand-100"
                >
                  <View className="flex-1 gap-0.5 pr-2">
                    <Text className="font-sans-semibold text-[10px] uppercase tracking-[0.7px] text-brand-700">
                      Next Flow Block · Step {flowSummary.nextStep.stepNumber}
                    </Text>
                    <Text numberOfLines={1} className="font-sans-bold text-[13px] text-ink">
                      {flowSummary.nextStep.effective.block.title}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1 rounded-full bg-forest px-3 py-1.5">
                    <Text className="font-sans-semibold text-[11px] text-white">Open</Text>
                    <ChevronRight size={13} color="#C2E3D0" />
                  </View>
                </Pressable>
              ) : null}
            </Card>

            {/* Sequential Flow Blocks Timeline */}
            {flowSummary.steps.length === 0 ? (
              <Card className="items-center py-8">
                <Text className="font-sans text-[14px] text-ink-secondary">
                  No flow blocks added to “{activeTab.title}” yet.
                </Text>
              </Card>
            ) : (
              <View className="gap-0">
                {flowSummary.steps.map((step, idx) => {
                  const { block, isOverridden } = step.effective;
                  const explicitSections = (version.sections ?? []).filter(
                    (s) => s.tabId === activeTab.id,
                  );
                  const stepSection =
                    explicitSections.length > 0
                      ? explicitSections.find((s) => s.id === block.sectionId) ??
                        explicitSections[0]
                      : undefined;
                  const prevStep = idx > 0 ? flowSummary.steps[idx - 1] : undefined;
                  const prevSectionId =
                    prevStep && explicitSections.length > 0
                      ? (explicitSections.find((s) => s.id === prevStep.effective.block.sectionId) ??
                          explicitSections[0])?.id
                      : undefined;
                  const showSectionHeader = Boolean(
                    stepSection && stepSection.id !== prevSectionId,
                  );
                  const isLast = idx === flowSummary.steps.length - 1;
                  const isPeptideIntro = block.blockType === 'peptide_intro';
                  const isLocked = step.status === 'locked';
                  const isCompleted = step.status === 'completed';
                  const isCurrent = step.status === 'current';
                  const phase = block.phaseId ? phaseById.get(block.phaseId) : undefined;

                  const handlePressStep = () => {
                    if (isLocked && step.prerequisiteBlock) {
                      setSelectedBlock(step.prerequisiteBlock);
                      return;
                    }
                    setSelectedBlock(block);
                  };

                  return (
                    <View key={block.id}>
                      {showSectionHeader && stepSection ? (
                        <View className={cn('px-1 pb-2.5', idx > 0 ? 'pt-4' : 'pt-1')}>
                          <Text className="font-sans-semibold text-[12px] uppercase tracking-[0.7px] text-ink-muted">
                            {stepSection.title}
                          </Text>
                          {stepSection.subtitle ? (
                            <Text className="mt-0.5 font-sans text-[12px] text-ink-secondary">
                              {stepSection.subtitle}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                      <View className="flex-row gap-3">
                      {/* Left Timeline Rail */}
                      <View className="items-center" style={{ width: 28 }}>
                        <View
                          className={cn(
                            'mt-3.5 h-7 w-7 items-center justify-center rounded-full border',
                            isCompleted
                              ? 'border-brand-700 bg-brand-700'
                              : isLocked
                                ? 'border-border bg-stone'
                                : isPeptideIntro || isCurrent
                                  ? 'border-forest bg-forest'
                                  : 'border-brand-300 bg-white',
                          )}
                        >
                          {isCompleted ? (
                            <Check size={14} color="#FFFFFF" strokeWidth={2.8} />
                          ) : isLocked ? (
                            <Lock size={12} color={Palette.inkMuted} />
                          ) : isPeptideIntro ? (
                            <FlaskConical size={13} color="#C2E3D0" />
                          ) : (
                            <Text
                              className={cn(
                                'font-sans-bold text-[11px]',
                                isCurrent ? 'text-white' : 'text-brand-800',
                              )}
                            >
                              {step.stepNumber}
                            </Text>
                          )}
                        </View>
                        {!isLast ? (
                          <View
                            className={cn(
                              'my-1 w-[2px] flex-1 rounded-full',
                              isCompleted ? 'bg-brand-300' : 'bg-border',
                            )}
                          />
                        ) : null}
                      </View>

                      {/* Right Flow Block Card */}
                      <View className="flex-1 pb-3.5">
                        {isPeptideIntro ? (
                          <Pressable
                            onPress={handlePressStep}
                            className={cn(
                              'gap-3 overflow-hidden rounded-[22px] p-4',
                              isCompleted
                                ? 'border border-brand-200 bg-brand-50 active:bg-brand-100'
                                : 'bg-forest active:bg-forest-soft',
                            )}
                          >
                            <View className="flex-row items-center justify-between gap-2">
                              <View className="min-w-0 flex-1 flex-row">
                                <View
                                  className={cn(
                                    'max-w-full flex-row items-center gap-1.5 rounded-full px-2.5 py-1',
                                    isCompleted ? 'bg-brand-100' : 'bg-white/15',
                                  )}
                                >
                                  <FlaskConical
                                    size={11}
                                    color={isCompleted ? Palette.brand800 : '#C2E3D0'}
                                  />
                                  <Text
                                    numberOfLines={1}
                                    className={cn(
                                      'flex-shrink font-sans-semibold text-[10px] uppercase tracking-[0.6px]',
                                      isCompleted ? 'text-brand-800' : 'text-brand-200',
                                    )}
                                  >
                                    {block.payload.stageLabel}
                                  </Text>
                                </View>
                              </View>
                              <View
                                className={cn(
                                  'shrink-0 flex-row items-center gap-1 rounded-full px-2.5 py-1',
                                  isCompleted ? 'bg-white' : 'bg-brand-400',
                                )}
                              >
                                {isCompleted ? (
                                  <Check size={11} color={Palette.brand800} />
                                ) : (
                                  <Unlock size={11} color="#10281E" />
                                )}
                                <Text
                                  className={cn(
                                    'font-sans-bold text-[10.5px]',
                                    isCompleted ? 'text-brand-800' : 'text-forest',
                                  )}
                                >
                                  {isCompleted
                                    ? block.payload.activationMode === 'self_unlock'
                                      ? 'Unlocked'
                                      : 'Requested'
                                    : 'Unlock'}
                                </Text>
                              </View>
                            </View>

                            <View className="gap-1">
                              <Text
                                className={cn(
                                  'font-serif text-[19px] leading-[24px]',
                                  isCompleted ? 'text-ink' : 'text-white',
                                )}
                              >
                                {block.title}
                              </Text>
                              <Text
                                numberOfLines={2}
                                className={cn(
                                  'font-sans text-[13px] leading-[19px]',
                                  isCompleted ? 'text-ink-secondary' : 'text-white/80',
                                )}
                              >
                                {block.payload.whyNow}
                              </Text>
                            </View>

                            <View
                              className={cn(
                                'flex-row items-center justify-between border-t pt-2.5',
                                isCompleted ? 'border-brand-200' : 'border-white/15',
                              )}
                            >
                              <Text
                                numberOfLines={1}
                                className={cn(
                                  'flex-1 font-sans-medium text-[12px]',
                                  isCompleted ? 'text-brand-800' : 'text-brand-200',
                                )}
                              >
                                {block.payload.dosageOverview}
                              </Text>
                              <View className="flex-row items-center gap-0.5 pl-2">
                                <Text
                                  className={cn(
                                    'font-sans-semibold text-[12px]',
                                    isCompleted ? 'text-brand-800' : 'text-white',
                                  )}
                                >
                                  {isCompleted ? 'Details' : 'Explore'}
                                </Text>
                                <ChevronRight
                                  size={14}
                                  color={isCompleted ? Palette.brand800 : '#C2E3D0'}
                                />
                              </View>
                            </View>
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={handlePressStep}
                            className={cn(
                              'gap-2 rounded-[20px] border p-4',
                              isLocked
                                ? 'border-dashed border-border bg-surface/80 active:bg-stone/50'
                                : isCurrent
                                  ? 'border-brand-300 bg-white active:bg-surface'
                                  : 'border-border bg-white active:bg-surface',
                            )}
                          >
                            <View className="flex-row items-center justify-between gap-2">
                              <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                                <BlockTypeIcon
                                  blockType={block.blockType}
                                  color={isLocked ? Palette.inkMuted : Palette.brand700}
                                  size={14}
                                />
                                <Text
                                  numberOfLines={1}
                                  className={cn(
                                    'flex-shrink font-sans-semibold text-[11px] uppercase tracking-[0.5px]',
                                    isLocked ? 'text-ink-muted' : 'text-brand-700',
                                  )}
                                >
                                  {BLOCK_TYPE_META[block.blockType].shortLabel}
                                  {phase ? ` · ${phase.title.split(':')[0]}` : ''}
                                </Text>
                              </View>
                              <View className="shrink-0">
                                {isLocked ? (
                                  <Badge label="Locked" tone="neutral" />
                                ) : isCompleted ? (
                                  <Badge label="Done" tone="green" />
                                ) : isCurrent ? (
                                  <Badge label="Up Next" tone="blue" />
                                ) : null}
                              </View>
                            </View>

                            <View className="gap-0.5">
                              <Text
                                className={cn(
                                  'font-sans-bold text-[15px]',
                                  isLocked ? 'text-ink-muted' : 'text-ink',
                                )}
                              >
                                {block.title}
                              </Text>
                              <Text
                                numberOfLines={2}
                                className="font-sans text-[13px] leading-[18px] text-ink-secondary"
                              >
                                {isLocked && step.prerequisiteBlock
                                  ? `Unlocks after completing “${step.prerequisiteBlock.title}” — tap to open intro.`
                                  : block.subtitle}
                              </Text>
                            </View>

                            <View className="flex-row items-center justify-between pt-0.5">
                              <Text className="font-sans text-[11px] text-ink-muted">
                                {describeScheduleRule(block)}
                                {isOverridden ? ' · Personalized' : ''}
                              </Text>
                              <ChevronRight size={14} color={Palette.inkMuted} />
                            </View>
                          </Pressable>
                        )}
                      </View>
                    </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {/* LAYOUT 2: FLEXIBLE COLLECTION / LIBRARY TAB (ANY MIX OF BLOCKS) */}
        {activeTab.layout === 'collection' ? (
          <View className="gap-4">
            {activeTab.subtitle ? (
              <Text className="px-1 font-sans text-[13px] leading-[19px] text-ink-secondary">
                {activeTab.subtitle}
              </Text>
            ) : null}
            {activeTabBlocks.length === 0 ? (
              <Card className="items-center py-8">
                <Text className="font-sans text-[14px] text-ink-secondary">
                  No blocks attached to “{activeTab.title}” yet.
                </Text>
              </Card>
            ) : (version.sections ?? []).some((s) => s.tabId === activeTab.id) ? (
              <View className="gap-5">
                {resolveTabSections(version, activeTab).map((sec) => {
                  const secBlocks = getBlocksForSection(version, effectiveBlocks, activeTab, sec);
                  if (secBlocks.length === 0) return null;
                  return (
                    <View key={sec.id} className="gap-3">
                      <View className="px-1">
                        <Text className="font-sans-semibold text-[12px] uppercase tracking-[0.7px] text-ink-muted">
                          {sec.title}
                        </Text>
                        {sec.subtitle ? (
                          <Text className="mt-0.5 font-sans text-[12px] text-ink-secondary">
                            {sec.subtitle}
                          </Text>
                        ) : null}
                      </View>
                      {secBlocks.map(({ block, isOverridden }) =>
                        renderCollectionCard(block, isOverridden),
                      )}
                    </View>
                  );
                })}
              </View>
            ) : (
              activeTabBlocks.map(({ block, isOverridden }) =>
                renderCollectionCard(block, isOverridden),
              )
            )}
          </View>
        ) : null}

        {/* LAYOUT 3: TELEMETRY, ADHERENCE & LOGS */}
        {activeTab.layout === 'logs' ? (
          <View className="gap-4">
            {/* Dynamic 7-day Pillar Adherence Card (omits Meals when program has no nutrition blocks) */}
            <Card className="gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-sans-bold text-[14px] text-ink">7-Day Execution Split</Text>
                <Badge
                  label={
                    triage.overallAdherencePct !== null
                      ? `${triage.overallAdherencePct}% Overall`
                      : 'New Plan'
                  }
                  tone="green"
                />
              </View>
              <View className="flex-row gap-2">
                {activePillarRows.map((item) => (
                  <View key={item.pillar} className="flex-1 items-center rounded-xl bg-surface py-2.5">
                    <Text className="font-sans-bold text-[15px] text-ink">
                      {item.val !== null ? `${item.val}%` : '—'}
                    </Text>
                    <Text className="font-sans text-[11px] text-ink-muted">{item.label}</Text>
                  </View>
                ))}
              </View>
            </Card>

            {/* Energy / Outcome Trend Bar Strip */}
            <Card className="gap-3">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  <Activity size={15} color={Palette.brand700} />
                  <Text className="font-sans-bold text-[14px] text-ink">
                    {triage.outcomeTrend.metricLabel} Trend
                  </Text>
                </View>
                {triage.outcomeTrend.delta !== null ? (
                  <Badge
                    label={`${triage.outcomeTrend.delta >= 0 ? '+' : ''}${triage.outcomeTrend.delta} pts`}
                    tone={triage.outcomeTrend.delta >= 0 ? 'green' : 'amber'}
                  />
                ) : null}
              </View>

              {triage.outcomeTrend.points.length === 0 ? (
                <Text className="font-sans text-[13px] text-ink-muted">
                  Complete your check-ins to plot your outcome trend here.
                </Text>
              ) : (
                <View className="flex-row items-end gap-2 pt-2" style={{ height: 112 }}>
                  {triage.outcomeTrend.points.map((pt) => {
                    const heightPct = Math.max(18, Math.round((pt.value / 5) * 100));
                    const isLow = pt.value <= 2;
                    return (
                      <View key={pt.dateISO} className="flex-1 items-center gap-1.5">
                        <Text className="font-sans-bold text-[11px] text-ink">{pt.value}</Text>
                        <View className="h-16 w-full justify-end overflow-hidden rounded-lg bg-surface">
                          <View
                            className={
                              isLow
                                ? 'w-full rounded-lg bg-amber-text'
                                : 'w-full rounded-lg bg-brand-700'
                            }
                            style={{ height: `${heightPct}%` }}
                          />
                        </View>
                        <Text className="font-sans text-[10px] text-ink-muted">
                          {pt.dateISO.slice(5)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>

            {/* Append-Only Multi-Day Log History */}
            <View>
              <SectionHeader title={`Multi-Day History (${programLogs.length})`} />
              {programLogs.length === 0 ? (
                <Card className="items-center py-6">
                  <Text className="font-sans text-[13px] text-ink-muted">
                    No entries logged yet. Complete today’s flow blocks to start your ledger.
                  </Text>
                </Card>
              ) : (
                <InsetGroup>
                  {programLogs.slice(0, 15).map((log) => {
                    const blk = version.blocks.find((b) => b.id === log.blockId);
                    return (
                      <View key={log.id} className="flex-row items-start gap-3 px-4 py-3">
                        <View className="mt-0.5">
                          {log.status === 'flagged' ? (
                            <Calendar size={15} color={Palette.amberText} />
                          ) : (
                            <CheckCircle2 size={15} color={Palette.brand700} />
                          )}
                        </View>
                        <View className="flex-1 gap-0.5">
                          <View className="flex-row items-center justify-between gap-2">
                            <Text
                              numberOfLines={1}
                              className="flex-1 font-sans-semibold text-[13px] text-ink"
                            >
                              {blk?.title ?? log.blockType}
                            </Text>
                            <Text className="font-sans text-[11px] text-ink-muted">
                              Day {log.programDay} · {log.logDate.slice(5)}
                            </Text>
                          </View>
                          <Text className="font-sans text-[12px] text-ink-secondary">
                            {log.metricValue !== undefined
                              ? `Score: ${log.metricValue}/5`
                              : log.entry.selectedOption
                                ? log.entry.selectedOption
                                : log.status === 'completed'
                                  ? `Completed by ${log.loggedBy}`
                                  : log.status}
                            {log.entry.note ? ` — “${log.entry.note}”` : ''}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </InsetGroup>
              )}
            </View>
          </View>
        ) : null}
        </ResponsiveContainer>
      </ScrollView>

      <ProgramBlockDetailSheet
        visible={Boolean(selectedBlock)}
        onClose={() => setSelectedBlock(null)}
        item={selectedAgendaItem}
        blockFallback={selectedBlock}
        readOnly={!enrollment}
        navigation={selectedBlockNavigation}
        onLogBlock={handleLogFromWorkspace}
        onActivatePeptideIntro={handleActivatePeptideIntro}
        onBookMilestone={(milestoneBlock) =>
          openDirectNurseBooking({
            compoundName: milestoneBlock.payload.defaultCompound,
            dosage: milestoneBlock.payload.defaultDosage,
            milestoneBlockId: milestoneBlock.id,
            title: milestoneBlock.title,
            visitType:
              milestoneBlock.payload.milestoneType === 'lab_panel'
                ? 'lab_baseline'
                : 'home_nurse_injection',
          })
        }
        onBookDirectNurse={(ctx) => openDirectNurseBooking(ctx)}
        onCustomizeMovement={
          enrollment
            ? ({ block, title, durationMin, cue, schedule, reason }) => {
                upsertEnrollmentOverride({
                  enrollmentId: enrollment.id,
                  blockId: block.id,
                  action: 'modify',
                  overrideTitle: title,
                  overrideSchedule: schedule,
                  overridePayload: { durationMin, cue },
                  reason,
                  createdBy: 'client',
                });
              }
            : undefined
        }
      />

      <DirectNurseBookingSheet
        visible={nurseBookingOpen}
        onClose={() => setNurseBookingOpen(false)}
        program={program}
        enrollmentId={enrollment?.id}
        context={nurseBookingContext}
      />
    </View>
  );
}
