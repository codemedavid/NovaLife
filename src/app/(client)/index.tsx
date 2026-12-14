import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  ShieldCheck,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AgendaBlockRow } from '@/components/program/AgendaBlockRow';
import {
  ProgramBlockDetailSheet,
  type BlockDetailNavigation,
} from '@/components/program/ProgramBlockDetailSheet';
import {
  UpNextFocusCard,
  type UpNextFocusProps,
  type VisitArrivalStage,
} from '@/components/today/UpNextFocusCard';
import { WeekDateStrip, type WeekDaySummary } from '@/components/today/WeekDateStrip';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConciergeMessageSheet } from '@/components/ui/ConciergeMessageSheet';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { TodayHeader } from '@/components/ui/TodayHeader';
import {
  getNursePortrait,
  getProgramCover,
  getRitualThumbnail,
  getSirLarryBriefingStill,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import {
  addDaysISO,
  computeClientTriageSummary,
  getWeekdayUTC,
  materializeDailyAgenda,
  type MaterializedAgendaItem,
  parseISODateUTC,
  toISODate,
} from '@/engine/programEngine';
import {
  dialCareContact,
  getCareContact,
  openMapsForLocation,
} from '@/lib/conciergeActions';
import { useResponsive } from '@/hooks/useResponsive';
import { useApp } from '@/store/AppContext';
import type { Appointment, LogStatus, ProgramLogEntry, TimeWindow } from '@/types/domain';

const DAY_SHORTS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const FRIENDLY_WINDOW_META: Record<TimeWindow, { title: string; hint: string }> = {
  morning_fasted: { title: 'Morning', hint: 'Before breakfast' },
  midday: { title: 'Midday', hint: 'Lunch & fuel' },
  afternoon: { title: 'Afternoon', hint: 'Energy check-in' },
  evening: { title: 'Evening', hint: 'Wind down' },
  anytime: { title: 'Anytime', hint: 'Flexible' },
};

function triggerLightHaptic() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function triggerSuccessHaptic() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

function formatReadableDate(dateISO: string): string {
  const dt = parseISODateUTC(dateISO);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function getHeaderTitle(selectedDateISO: string, todayISO: string): string {
  if (selectedDateISO === todayISO) return 'Today';
  if (selectedDateISO === addDaysISO(todayISO, -1)) return 'Yesterday';
  if (selectedDateISO === addDaysISO(todayISO, 1)) return 'Tomorrow';
  return parseISODateUTC(selectedDateISO).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  });
}

function getCurrentTimeWindow(): TimeWindow {
  const hour = new Date().getHours();
  if (hour < 11) return 'morning_fasted';
  if (hour < 14) return 'midday';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function isImminentAppointment(appt: Appointment): boolean {
  return appt.status === 'en_route' || appt.dateLabel.trim().toLowerCase() === 'today';
}

function formatDurationMMSS(durationSec: number): string {
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getArrivalStage(appt: Appointment): VisitArrivalStage {
  if (appt.status === 'completed') return 'arrived';
  if (appt.status === 'en_route') return 'en_route';
  if (appt.dateLabel.trim().toLowerCase() === 'today') return 'prepping';
  return 'confirmed';
}

function getFriendlyActionSubtitle(item: MaterializedAgendaItem): string {
  const { block } = item;
  if (block.blockType === 'medication_protocol') {
    const admin =
      block.payload.administeredBy === 'nurse' ? 'With your concierge nurse' : block.payload.route;
    return `${block.payload.dosage} · ${admin}`;
  }
  if (block.blockType === 'daily_lifestyle_task') {
    return `${block.payload.durationMin} min · ${block.subtitle}`;
  }
  if (block.blockType === 'meal_prep_nutrition') {
    return /protein/i.test(block.subtitle)
      ? block.subtitle
      : `${block.payload.targetMacros.proteinG}g protein · ${block.subtitle}`;
  }
  if (block.blockType === 'structured_checkin_log') {
    return block.payload.prompt;
  }
  if (block.blockType === 'video_briefing') {
    const mins = Math.max(1, Math.round(block.payload.durationSec / 60));
    return `${mins} min video · ${block.payload.speaker}`;
  }
  if (block.blockType === 'peptide_intro') {
    return `${block.payload.dosageOverview} · Tap to review and unlock`;
  }
  return block.subtitle;
}

export default function ClientTodayScreen() {
  const router = useRouter();
  const {
    state,
    activeClient,
    setRole,
    toggleOnboardingStep,
    logProgramBlockEvent,
    activatePeptideFromIntro,
    upsertEnrollmentOverride,
  } = useApp();
  const { isTablet, tabBarBottomClearance } = useResponsive();

  const todayISO = useMemo(() => toISODate(), []);
  const [selectedDateISO, setSelectedDateISO] = useState<string>(todayISO);
  const [selectedWindow, setSelectedWindow] = useState<TimeWindow | 'all'>('all');
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [selectedAgendaKey, setSelectedAgendaKey] = useState<string | null>(null);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null);
  const [careNoteOpen, setCareNoteOpen] = useState(false);
  const [messageRecipient, setMessageRecipient] = useState<{
    id: string;
    name?: string;
    subtitle?: string;
  } | null>(null);

  const isViewingToday = selectedDateISO === todayISO;
  const clientFirstName = activeClient.fullName.split(/\s+/)[0] ?? 'there';

  // Live map from compound name -> vialRemainingPct synced with Peptides tab
  const vialByCompound = useMemo(() => {
    const map = new Map<string, number>();
    for (const pep of activeClient.activePeptides) {
      map.set(pep.name.toLowerCase(), pep.vialRemainingPct);
    }
    return map;
  }, [activeClient.activePeptides]);

  const findVialRemaining = useCallback(
    (item: MaterializedAgendaItem): number | undefined => {
      if (item.block.blockType !== 'medication_protocol') return undefined;
      const target = item.block.payload.compoundName.toLowerCase();
      const exact = vialByCompound.get(target);
      if (exact !== undefined) return exact;
      for (const [name, pct] of vialByCompound.entries()) {
        if (name.includes(target) || target.includes(name)) return pct;
      }
      return undefined;
    },
    [vialByCompound],
  );

  // Build Mon-Sun week around today with real materialized adherence dots
  const weekDays: WeekDaySummary[] = useMemo(() => {
    const weekday = getWeekdayUTC(todayISO);
    const offsetToMonday = weekday === 0 ? -6 : 1 - weekday;
    const mondayISO = addDaysISO(todayISO, offsetToMonday);

    return Array.from({ length: 7 }, (_, idx) => {
      const dateISO = addDaysISO(mondayISO, idx);
      const dayAgenda = materializeDailyAgenda({
        clientId: activeClient.id,
        dateISO,
        programs: state.programs,
        versions: state.programVersions,
        enrollments: state.enrollments,
        overrides: state.overrides,
        logs: state.programLogs,
      });
      const dt = parseISODateUTC(dateISO);
      return {
        dateISO,
        dayShort: DAY_SHORTS[dt.getUTCDay()],
        dayNumber: dt.getUTCDate(),
        isToday: dateISO === todayISO,
        totalRequired: dayAgenda.requiredTotal,
        completedRequired: dayAgenda.requiredCompleted,
      };
    });
  }, [
    activeClient.id,
    todayISO,
    state.programs,
    state.programVersions,
    state.enrollments,
    state.overrides,
    state.programLogs,
  ]);

  const agenda = useMemo(
    () =>
      materializeDailyAgenda({
        clientId: activeClient.id,
        dateISO: selectedDateISO,
        programs: state.programs,
        versions: state.programVersions,
        enrollments: state.enrollments,
        overrides: state.overrides,
        logs: state.programLogs,
      }),
    [
      activeClient.id,
      selectedDateISO,
      state.programs,
      state.programVersions,
      state.enrollments,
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
        enrollments: state.enrollments,
        overrides: state.overrides,
        logs: state.programLogs,
      }),
    [
      activeClient.id,
      todayISO,
      state.programs,
      state.programVersions,
      state.enrollments,
      state.overrides,
      state.programLogs,
    ],
  );

  const activeAppointments = useMemo(
    () =>
      state.appointments.filter(
        (a) =>
          a.clientId === activeClient.id &&
          a.status !== 'completed' &&
          a.status !== 'cancelled',
      ),
    [state.appointments, activeClient.id],
  );

  const primaryAppointment = useMemo(() => {
    const enRoute = activeAppointments.find((a) => a.status === 'en_route');
    if (enRoute) return enRoute;
    const today = activeAppointments.find((a) => a.dateLabel.trim().toLowerCase() === 'today');
    if (today) return today;
    return activeAppointments[0];
  }, [activeAppointments]);

  const imminentVisit =
    isViewingToday && primaryAppointment && isImminentAppointment(primaryAppointment)
      ? primaryAppointment
      : undefined;

  const primaryNurse = useMemo(() => {
    const nurseId = primaryAppointment?.nurseId;
    if (nurseId) {
      const found = state.nurses.find((n) => n.id === nurseId);
      if (found) return found;
    }
    return state.nurses[0];
  }, [primaryAppointment, state.nurses]);

  const selectedAgendaItem: MaterializedAgendaItem | null = useMemo(() => {
    if (!selectedAgendaKey) return null;
    return (
      agenda.items.find((i) => i.key === selectedAgendaKey) ??
      agenda.pinnedBriefings.find((i) => i.key === selectedAgendaKey) ??
      agenda.vaultResources.find((i) => i.key === selectedAgendaKey) ??
      null
    );
  }, [agenda, selectedAgendaKey]);

  const selectedAgendaNavigation: BlockDetailNavigation | null = (() => {
    if (!selectedAgendaKey) return null;
    const lists: { label: string; items: MaterializedAgendaItem[] }[] = [
      { label: 'Resources', items: agenda.vaultResources },
      { label: 'Briefings', items: agenda.pinnedBriefings },
      { label: "Today's Plan", items: agenda.items },
    ];
    for (const list of lists) {
      const idx = list.items.findIndex((i) => i.key === selectedAgendaKey);
      if (idx !== -1) {
        const prev = idx > 0 ? list.items[idx - 1] : undefined;
        const next = idx < list.items.length - 1 ? list.items[idx + 1] : undefined;
        return {
          contextLabel: list.label,
          currentIndex: idx,
          total: list.items.length,
          previousTitle: prev?.block.title,
          nextTitle: next?.block.title,
          nextLocked: next?.lockedByPrerequisite,
          onPrevious: prev ? () => setSelectedAgendaKey(prev.key) : undefined,
          onNext: next && !next.lockedByPrerequisite ? () => setSelectedAgendaKey(next.key) : undefined,
        };
      }
    }
    return null;
  })();

  const selectedAppointment: Appointment | undefined = useMemo(
    () => state.appointments.find((a) => a.id === selectedAppointmentId),
    [state.appointments, selectedAppointmentId],
  );

  const primaryPlan = triage.activeEnrollments[0];
  const remainingRequired = Math.max(0, agenda.requiredTotal - agenda.requiredCompleted);
  const completedOnboarding = activeClient.onboardingSteps.filter((s) => s.completed).length;

  const pendingWindows = useMemo(
    () =>
      agenda.windows
        .map((win) => ({
          ...win,
          items: win.items.filter((i) => !i.isCompleted),
        }))
        .filter((win) => win.items.length > 0),
    [agenda.windows],
  );

  const completedItems = useMemo(
    () => agenda.windows.flatMap((win) => win.items.filter((i) => i.isCompleted)),
    [agenda.windows],
  );

  const effectiveWindow: TimeWindow | 'all' =
    selectedWindow === 'all' || pendingWindows.some((w) => w.window === selectedWindow)
      ? selectedWindow
      : 'all';

  const visiblePendingWindows = useMemo(
    () =>
      effectiveWindow === 'all'
        ? pendingWindows
        : pendingWindows.filter((w) => w.window === effectiveWindow),
    [pendingWindows, effectiveWindow],
  );

  const handleQuickToggle = useCallback(
    (item: MaterializedAgendaItem) => {
      triggerLightHaptic();
      const nextStatus: LogStatus = item.isCompleted ? 'skipped' : 'completed';
      logProgramBlockEvent({
        clientId: activeClient.id,
        enrollmentId: item.enrollmentId,
        block: item.block,
        logDate: selectedDateISO,
        programDay: item.programDay,
        status: nextStatus,
        entry:
          item.block.blockType === 'medication_protocol'
            ? { administeredBy: item.block.payload.administeredBy }
            : {},
      });
    },
    [activeClient.id, logProgramBlockEvent, selectedDateISO],
  );

  const handleQuickEnergy = (item: MaterializedAgendaItem, score: number) => {
    if (item.block.blockType !== 'structured_checkin_log') return;
    triggerSuccessHaptic();
    const primaryMetric = item.block.payload.metrics[0];
    const isLow = primaryMetric?.alertBelow !== undefined && score <= primaryMetric.alertBelow;
    logProgramBlockEvent({
      clientId: activeClient.id,
      enrollmentId: item.enrollmentId,
      block: item.block,
      logDate: selectedDateISO,
      programDay: item.programDay,
      status: isLow ? 'flagged' : 'completed',
      metricValue: score,
      entry: {
        scores: { [primaryMetric?.key ?? 'energy']: score },
        symptoms: isLow ? ['Afternoon Dip'] : ['Clear'],
      },
    });
  };

  const handleQuickMeal = (item: MaterializedAgendaItem, option: string) => {
    triggerSuccessHaptic();
    const lower = option.toLowerCase();
    const status: LogStatus = lower.includes('skip')
      ? 'skipped'
      : lower.includes('mod')
        ? 'partial'
        : 'completed';
    logProgramBlockEvent({
      clientId: activeClient.id,
      enrollmentId: item.enrollmentId,
      block: item.block,
      logDate: selectedDateISO,
      programDay: item.programDay,
      status,
      entry: { selectedOption: option },
    });
  };

  const handleDetailLog = (params: {
    status: LogStatus;
    metricValue?: number;
    entry: ProgramLogEntry;
  }) => {
    if (!selectedAgendaItem) return;
    logProgramBlockEvent({
      clientId: activeClient.id,
      enrollmentId: selectedAgendaItem.enrollmentId,
      block: selectedAgendaItem.block,
      logDate: selectedDateISO,
      programDay: selectedAgendaItem.programDay,
      status: params.status,
      metricValue: params.metricValue,
      entry: params.entry,
    });
  };

  const nextPendingItem: MaterializedAgendaItem | undefined = useMemo(() => {
    const currentWin = getCurrentTimeWindow();
    const currentBucket = pendingWindows.find((w) => w.window === currentWin);
    if (currentBucket && currentBucket.items.length > 0) {
      return currentBucket.items[0];
    }
    return pendingWindows[0]?.items[0];
  }, [pendingWindows]);

  const primaryBriefing = agenda.pinnedBriefings[0];

  const focusCardProps: UpNextFocusProps = useMemo(() => {
    const dayCaption = primaryPlan
      ? `Day ${primaryPlan.programDay} of ${primaryPlan.durationDays}`
      : undefined;

    // 1. Live or imminent home nurse visit takes top priority on Today
    if (imminentVisit) {
      const startTime = imminentVisit.timeSlot.split('–')[0]?.trim() ?? imminentVisit.timeSlot;
      const nurseContactId = imminentVisit.nurseId ?? 'nurse-maya';
      const nurseContact = getCareContact(nurseContactId);
      return {
        kind: 'visit',
        eyebrow:
          imminentVisit.status === 'en_route'
            ? 'Nurse En Route · 8 min'
            : `Home Nurse · ${startTime}`,
        title: imminentVisit.title,
        subtitle: `${imminentVisit.nurseName ?? 'Concierge RN'} · Cold-chain verified 4 °C`,
        ctaLabel: 'Track Visit',
        onPrimaryAction: () => setSelectedAppointmentId(imminentVisit.id),
        portraitSource: getNursePortrait(imminentVisit.nurseId, imminentVisit.nurseName),
        visitStage: getArrivalStage(imminentVisit),
        onCall: () =>
          void dialCareContact({
            name: imminentVisit.nurseName ?? nurseContact.name,
            phone: nurseContact.phone,
          }),
        onMessage: () =>
          setMessageRecipient({
            id: nurseContactId,
            name: imminentVisit.nurseName ?? nurseContact.name,
            subtitle: `${imminentVisit.title} · ${imminentVisit.timeSlot}`,
          }),
        completedCount: agenda.requiredCompleted,
        totalCount: agenda.requiredTotal,
        dayCaption,
      };
    }

    // 2. Next uncompleted daily step
    if (nextPendingItem) {
      const { block } = nextPendingItem;
      const winTitle = FRIENDLY_WINDOW_META[block.schedule.timeWindow].title;
      const isQuickToggle =
        block.blockType === 'medication_protocol' || block.blockType === 'daily_lifestyle_task';
      const isMilestone = block.blockType === 'nurse_or_lab_milestone';

      return {
        kind: 'action',
        eyebrow: isViewingToday ? `Up Next · ${winTitle}` : `${winTitle} Step`,
        title: block.title,
        subtitle: getFriendlyActionSubtitle(nextPendingItem),
        ctaLabel: isQuickToggle ? 'Mark Done' : isMilestone ? 'Book Visit' : 'Log Now',
        onPrimaryAction: () => {
          if (isQuickToggle) {
            handleQuickToggle(nextPendingItem);
          } else {
            setSelectedAgendaKey(nextPendingItem.key);
          }
        },
        onCardPress: () => setSelectedAgendaKey(nextPendingItem.key),
        thumbnailSource: getRitualThumbnail(block),
        completedCount: agenda.requiredCompleted,
        totalCount: agenda.requiredTotal,
        dayCaption,
      };
    }

    // 3. Unwatched briefing or peptide intro
    if (primaryBriefing) {
      const isIntro = primaryBriefing.block.blockType === 'peptide_intro';
      return {
        kind: 'briefing',
        eyebrow: isIntro ? 'Ready to Unlock' : 'Briefing from Sir Larry',
        title: primaryBriefing.block.title,
        subtitle: getFriendlyActionSubtitle(primaryBriefing),
        ctaLabel: isIntro ? 'Review & Unlock' : 'Watch Briefing',
        onPrimaryAction: () => setSelectedAgendaKey(primaryBriefing.key),
        portraitSource: isIntro ? undefined : getSirLarryPortrait(),
        thumbnailSource: isIntro ? getRitualThumbnail(primaryBriefing.block) : undefined,
        completedCount: agenda.requiredCompleted,
        totalCount: agenda.requiredTotal,
        dayCaption,
      };
    }

    // 4. All done for the day
    if (agenda.requiredTotal > 0 && remainingRequired === 0) {
      return {
        kind: 'complete',
        eyebrow: isViewingToday ? 'All Caught Up' : 'Day Complete',
        title: 'You hit every target',
        subtitle: primaryPlan
          ? `Great consistency on ${primaryPlan.programTitle}. Rest and recover.`
          : 'Everything scheduled for this day is complete.',
        completedCount: agenda.requiredCompleted,
        totalCount: agenda.requiredTotal,
        dayCaption,
      };
    }

    // 5. Empty / no active program
    return {
      kind: 'empty',
      eyebrow: 'Daily Care Plan',
      title: 'Ready when you are',
      subtitle: 'Choose a guided care plan to build your personalized daily routine.',
      ctaLabel: 'Explore Programs',
      onPrimaryAction: () => router.push('/(client)/programs'),
      completedCount: 0,
      totalCount: 0,
      dayCaption,
    };
  }, [
    imminentVisit,
    nextPendingItem,
    primaryBriefing,
    agenda.requiredCompleted,
    agenda.requiredTotal,
    remainingRequired,
    primaryPlan,
    isViewingToday,
    handleQuickToggle,
    router,
  ]);

  const secondaryBriefing =
    primaryBriefing && focusCardProps.kind !== 'briefing' ? primaryBriefing : undefined;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
      >
        <TodayHeader
          eyebrow={formatReadableDate(selectedDateISO)}
          title={getHeaderTitle(selectedDateISO, todayISO)}
          rightAction={
            !isViewingToday ? (
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setSelectedDateISO(todayISO);
                }}
                accessibilityRole="button"
                accessibilityLabel="Return to today"
                className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 active:bg-brand-100"
              >
                <Text className="font-sans-semibold text-[12px] text-brand-700">Today</Text>
              </Pressable>
            ) : undefined
          }
        />

        <ResponsiveContainer style={{ gap: isTablet ? 24 : 20 }}>
          {/* FAMILIAR 7-DAY WEEK STRIP */}
          <WeekDateStrip
            days={weekDays}
            selectedDateISO={selectedDateISO}
            onSelectDate={(dateISO) => {
              setSelectedDateISO(dateISO);
              setSelectedWindow('all');
            }}
          />

          {/* HERO ROW: Side-by-side on iPad when a secondary briefing is present */}
          <View
            style={
              isTablet && secondaryBriefing && activeClient.status !== 'pending_review'
                ? { flexDirection: 'row', gap: 18, alignItems: 'stretch' }
                : { gap: 20 }
            }
          >
            <View
              style={
                isTablet && secondaryBriefing && activeClient.status !== 'pending_review'
                  ? { flex: 1.15 }
                  : undefined
              }
            >
              {/* PENDING QUALIFICATION STATE */}
              {activeClient.status === 'pending_review' ? (
                <View className="gap-4 rounded-[26px] border border-border bg-white p-6">
                  <View className="flex-row items-center gap-3">
                    <Image
                      source={getSirLarryPortrait()}
                      contentFit="cover"
                      contentPosition="top"
                      style={{ width: 48, height: 48, borderRadius: 24 }}
                    />
                    <View className="flex-1 gap-1">
                      <View className="flex-row items-center gap-1.5">
                        <ShieldCheck size={15} color={Palette.amberText} />
                        <Badge
                          label={
                            activeClient.intake.structuredQualification
                              ? 'Under Clinical Review'
                              : 'Action Needed'
                          }
                          tone={activeClient.intake.structuredQualification ? 'amber' : 'blue'}
                        />
                      </View>
                      <Text className="font-sans-medium text-[12.5px] text-ink-secondary">
                        Sir Larry, NP · Clinical Director
                      </Text>
                    </View>
                  </View>
                  <Text className="font-serif text-[26px] leading-[32px] text-ink">
                    {activeClient.intake.structuredQualification
                      ? 'Sir Larry is reviewing your intake'
                      : `Welcome, ${clientFirstName} — complete your clinical assessment`}
                  </Text>
                  <Text className="font-sans text-[15px] leading-[22px] text-ink-secondary">
                    {activeClient.intake.structuredQualification
                      ? 'Once approved, your personalized daily plan, video briefings, and mobile nurse visits will appear right here.'
                      : 'Your NovaLife account is ready. Share your baseline goals and clinical safety answers (~2 min) so Sir Larry can unlock your protocol.'}
                  </Text>
                  {!activeClient.intake.structuredQualification ? (
                    <Button
                      label="Start Clinical Assessment"
                      fullWidth
                      onPress={() =>
                        router.push({
                          pathname: '/onboarding-intake',
                          params:
                            activeClient.intake.primaryGoals.length > 0
                              ? { goals: activeClient.intake.primaryGoals.join('|') }
                              : undefined,
                        })
                      }
                    />
                  ) : null}
                  <Button
                    label="Preview Sir Larry Approval View"
                    variant="outline"
                    fullWidth
                    onPress={() => {
                      setRole('provider');
                      router.replace('/(provider)');
                    }}
                  />
                </View>
              ) : (
                /* SINGLE HUMAN-ANCHORED "ONE BIG THING" FOCUS CARD */
                <UpNextFocusCard {...focusCardProps} />
              )}
            </View>

            {/* CINEMATIC BRIEFING POSTER FROM SIR LARRY */}
            {secondaryBriefing ? (
              <View
                style={
                  isTablet && activeClient.status !== 'pending_review'
                    ? { flex: 0.85 }
                    : undefined
                }
                className="gap-2"
              >
                {!isTablet || activeClient.status === 'pending_review' ? (
                  <Text className="px-0.5 font-sans-semibold text-[11px] uppercase tracking-[1px] text-ink-muted">
                    {secondaryBriefing.block.blockType === 'peptide_intro'
                      ? 'Ready to Unlock'
                      : 'Briefing from Sir Larry'}
                  </Text>
                ) : null}
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setSelectedAgendaKey(secondaryBriefing.key);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${secondaryBriefing.block.title}`}
                  className="relative overflow-hidden rounded-[24px] bg-forest active:opacity-95"
                  style={{
                    height: isTablet && activeClient.status !== 'pending_review' ? undefined : isTablet ? 236 : 196,
                    minHeight: isTablet && activeClient.status !== 'pending_review' ? 230 : undefined,
                    flex: isTablet && activeClient.status !== 'pending_review' ? 1 : undefined,
                    shadowColor: '#0F1A14',
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.1,
                    shadowRadius: 14,
                    elevation: 3,
                  }}
                >
                  <Image
                    source={
                      secondaryBriefing.block.blockType === 'peptide_intro'
                        ? getRitualThumbnail(secondaryBriefing.block)
                        : getSirLarryBriefingStill()
                    }
                    contentFit="cover"
                    contentPosition="top"
                    transition={250}
                    style={StyleSheet.absoluteFill}
                  />
                  <ScrimOverlay variant="editorial" tint="#091912" />

                  {/* Centered frosted Play circle for video briefings */}
                  {secondaryBriefing.block.blockType === 'video_briefing' ? (
                    <View
                      pointerEvents="none"
                      style={StyleSheet.absoluteFill}
                      className="items-center justify-center pb-5"
                    >
                      <View
                        style={{
                          backgroundColor: 'rgba(246, 244, 239, 0.28)',
                          borderColor: 'rgba(255, 255, 255, 0.45)',
                          borderWidth: 1,
                        }}
                        className="h-14 w-14 items-center justify-center rounded-full"
                      >
                        <Play size={22} color="#FFFFFF" fill="#FFFFFF" style={{ marginLeft: 3 }} />
                      </View>
                    </View>
                  ) : null}

                  {/* Bottom overlay caption + duration */}
                  <View className="flex-1 justify-end p-4">
                    <View className="mb-1.5 flex-row items-center gap-2">
                      <View
                        style={{ backgroundColor: 'rgba(7, 20, 15, 0.65)' }}
                        className="rounded-md px-2 py-0.5"
                      >
                        <Text
                          style={{ fontVariant: ['tabular-nums'] }}
                          className="font-sans-semibold text-[11px] text-white"
                        >
                          {secondaryBriefing.block.blockType === 'video_briefing'
                            ? formatDurationMMSS(secondaryBriefing.block.payload.durationSec)
                            : 'Peptide Intro'}
                        </Text>
                      </View>
                      <Text numberOfLines={1} className="flex-1 font-sans-medium text-[12px] text-white/80">
                        {secondaryBriefing.block.blockType === 'video_briefing'
                          ? secondaryBriefing.block.payload.speaker
                          : secondaryBriefing.block.blockType === 'peptide_intro'
                            ? secondaryBriefing.block.payload.dosageOverview
                            : secondaryBriefing.block.subtitle}
                      </Text>
                    </View>
                    <Text
                      numberOfLines={2}
                      className="font-serif text-[21px] leading-[26px] text-white"
                    >
                      {secondaryBriefing.block.title}
                    </Text>
                  </View>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* SAFETY-CRITICAL DOSAGE OVERLAP ALERT (ONLY WHEN PRESENT) */}
          {agenda.conflicts.map((conflict) => (
            <View
              key={conflict.conflictKey}
              className="flex-row items-start gap-3 rounded-2xl border border-rose-text/20 bg-rose-bg p-4"
            >
              <AlertTriangle size={18} color={Palette.roseText} style={{ marginTop: 1 }} />
              <View className="flex-1 gap-1">
                <Text className="font-sans-bold text-[13px] text-rose-text">
                  Confirm {conflict.compoundName} Dose
                </Text>
                <Text className="font-sans text-[13px] leading-[19px] text-ink">
                  {conflict.message}
                </Text>
              </View>
            </View>
          ))}

          {/* ONBOARDING CHECKLIST (WHEN STILL ONBOARDING) */}
          {activeClient.status === 'approved_onboarding' ? (
            <View>
              <SectionHeader
                title="Getting Started"
                meta={`${completedOnboarding} of ${activeClient.onboardingSteps.length}`}
              />
              <InsetGroup dividerInset={56}>
                {activeClient.onboardingSteps.map((step) => (
                  <Pressable
                    key={step.id}
                    onPress={() => {
                      triggerLightHaptic();
                      toggleOnboardingStep(activeClient.id, step.id);
                    }}
                    className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-surface/60"
                  >
                    <View
                      className={`h-6 w-6 items-center justify-center rounded-full border-[1.5px] ${
                        step.completed
                          ? 'border-brand-700 bg-brand-700'
                          : 'border-border bg-white'
                      }`}
                    >
                      {step.completed ? <Check size={13} color="#FFFFFF" strokeWidth={2.8} /> : null}
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text
                        className={`font-sans-semibold text-[14px] ${
                          step.completed ? 'text-ink-muted line-through' : 'text-ink'
                        }`}
                      >
                        {step.title}
                      </Text>
                      <Text numberOfLines={2} className="font-sans text-[12px] text-ink-secondary">
                        {step.description}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </InsetGroup>
            </View>
          ) : null}

          {/* TIME-OF-DAY FILTER PILLS (WHEN 2+ WINDOWS HAVE REMAINING STEPS) */}
          {pendingWindows.length >= 2 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
            >
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setSelectedWindow('all');
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: effectiveWindow === 'all' }}
                className={`rounded-full px-4 py-2 ${
                  effectiveWindow === 'all'
                    ? 'bg-forest'
                    : 'border border-border bg-white active:bg-stone'
                }`}
              >
                <Text
                  className={`font-sans-semibold text-[13px] ${
                    effectiveWindow === 'all' ? 'text-white' : 'text-ink-secondary'
                  }`}
                >
                  All ({pendingWindows.reduce((sum, w) => sum + w.items.length, 0)})
                </Text>
              </Pressable>

              {pendingWindows.map((win) => {
                const active = effectiveWindow === win.window;
                return (
                  <Pressable
                    key={win.window}
                    onPress={() => {
                      triggerLightHaptic();
                      setSelectedWindow(win.window);
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    className={`rounded-full px-4 py-2 ${
                      active
                        ? 'bg-forest'
                        : 'border border-border bg-white active:bg-stone'
                    }`}
                  >
                    <Text
                      className={`font-sans-semibold text-[13px] ${
                        active ? 'text-white' : 'text-ink-secondary'
                      }`}
                    >
                      {FRIENDLY_WINDOW_META[win.window].title} ({win.items.length})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* PHOTO-THUMBNAILED TIME-WINDOWED SCHEDULE */}
          <LayoutAnimationConfig skipEntering>
            {visiblePendingWindows.map((win) => {
              const meta = FRIENDLY_WINDOW_META[win.window];
              return (
                <Animated.View
                  key={win.window}
                  layout={LinearTransition.springify().damping(20)}
                  entering={FadeIn.duration(200)}
                  exiting={FadeOut.duration(160)}
                >
                  <SectionHeader title={meta.title} meta={meta.hint} />
                  <InsetGroup dividerInset={82}>
                    {win.items.map((item) => {
                      const linkedNurseNote =
                        imminentVisit &&
                        item.block.blockType === 'medication_protocol' &&
                        item.block.payload.administeredBy === 'nurse'
                          ? `${item.block.payload.dosage} · Included in ${imminentVisit.timeSlot.split('–')[0]?.trim() ?? 'today’s'} nurse visit`
                          : undefined;

                      return (
                        <AgendaBlockRow
                          key={item.key}
                          item={item}
                          metaNote={linkedNurseNote}
                          vialRemainingPct={findVialRemaining(item)}
                          onOpenDetail={(it) => setSelectedAgendaKey(it.key)}
                          onQuickComplete={handleQuickToggle}
                          onQuickEnergyScore={handleQuickEnergy}
                          onQuickMealOption={handleQuickMeal}
                        />
                      );
                    })}
                  </InsetGroup>
                </Animated.View>
              );
            })}

            {/* COLLAPSIBLE COMPLETED SECTION */}
            {completedItems.length > 0 ? (
              <Animated.View layout={LinearTransition.springify().damping(20)}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setCompletedExpanded((prev) => !prev);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: completedExpanded }}
                  className="flex-row items-center justify-between rounded-[20px] border border-border/70 bg-white/85 px-4 py-3.5 active:bg-white"
                >
                  <View className="flex-row items-center gap-2.5">
                    <View className="h-6 w-6 items-center justify-center rounded-full bg-brand-100">
                      <Check size={13} color={Palette.brand800} strokeWidth={2.8} />
                    </View>
                    <Text className="font-sans-semibold text-[14px] text-ink-secondary">
                      Completed ({completedItems.length})
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-1">
                    <Text className="font-sans-medium text-[12px] text-ink-muted">
                      {completedExpanded ? 'Hide' : 'Show'}
                    </Text>
                    <ChevronDown
                      size={16}
                      color={Palette.inkMuted}
                      style={{
                        transform: [{ rotate: completedExpanded ? '180deg' : '0deg' }],
                      }}
                    />
                  </View>
                </Pressable>

                {completedExpanded ? (
                  <Animated.View
                    entering={FadeIn.duration(180)}
                    exiting={FadeOut.duration(140)}
                    className="mt-2.5"
                  >
                    <InsetGroup dividerInset={82}>
                      {completedItems.map((item) => (
                        <AgendaBlockRow
                          key={item.key}
                          item={item}
                          vialRemainingPct={findVialRemaining(item)}
                          onOpenDetail={(it) => setSelectedAgendaKey(it.key)}
                          onQuickComplete={handleQuickToggle}
                          onQuickEnergyScore={handleQuickEnergy}
                          onQuickMealOption={handleQuickMeal}
                        />
                      ))}
                    </InsetGroup>
                  </Animated.View>
                ) : null}
              </Animated.View>
            ) : null}
          </LayoutAnimationConfig>

          {/* REAL HUMAN CARE TEAM QUICK-CONNECT STRIP */}
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setMessageRecipient({
                id: 'sir-larry',
                name: 'Sir Larry, NP',
                subtitle: 'Clinical Director · Direct Concierge',
              });
            }}
            accessibilityRole="button"
            accessibilityLabel="Message your NovaLife Care Team"
            className="flex-row items-center justify-between gap-3 rounded-[22px] border border-border/80 bg-white px-4 py-3.5 active:bg-stone/50"
            style={{
              shadowColor: '#0F1A14',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.04,
              shadowRadius: 8,
              elevation: 1,
            }}
          >
            <View className="flex-1 flex-row items-center gap-3">
              {/* Overlapping real clinician portraits */}
              <View className="flex-row items-center">
                <View className="h-10 w-10 overflow-hidden rounded-full border-2 border-white bg-stone">
                  <Image
                    source={getSirLarryPortrait()}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
                <View className="-ml-3 h-10 w-10 overflow-hidden rounded-full border-2 border-white bg-stone">
                  <Image
                    source={getNursePortrait(primaryNurse?.id, primaryNurse?.fullName)}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
              </View>

              <View className="flex-1 gap-0.5">
                <Text className="font-sans-semibold text-[14px] text-ink">Your Care Team</Text>
                <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
                  Sir Larry & {primaryNurse?.fullName.split(',')[0] ?? 'Maya'} · On call
                </Text>
              </View>
            </View>

            <View className="rounded-full bg-forest px-3.5 py-2">
              <Text className="font-sans-semibold text-[12px] text-white">Message</Text>
            </View>
          </Pressable>

          {/* CARE PLAN & CLINICAL DIRECTOR NOTE FOOTER WITH REAL IMAGERY */}
          {triage.activeEnrollments.length > 0 ? (
            <View className="pt-1">
              <SectionHeader title="Your Care Plan" />
              <InsetGroup dividerInset={74}>
                {triage.activeEnrollments.map((snap) => (
                  <Pressable
                    key={snap.enrollmentId}
                    onPress={() => router.push(`/program/${snap.programId}`)}
                    className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-surface/60"
                  >
                    <View className="h-11 w-11 overflow-hidden rounded-xl border border-border/70 bg-stone">
                      <Image
                        source={getProgramCover(snap.programId)}
                        contentFit="cover"
                        style={{ width: '100%', height: '100%' }}
                      />
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text numberOfLines={1} className="font-sans-semibold text-[14px] text-ink">
                        {snap.programTitle}
                      </Text>
                      <Text className="font-sans text-[12px] text-ink-secondary">
                        Day {snap.programDay} of {snap.durationDays} · {snap.phaseTitle}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={Palette.inkMuted} />
                  </Pressable>
                ))}

                {activeClient.providerNote ? (
                  <Pressable
                    onPress={() => setCareNoteOpen(true)}
                    className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-surface/60"
                  >
                    <View className="h-11 w-11 overflow-hidden rounded-full border border-border/70 bg-stone">
                      <Image
                        source={getSirLarryPortrait()}
                        contentFit="cover"
                        contentPosition="top"
                        style={{ width: '100%', height: '100%' }}
                      />
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text className="font-sans-semibold text-[14px] text-ink">
                        Note from Sir Larry
                      </Text>
                      <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
                        {activeClient.providerNote}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={Palette.inkMuted} />
                  </Pressable>
                ) : null}
              </InsetGroup>
            </View>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>

      {/* BLOCK DETAIL & LOGGING SHEET */}
      <ProgramBlockDetailSheet
        visible={Boolean(selectedAgendaItem)}
        onClose={() => setSelectedAgendaKey(null)}
        item={selectedAgendaItem}
        navigation={selectedAgendaNavigation}
        onLogBlock={handleDetailLog}
        onActivatePeptideIntro={(introBlock) => {
          if (!selectedAgendaItem) return;
          const ver = state.programVersions.find(
            (v) => v.id === introBlock.programVersionId,
          );
          const linked = introBlock.payload.linkedProtocolBlockId
            ? ver?.blocks.find(
                (b): b is Extract<typeof b, { blockType: 'medication_protocol' }> =>
                  b.id === introBlock.payload.linkedProtocolBlockId &&
                  b.blockType === 'medication_protocol',
              )
            : undefined;
          activatePeptideFromIntro({
            clientId: activeClient.id,
            enrollmentId: selectedAgendaItem.enrollmentId,
            introBlock,
            programDay: selectedAgendaItem.programDay,
            linkedProtocolBlock: linked,
          });
          if (introBlock.payload.activationMode === 'provider_consult') {
            router.push('/(client)/book');
          }
        }}
        onBookMilestone={() => router.push('/(client)/book')}
        onBookDirectNurse={() => router.push('/(client)/book')}
        onCustomizeMovement={
          selectedAgendaItem
            ? ({ block, title, durationMin, cue, schedule, reason }) => {
                upsertEnrollmentOverride({
                  enrollmentId: selectedAgendaItem.enrollmentId,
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

      {/* APPOINTMENT DETAIL SHEET WITH REAL ACTIONS */}
      <DetailSheet
        visible={Boolean(selectedAppointment)}
        onClose={() => setSelectedAppointmentId(null)}
        title={selectedAppointment?.title ?? ''}
        subtitle={
          selectedAppointment
            ? `${selectedAppointment.dateLabel} · ${selectedAppointment.timeSlot}`
            : ''
        }
        headerLeading={
          selectedAppointment ? (
            <Image
              source={
                selectedAppointment.type === 'telehealth_consult'
                  ? getSirLarryPortrait()
                  : getNursePortrait(selectedAppointment.nurseId, selectedAppointment.nurseName)
              }
              contentFit="cover"
              contentPosition="top"
              style={{ width: 46, height: 46, borderRadius: 23 }}
            />
          ) : undefined
        }
      >
        {selectedAppointment ? (
          <View className="gap-4 pb-2 pt-1">
            <View className="gap-2.5 rounded-2xl bg-surface p-4">
              <View className="flex-row items-center gap-2.5">
                <Clock size={15} color={Palette.brand700} />
                <Text className="font-sans-semibold text-[13.5px] text-ink">
                  {selectedAppointment.dateLabel} · {selectedAppointment.timeSlot}
                </Text>
              </View>
              <Pressable
                onPress={() => void openMapsForLocation(selectedAppointment.locationOrLink)}
                className="flex-row items-center gap-2.5 active:opacity-70"
              >
                <MapPin size={15} color={Palette.brand700} />
                <Text className="flex-1 font-sans text-[13.5px] text-brand-700 underline">
                  {selectedAppointment.locationOrLink}
                </Text>
              </Pressable>
              {selectedAppointment.nurseName ? (
                <View className="flex-row items-center gap-2.5">
                  <Calendar size={15} color={Palette.brand700} />
                  <Text className="font-sans text-[13.5px] text-ink-secondary">
                    Assigned Clinician: {selectedAppointment.nurseName}
                  </Text>
                </View>
              ) : null}
            </View>

            {selectedAppointment.notes ? (
              <Text className="font-sans text-[14px] leading-[21px] text-ink-secondary">
                {selectedAppointment.notes}
              </Text>
            ) : null}

            {/* Real Call + Message Row */}
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => {
                  const id = selectedAppointment.nurseId ?? 'nurse-maya';
                  const name = selectedAppointment.nurseName ?? 'Maya Santos, RN';
                  setSelectedAppointmentId(null);
                  setMessageRecipient({
                    id,
                    name,
                    subtitle: `${selectedAppointment.title} · ${selectedAppointment.timeSlot}`,
                  });
                }}
                className="min-h-[46px] flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-white active:bg-surface"
              >
                <MessageCircle size={15} color={Palette.forest} />
                <Text className="font-sans-semibold text-[14px] text-forest">Message</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const contact = getCareContact(selectedAppointment.nurseId ?? 'nurse-maya');
                  void dialCareContact({
                    name: selectedAppointment.nurseName ?? contact.name,
                    phone: contact.phone,
                  });
                }}
                className="min-h-[46px] flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-white active:bg-surface"
              >
                <Phone size={15} color={Palette.forest} />
                <Text className="font-sans-semibold text-[14px] text-forest">Call</Text>
              </Pressable>
            </View>

            <Button
              label="Manage in Visits"
              fullWidth
              onPress={() => {
                setSelectedAppointmentId(null);
                router.push('/(client)/book');
              }}
            />
          </View>
        ) : null}
      </DetailSheet>

      {/* CLINICAL NOTE SHEET WITH REAL AUTHOR & DIRECT REPLY */}
      <DetailSheet
        visible={careNoteOpen}
        onClose={() => setCareNoteOpen(false)}
        title="Clinical Note from Sir Larry"
        subtitle="Personalized care guidance"
        headerLeading={
          <Image
            source={getSirLarryPortrait()}
            contentFit="cover"
            contentPosition="top"
            style={{ width: 46, height: 46, borderRadius: 23 }}
          />
        }
      >
        <View className="gap-4 pb-2 pt-1">
          <Text className="font-sans text-[15px] leading-[23px] text-ink">
            {activeClient.providerNote}
          </Text>
          <Button
            label="Reply to Sir Larry"
            fullWidth
            onPress={() => {
              setCareNoteOpen(false);
              setMessageRecipient({
                id: 'sir-larry',
                name: 'Sir Larry, NP',
                subtitle: 'Clinical Director · Regarding your care note',
              });
            }}
          />
        </View>
      </DetailSheet>

      {/* REAL IN-APP CONCIERGE MESSAGE SHEET */}
      <ConciergeMessageSheet
        visible={Boolean(messageRecipient)}
        onClose={() => setMessageRecipient(null)}
        recipientId={messageRecipient?.id ?? 'sir-larry'}
        recipientName={messageRecipient?.name}
        contextSubtitle={messageRecipient?.subtitle}
        clientFirstName={clientFirstName}
      />
    </SafeAreaView>
  );
}
