import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Plus,
  SlidersHorizontal,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddClientSheet } from '@/components/provider/AddClientSheet';
import { ClientDetailSheet } from '@/components/provider/ClientDetailSheet';
import { ClientOverridesSheet } from '@/components/provider/ClientOverridesSheet';
import { IntakeReviewSheet } from '@/components/provider/IntakeReviewSheet';
import { ProgramEditorSheet } from '@/components/provider/ProgramEditorSheet';
import {
  ProviderFocusHero,
  type ProviderFocusHeroProps,
} from '@/components/provider/ProviderFocusHero';
import { ProviderQuickActionsSheet } from '@/components/provider/ProviderQuickActionsSheet';
import {
  type PracticeReportData,
  ProviderReportsPanel,
} from '@/components/provider/ProviderReportsPanel';
import { ScheduleVisitSheet } from '@/components/provider/ScheduleVisitSheet';
import { SearchInput } from '@/components/provider/SearchInput';
import { VisitManageSheet } from '@/components/provider/VisitManageSheet';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TodayHeader } from '@/components/ui/TodayHeader';
import {
  getClientPortrait,
  getNursePortrait,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import {
  type ClientTriageSummary,
  computeClientTriageSummary,
  toISODate,
} from '@/engine/programEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { ClientProfile } from '@/types/domain';

type WorkspaceTab = 'tasks' | 'clients' | 'reports';
type TaskCategory = 'all' | 'triage' | 'intakes' | 'refills' | 'visits';

interface PriorityTaskItem {
  id: string;
  category: Exclude<TaskCategory, 'all'>;
  urgency: number; // lower = higher priority
  title: string;
  subtitle: string;
  meta?: string;
  badgeLabel: string;
  badgeTone: BadgeTone;
  actionLabel: string;
  avatarType: 'client' | 'nurse';
  avatarId?: string | null;
  avatarName?: string | null;
  dotColor: string;
  onPress: () => void;
  onPrimaryAction: () => void;
}

interface ClientRadarEntry {
  client: ClientProfile;
  triage: ClientTriageSummary | null;
  lowVialCount: number;
  urgencyScore: number;
  needsAttention: boolean;
  statusLine: string;
  badgeLabel: string;
  badgeTone: BadgeTone;
}

function formatTodayDate(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function hapticLight() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

function avgNumbers(values: (number | null | undefined)[]): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, v) => sum + v, 0) / valid.length);
}

export default function ProviderOverviewScreen() {
  const router = useRouter();
  const { state, refillClientPeptideVial } = useApp();
  const { isTablet, tabBarBottomClearance } = useResponsive();

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('tasks');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('all');
  const [clientQuery, setClientQuery] = useState('');
  const [onTrackExpanded, setOnTrackExpanded] = useState(true);

  const [quickActionsOpen, setQuickActionsOpen] = useState(false);
  const [reviewClientId, setReviewClientId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [overrideClientId, setOverrideClientId] = useState<string | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [scheduleVisitOpen, setScheduleVisitOpen] = useState(false);
  const [scheduleVisitClientId, setScheduleVisitClientId] = useState<string | undefined>(undefined);
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [newProgramOpen, setNewProgramOpen] = useState(false);
  const [customPlanClientId, setCustomPlanClientId] = useState<string | undefined>(undefined);

  const todayISO = useMemo(() => toISODate(), []);

  const pendingClients = useMemo(
    () => state.clients.filter((c) => c.status === 'pending_review'),
    [state.clients],
  );
  const activeClients = useMemo(
    () => state.clients.filter((c) => c.status === 'active'),
    [state.clients],
  );
  const onboardingClients = useMemo(
    () => state.clients.filter((c) => c.status === 'approved_onboarding'),
    [state.clients],
  );

  const upcomingVisits = useMemo(
    () =>
      state.appointments
        .filter((a) => a.status !== 'completed' && a.status !== 'cancelled')
        .sort((a, b) => {
          const score = (x: typeof a) =>
            x.status === 'en_route' ? 0 : x.dateLabel.toLowerCase() === 'today' ? 1 : 2;
          return score(a) - score(b);
        }),
    [state.appointments],
  );

  const availableNurses = useMemo(
    () => state.nurses.filter((n) => n.available),
    [state.nurses],
  );

  // Practice-wide daily dose adherence
  const { dosesLogged, dosesTotal, todayAdherencePct } = useMemo(() => {
    const activePeps = activeClients.flatMap((c) =>
      c.activePeptides.filter((p) => p.status === 'active'),
    );
    const taken = activePeps.filter((p) => p.takenToday).length;
    const total = activePeps.length;
    return {
      dosesLogged: taken,
      dosesTotal: total,
      todayAdherencePct: total > 0 ? Math.round((taken / total) * 100) : 100,
    };
  }, [activeClients]);

  // Compute 7-day telemetry triage for every non-pending client once
  const triageByClientId = useMemo(() => {
    const map = new Map<string, ClientTriageSummary>();
    for (const client of state.clients) {
      if (client.status === 'pending_review') continue;
      map.set(
        client.id,
        computeClientTriageSummary({
          clientId: client.id,
          asOfDateISO: todayISO,
          windowDays: 7,
          programs: state.programs,
          versions: state.programVersions,
          enrollments: state.enrollments,
          overrides: state.overrides,
          logs: state.programLogs,
        }),
      );
    }
    return map;
  }, [
    state.clients,
    todayISO,
    state.programs,
    state.programVersions,
    state.enrollments,
    state.overrides,
    state.programLogs,
  ]);

  const driftAlerts = useMemo(
    () =>
      state.clients
        .map((client) => {
          const triage = triageByClientId.get(client.id);
          return triage && triage.driftFlags.length > 0 ? { client, triage } : null;
        })
        .filter((item): item is { client: ClientProfile; triage: ClientTriageSummary } =>
          Boolean(item),
        )
        .sort((a, b) => {
          const aHigh = a.triage.driftFlags[0]?.severity === 'high' ? 0 : 1;
          const bHigh = b.triage.driftFlags[0]?.severity === 'high' ? 0 : 1;
          if (aHigh !== bHigh) return aHigh - bHigh;
          return b.triage.driftFlags.length - a.triage.driftFlags.length;
        }),
    [state.clients, triageByClientId],
  );

  const lowVialAlerts = useMemo(
    () =>
      state.clients.flatMap((client) =>
        client.activePeptides
          .filter((p) => p.status === 'active' && p.vialRemainingPct <= 30)
          .map((peptide) => ({ client, peptide })),
      ),
    [state.clients],
  );

  // Unified, urgency-sorted priority task queue
  const priorityTasks: PriorityTaskItem[] = useMemo(() => {
    const items: PriorityTaskItem[] = [];

    // 1. Clinical drift & telemetry alerts
    for (const { client, triage } of driftAlerts) {
      const topFlag = triage.driftFlags[0];
      const plan = triage.activeEnrollments[0];
      const isHigh = topFlag.severity === 'high';
      items.push({
        id: `drift-${client.id}`,
        category: 'triage',
        urgency: isHigh ? 10 : 25,
        title: client.fullName,
        subtitle: topFlag.title,
        meta: [
          plan ? `${plan.programTitle} · Day ${plan.programDay}` : null,
          triage.outcomeTrend.latestValue !== null
            ? `Energy ${triage.outcomeTrend.latestValue}/5`
            : null,
        ]
          .filter(Boolean)
          .join(' · '),
        badgeLabel: `${triage.driftFlags.length} ${triage.driftFlags.length === 1 ? 'flag' : 'flags'}`,
        badgeTone: isHigh ? 'rose' : 'amber',
        actionLabel: 'Review',
        avatarType: 'client',
        avatarId: client.id,
        avatarName: client.fullName,
        dotColor: isHigh ? Palette.roseText : Palette.amberText,
        onPress: () => setSelectedClientId(client.id),
        onPrimaryAction: () => setSelectedClientId(client.id),
      });
    }

    // 2. Pending intake approvals
    for (const client of pendingClients) {
      items.push({
        id: `intake-${client.id}`,
        category: 'intakes',
        urgency: 20,
        title: client.fullName,
        subtitle: `Intake awaiting approval · ${client.intake.primaryGoals.slice(0, 2).join(', ')}`,
        meta: client.intake.preferHomeNurse ? 'Requests home nurse' : 'Self-administered',
        badgeLabel: 'Intake',
        badgeTone: 'amber',
        actionLabel: 'Approve',
        avatarType: 'client',
        avatarId: client.id,
        avatarName: client.fullName,
        dotColor: Palette.amberText,
        onPress: () => setReviewClientId(client.id),
        onPrimaryAction: () => setReviewClientId(client.id),
      });
    }

    // 3. Low vial refills (1-tap inline action!)
    for (const { client, peptide } of lowVialAlerts) {
      items.push({
        id: `vial-${client.id}-${peptide.id}`,
        category: 'refills',
        urgency: 30,
        title: `${client.fullName} · ${peptide.name}`,
        subtitle: `Vial supply at ${peptide.vialRemainingPct}% remaining`,
        meta: peptide.dosage,
        badgeLabel: 'Low Vial',
        badgeTone: 'amber',
        actionLabel: 'Refill',
        avatarType: 'client',
        avatarId: client.id,
        avatarName: client.fullName,
        dotColor: Palette.champagne,
        onPress: () => setSelectedClientId(client.id),
        onPrimaryAction: () => {
          refillClientPeptideVial(client.id, peptide.id);
          hapticSuccess();
        },
      });
    }

    // 4. Live & upcoming visits
    for (const appt of upcomingVisits) {
      const isEnRoute = appt.status === 'en_route';
      const isToday = appt.dateLabel.trim().toLowerCase() === 'today';
      items.push({
        id: `visit-${appt.id}`,
        category: 'visits',
        urgency: isEnRoute ? 15 : isToday ? 35 : 50,
        title: `${appt.clientName} · ${appt.title}`,
        subtitle: `${appt.dateLabel} · ${appt.timeSlot.split('–')[0]?.trim() ?? appt.timeSlot}`,
        meta: appt.nurseName ?? 'Sir Larry · Video',
        badgeLabel: isEnRoute ? 'En Route' : isToday ? 'Today' : appt.dateLabel,
        badgeTone: isEnRoute ? 'blue' : 'green',
        actionLabel: 'Manage',
        avatarType: 'nurse',
        avatarId: appt.nurseId,
        avatarName: appt.nurseName ?? 'Sir Larry',
        dotColor: isEnRoute ? Palette.blueText : Palette.brand600,
        onPress: () => setSelectedVisitId(appt.id),
        onPrimaryAction: () => setSelectedVisitId(appt.id),
      });
    }

    return items.sort((a, b) => a.urgency - b.urgency);
  }, [driftAlerts, pendingClients, lowVialAlerts, upcomingVisits, refillClientPeptideVial]);

  const taskCounts = useMemo(
    () => ({
      all: priorityTasks.length,
      triage: driftAlerts.length,
      intakes: pendingClients.length,
      refills: lowVialAlerts.length,
      visits: upcomingVisits.length,
    }),
    [
      priorityTasks.length,
      driftAlerts.length,
      pendingClients.length,
      lowVialAlerts.length,
      upcomingVisits.length,
    ],
  );

  const urgentTaskCount = driftAlerts.length + pendingClients.length + lowVialAlerts.length;

  const filteredTasks = useMemo(
    () =>
      taskCategory === 'all'
        ? priorityTasks
        : priorityTasks.filter((t) => t.category === taskCategory),
    [priorityTasks, taskCategory],
  );

  // Client Triage Radar — separates clients needing action from thriving clients
  const clientRadar = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    const entries: ClientRadarEntry[] = state.clients
      .filter((client) => {
        if (!q) return true;
        return (
          client.fullName.toLowerCase().includes(q) ||
          client.occupation.toLowerCase().includes(q) ||
          client.location.toLowerCase().includes(q) ||
          client.activePeptides.some((p) => p.name.toLowerCase().includes(q)) ||
          client.intake.primaryGoals.some((g) => g.toLowerCase().includes(q))
        );
      })
      .map((client) => {
        const triage = triageByClientId.get(client.id) ?? null;
        const activePeps = client.activePeptides.filter((p) => p.status === 'active');
        const lowVialCount = activePeps.filter((p) => p.vialRemainingPct <= 30).length;
        const flagCount = triage?.driftFlags.length ?? 0;
        const hasHighFlag = triage?.driftFlags.some((f) => f.severity === 'high') ?? false;
        const isPending = client.status === 'pending_review';
        const isSetup = client.status === 'approved_onboarding';

        const needsAttention = isPending || flagCount > 0 || lowVialCount > 0;
        const urgencyScore = hasHighFlag
          ? 0
          : isPending
            ? 1
            : flagCount > 0
              ? 2
              : lowVialCount > 0
                ? 3
                : isSetup
                  ? 4
                  : 5;

        let statusLine = `${client.occupation} · ${client.location}`;
        if (isPending) {
          statusLine = `Intake pending · ${client.intake.primaryGoals.slice(0, 2).join(', ')}`;
        } else if (flagCount > 0 && triage) {
          statusLine = triage.driftFlags[0].title;
        } else if (lowVialCount > 0) {
          statusLine = `${lowVialCount} low vial needs refill`;
        } else if (isSetup) {
          const done = client.onboardingSteps.filter((s) => s.completed).length;
          statusLine = `Onboarding · ${done}/${client.onboardingSteps.length} steps complete`;
        } else if (triage) {
          const snap = triage.activeEnrollments[0];
          const adh = triage.overallAdherencePct !== null ? `${triage.overallAdherencePct}% 7d` : 'Active';
          statusLine = snap
            ? `${snap.programTitle} · Day ${snap.programDay} · ${adh}`
            : `On track · ${adh}`;
        }

        const badgeLabel = hasHighFlag
          ? `${flagCount} ${flagCount === 1 ? 'flag' : 'flags'}`
          : isPending
            ? 'Intake'
            : flagCount > 0
              ? 'Watch'
              : lowVialCount > 0
                ? 'Low Vial'
                : isSetup
                  ? 'Setup'
                  : 'On Track';

        const badgeTone: BadgeTone = hasHighFlag
          ? 'rose'
          : isPending || flagCount > 0 || lowVialCount > 0
            ? 'amber'
            : isSetup
              ? 'blue'
              : 'green';

        return {
          client,
          triage,
          lowVialCount,
          urgencyScore,
          needsAttention,
          statusLine,
          badgeLabel,
          badgeTone,
        };
      })
      .sort((a, b) => a.urgencyScore - b.urgencyScore);

    return {
      attention: entries.filter((e) => e.needsAttention),
      onTrack: entries.filter((e) => !e.needsAttention),
    };
  }, [state.clients, clientQuery, triageByClientId]);

  // Practice Reports aggregation
  const reportData: PracticeReportData = useMemo(() => {
    const triages = Array.from(triageByClientId.values());
    const adherence7dPct =
      avgNumbers(triages.map((t) => t.overallAdherencePct)) ?? todayAdherencePct;

    const clinicalPct = avgNumbers(triages.map((t) => t.pillarAdherence.clinical));
    const nutritionPct = avgNumbers(triages.map((t) => t.pillarAdherence.nutrition));
    const lifestylePct = avgNumbers(triages.map((t) => t.pillarAdherence.lifestyle));
    const telemetryPct = avgNumbers(triages.map((t) => t.pillarAdherence.telemetry));

    const energyValues = triages
      .map((t) => t.outcomeTrend.latestValue)
      .filter((v): v is number => v !== null);
    const avgEnergyScore =
      energyValues.length > 0
        ? Math.round((energyValues.reduce((s, v) => s + v, 0) / energyValues.length) * 10) / 10
        : null;

    const deltaValues = triages
      .map((t) => t.outcomeTrend.delta)
      .filter((v): v is number => v !== null);
    const avgEnergyDelta =
      deltaValues.length > 0
        ? Math.round((deltaValues.reduce((s, v) => s + v, 0) / deltaValues.length) * 10) / 10
        : null;

    const atRiskIds = new Set(driftAlerts.map((d) => d.client.id));
    const atRiskCount = atRiskIds.size;
    const thrivingCount = activeClients.filter((c) => !atRiskIds.has(c.id)).length;

    return {
      adherence7dPct,
      todayDosesLogged: dosesLogged,
      todayDosesTotal: dosesTotal,
      activeCount: activeClients.length,
      setupCount: onboardingClients.length,
      pendingCount: pendingClients.length,
      totalClients: state.clients.length,
      atRiskCount,
      thrivingCount,
      availableNurses: availableNurses.length,
      totalNurses: state.nurses.length,
      upcomingVisitsCount: upcomingVisits.length,
      avgEnergyScore,
      avgEnergyDelta,
      pillars: [
        {
          key: 'clinical',
          label: 'Clinical & Peptides',
          pct: clinicalPct,
          detail: 'Doses & protocols',
        },
        {
          key: 'nutrition',
          label: 'Nutrition & Meals',
          pct: nutritionPct,
          detail: 'Macro targets',
        },
        {
          key: 'lifestyle',
          label: 'Lifestyle & Habits',
          pct: lifestylePct,
          detail: 'Daily rituals',
        },
        {
          key: 'telemetry',
          label: 'Check-In Logs',
          pct: telemetryPct,
          detail: 'Energy & symptoms',
        },
      ],
      qualificationFlowsCount: state.qualificationFlows.length,
      qualificationInvitesCount: state.qualificationInvites.length,
    };
  }, [
    triageByClientId,
    todayAdherencePct,
    dosesLogged,
    dosesTotal,
    activeClients,
    onboardingClients.length,
    pendingClients.length,
    state.clients.length,
    driftAlerts,
    availableNurses.length,
    state.nurses.length,
    upcomingVisits.length,
    state.qualificationFlows.length,
    state.qualificationInvites.length,
  ]);

  // "One Big Thing" Hero Card props — surfaces the single highest-priority action
  const heroProps: ProviderFocusHeroProps = useMemo(() => {
    const footerLabel =
      dosesTotal > 0
        ? `Practice adherence · ${dosesLogged}/${dosesTotal} doses logged today`
        : `${activeClients.length} active clients · 7-day telemetry`;
    const footerPct = dosesTotal > 0 ? todayAdherencePct : reportData.adherence7dPct;

    // 1. High-priority clinical drift
    if (driftAlerts.length > 0) {
      const top = driftAlerts[0];
      const flag = top.triage.driftFlags[0];
      const plan = top.triage.activeEnrollments[0];
      return {
        kind: 'drift',
        eyebrow: 'Clinical Priority',
        metaLabel: `${top.triage.driftFlags.length} ${top.triage.driftFlags.length === 1 ? 'flag' : 'flags'}`,
        title: `${top.client.fullName} needs check-in`,
        subtitle: `${flag.title}${plan ? ` · ${plan.programTitle}` : ''}`,
        ctaLabel: 'Review Client',
        onPrimaryAction: () => setSelectedClientId(top.client.id),
        secondaryLabel: 'Personalize',
        onSecondaryAction: () => setOverrideClientId(top.client.id),
        portraitSource: getClientPortrait(top.client.id, top.client.fullName),
        footerLabel,
        footerPct,
      };
    }

    // 2. Pending intake review
    if (pendingClients.length > 0) {
      const nextIntake = pendingClients[0];
      return {
        kind: 'intake',
        eyebrow: 'Intake Ready for Review',
        metaLabel:
          pendingClients.length > 1 ? `${pendingClients.length} pending` : 'New Applicant',
        title: nextIntake.fullName,
        subtitle: `${nextIntake.occupation} · Goals: ${nextIntake.intake.primaryGoals.slice(0, 2).join(', ')}`,
        ctaLabel: 'Review & Approve',
        onPrimaryAction: () => setReviewClientId(nextIntake.id),
        portraitSource: getClientPortrait(nextIntake.id, nextIntake.fullName),
        footerLabel,
        footerPct,
      };
    }

    // 3. En-route mobile nurse visit
    const enRouteVisit = upcomingVisits.find((v) => v.status === 'en_route');
    if (enRouteVisit) {
      return {
        kind: 'visit',
        eyebrow: 'Live Dispatch · En Route',
        metaLabel: enRouteVisit.timeSlot.split('–')[0]?.trim(),
        title: `${enRouteVisit.clientName} · ${enRouteVisit.title}`,
        subtitle: `${enRouteVisit.nurseName ?? 'Concierge RN'} is heading to ${enRouteVisit.locationOrLink}`,
        ctaLabel: 'Manage Visit',
        onPrimaryAction: () => setSelectedVisitId(enRouteVisit.id),
        portraitSource: getNursePortrait(enRouteVisit.nurseId, enRouteVisit.nurseName),
        footerLabel,
        footerPct,
      };
    }

    // 4. Low vial alert
    if (lowVialAlerts.length > 0) {
      const topVial = lowVialAlerts[0];
      return {
        kind: 'refill',
        eyebrow: 'Supply Alert',
        metaLabel: `${topVial.peptide.vialRemainingPct}% left`,
        title: `${topVial.client.fullName} · ${topVial.peptide.name}`,
        subtitle: 'Low vial supply detected — refill now to prevent missed doses.',
        ctaLabel: 'Refill Vial',
        onPrimaryAction: () => {
          refillClientPeptideVial(topVial.client.id, topVial.peptide.id);
          hapticSuccess();
        },
        secondaryLabel: 'View Client',
        onSecondaryAction: () => setSelectedClientId(topVial.client.id),
        portraitSource: getClientPortrait(topVial.client.id, topVial.client.fullName),
        footerLabel,
        footerPct,
      };
    }

    // 5. All clear
    return {
      kind: 'clear',
      eyebrow: 'Sir Larry Practice Pulse',
      metaLabel: 'All Clear',
      title: 'Practice running smoothly',
      subtitle: `${activeClients.length} active clients · ${availableNurses.length}/${state.nurses.length} nurses available for dispatch`,
      ctaLabel: 'Dispatch Visit',
      onPrimaryAction: () => {
        setScheduleVisitClientId(undefined);
        setScheduleVisitOpen(true);
      },
      portraitSource: getSirLarryPortrait(),
      footerLabel,
      footerPct,
    };
  }, [
    dosesTotal,
    dosesLogged,
    activeClients.length,
    todayAdherencePct,
    reportData.adherence7dPct,
    driftAlerts,
    pendingClients,
    upcomingVisits,
    lowVialAlerts,
    availableNurses.length,
    state.nurses.length,
    refillClientPeptideVial,
  ]);

  const customPlanClient = useMemo(
    () => state.clients.find((c) => c.id === customPlanClientId),
    [state.clients, customPlanClientId],
  );

  const handleOpenRadarClient = (client: ClientProfile) => {
    if (client.status === 'pending_review') {
      setReviewClientId(client.id);
    } else {
      setSelectedClientId(client.id);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* CALM SINGLE-LINE EDITORIAL HEADER (matches Client Today screen) */}
        <TodayHeader
          eyebrow={formatTodayDate()}
          title="Overview"
          containerVariant="wide"
          rightAction={
            <Pressable
              onPress={() => {
                hapticLight();
                setQuickActionsOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Open quick actions"
              className="h-11 flex-row items-center gap-1.5 rounded-full bg-forest px-4 active:bg-forest-soft"
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text className="font-sans-semibold text-[14px] text-white">New</Text>
            </Pressable>
          }
        />

        <ResponsiveContainer variant="wide" style={{ gap: isTablet ? 24 : 20, paddingTop: 2 }}>
          {/* TIER 1: "ONE BIG THING" HUMAN-ANCHORED PRIORITY HERO */}
          <ProviderFocusHero {...heroProps} />

          {/* TIER 2: CALM MODE SWITCHER — TASKS / CLIENTS / REPORTS */}
          <SegmentedControl<WorkspaceTab>
            value={workspaceTab}
            onChange={setWorkspaceTab}
            options={[
              {
                key: 'tasks',
                label: urgentTaskCount > 0 ? `Tasks (${urgentTaskCount})` : 'Tasks',
              },
              { key: 'clients', label: `Clients (${state.clients.length})` },
              { key: 'reports', label: 'Reports' },
            ]}
          />

          {/* ==================== MODE 1: PRIORITY TASKS ==================== */}
          {workspaceTab === 'tasks' ? (
            <View className="gap-4">
              {/* Batch-triage filter chips so high client volume stays effortless */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {(
                  [
                    { key: 'all', label: `All (${taskCounts.all})` },
                    { key: 'triage', label: `Triage (${taskCounts.triage})` },
                    { key: 'intakes', label: `Intakes (${taskCounts.intakes})` },
                    { key: 'refills', label: `Refills (${taskCounts.refills})` },
                    { key: 'visits', label: `Visits (${taskCounts.visits})` },
                  ] as const
                ).map((chip) => {
                  const active = taskCategory === chip.key;
                  return (
                    <Pressable
                      key={chip.key}
                      onPress={() => {
                        hapticLight();
                        setTaskCategory(chip.key);
                      }}
                      className={cn(
                        'min-h-[36px] flex-row items-center justify-center rounded-full border px-3.5 py-1.5',
                        active
                          ? 'border-forest bg-forest'
                          : 'border-border/80 bg-white active:bg-stone/60',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12.5px]',
                          active ? 'text-white' : 'text-ink-secondary',
                        )}
                      >
                        {chip.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View>
                <SectionHeader
                  title={
                    taskCategory === 'all'
                      ? 'Priority Queue'
                      : taskCategory === 'triage'
                        ? 'Clinical Triage'
                        : taskCategory === 'intakes'
                          ? 'Pending Intakes'
                          : taskCategory === 'refills'
                            ? 'Low Vial Refills'
                            : 'Scheduled Visits'
                  }
                  meta={
                    filteredTasks.length === 0
                      ? 'All clear'
                      : `${filteredTasks.length} ${filteredTasks.length === 1 ? 'item' : 'items'}`
                  }
                />

                {filteredTasks.length === 0 ? (
                  <InsetGroup>
                    <ListRow
                      title="Nothing pending here"
                      subtitle={
                        taskCategory === 'all'
                          ? 'Every intake is reviewed, protocols are on track, and vials are stocked.'
                          : 'Zero open items in this category right now.'
                      }
                      leading={<CheckCircle2 size={20} color={Palette.brand600} />}
                    />
                  </InsetGroup>
                ) : (
                  <InsetGroup dividerInset={68}>
                    {filteredTasks.map((task) => {
                      const portrait =
                        task.avatarType === 'nurse'
                          ? getNursePortrait(task.avatarId, task.avatarName)
                          : getClientPortrait(task.avatarId, task.avatarName);

                      return (
                        <Pressable
                          key={task.id}
                          onPress={task.onPress}
                          accessibilityRole="button"
                          accessibilityLabel={`${task.title}: ${task.subtitle}`}
                          className="flex-row items-center gap-3 px-4 py-3.5 active:bg-surface/70"
                        >
                          {/* Human portrait with subtle urgency dot */}
                          <View className="relative">
                            <View className="h-11 w-11 overflow-hidden rounded-full border border-border bg-stone">
                              <Image
                                source={portrait}
                                contentFit="cover"
                                contentPosition="top"
                                transition={200}
                                style={{ width: '100%', height: '100%' }}
                              />
                            </View>
                            <View
                              style={{ backgroundColor: task.dotColor }}
                              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white"
                            />
                          </View>

                          {/* Task summary */}
                          <View className="flex-1 pr-1">
                            <View className="flex-row items-center gap-1.5">
                              <Text
                                numberOfLines={1}
                                className="flex-1 font-sans-bold text-[14.5px] leading-[20px] text-ink"
                              >
                                {task.title}
                              </Text>
                            </View>
                            <Text
                              numberOfLines={1}
                              className="mt-0.5 font-sans-medium text-[12.5px] leading-[18px] text-ink-secondary"
                            >
                              {task.subtitle}
                            </Text>
                            {task.meta ? (
                              <Text
                                numberOfLines={1}
                                className="mt-0.5 font-sans text-[11.5px] text-ink-muted"
                              >
                                {task.meta}
                              </Text>
                            ) : null}
                          </View>

                          {/* 1-tap inline action pill */}
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              task.onPrimaryAction();
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`${task.actionLabel} ${task.title}`}
                            className={cn(
                              'min-h-[34px] items-center justify-center rounded-full px-3.5 py-1.5',
                              task.category === 'refills'
                                ? 'bg-brand-50 active:bg-brand-100'
                                : task.category === 'intakes'
                                  ? 'bg-forest active:bg-forest-soft'
                                  : 'bg-stone active:bg-border',
                            )}
                          >
                            <Text
                              className={cn(
                                'font-sans-semibold text-[12.5px]',
                                task.category === 'refills'
                                  ? 'text-brand-800'
                                  : task.category === 'intakes'
                                    ? 'text-white'
                                    : 'text-ink',
                              )}
                            >
                              {task.actionLabel}
                            </Text>
                          </Pressable>
                        </Pressable>
                      );
                    })}
                  </InsetGroup>
                )}
              </View>

              {/* Compact operational pulse strip at bottom of Tasks */}
              <InsetGroup dividerInset={46}>
                <ListRow
                  title="Practice Health & 7-Day Reports"
                  subtitle={`${reportData.adherence7dPct}% adherence · ${reportData.availableNurses}/${reportData.totalNurses} nurses ready`}
                  leading={<ClipboardCheck size={18} color={Palette.brand700} />}
                  showChevron
                  onPress={() => {
                    hapticLight();
                    setWorkspaceTab('reports');
                  }}
                />
                <ListRow
                  title="All Mobile Nurse Dispatches"
                  subtitle={`${upcomingVisits.length} active ${upcomingVisits.length === 1 ? 'visit' : 'visits'} on schedule`}
                  leading={<Calendar size={18} color={Palette.inkMuted} />}
                  showChevron
                  onPress={() => router.push('/(provider)/nurses')}
                />
              </InsetGroup>
            </View>
          ) : null}

          {/* ==================== MODE 2: CLIENT TRIAGE RADAR ==================== */}
          {workspaceTab === 'clients' ? (
            <View className="gap-5">
              <SearchInput
                value={clientQuery}
                onChangeText={setClientQuery}
                placeholder="Filter by client, peptide, goal, or city…"
              />

              {/* NEEDS ATTENTION GROUP (high-signal clients first) */}
              <View>
                <SectionHeader
                  title="Needs Attention"
                  meta={
                    clientRadar.attention.length > 0
                      ? `${clientRadar.attention.length} ${
                          clientRadar.attention.length === 1 ? 'client' : 'clients'
                        }`
                      : 'All clear'
                  }
                />

                {clientRadar.attention.length === 0 ? (
                  <InsetGroup>
                    <ListRow
                      title="No clients flagged"
                      subtitle="Everyone matching this filter is on track."
                      leading={<CheckCircle2 size={20} color={Palette.brand600} />}
                    />
                  </InsetGroup>
                ) : (
                  <InsetGroup dividerInset={68}>
                    {clientRadar.attention.map((entry) => {
                      const { client } = entry;
                      const isPending = client.status === 'pending_review';
                      return (
                        <Pressable
                          key={client.id}
                          onPress={() => handleOpenRadarClient(client)}
                          className="gap-2.5 px-4 py-3.5 active:bg-surface/70"
                        >
                          <View className="flex-row items-center gap-3">
                            <View className="h-11 w-11 overflow-hidden rounded-full border border-border bg-stone">
                              <Image
                                source={getClientPortrait(client.id, client.fullName)}
                                contentFit="cover"
                                contentPosition="top"
                                transition={200}
                                style={{ width: '100%', height: '100%' }}
                              />
                            </View>

                            <View className="flex-1 pr-1">
                              <Text
                                numberOfLines={1}
                                className="font-sans-bold text-[15px] text-ink"
                              >
                                {client.fullName}
                              </Text>
                              <Text
                                numberOfLines={1}
                                className="mt-0.5 font-sans text-[12.5px] text-ink-secondary"
                              >
                                {entry.statusLine}
                              </Text>
                            </View>

                            <Badge label={entry.badgeLabel} tone={entry.badgeTone} />
                          </View>

                          {/* Fast 1-tap operator controls so you never drown in nested screens */}
                          <View className="flex-row items-center gap-2 pl-14">
                            {isPending ? (
                              <Pressable
                                onPress={(e) => {
                                  e.stopPropagation();
                                  setReviewClientId(client.id);
                                }}
                                className="rounded-full bg-forest px-3.5 py-1.5 active:bg-forest-soft"
                              >
                                <Text className="font-sans-semibold text-[12px] text-white">
                                  Review & Approve
                                </Text>
                              </Pressable>
                            ) : (
                              <>
                                <Pressable
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    setOverrideClientId(client.id);
                                  }}
                                  className="flex-row items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 active:bg-brand-100"
                                >
                                  <SlidersHorizontal size={11} color={Palette.brand700} />
                                  <Text className="font-sans-semibold text-[12px] text-brand-800">
                                    Personalize
                                  </Text>
                                </Pressable>
                                <Pressable
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    setScheduleVisitClientId(client.id);
                                    setScheduleVisitOpen(true);
                                  }}
                                  className="rounded-full bg-stone px-3 py-1.5 active:bg-border"
                                >
                                  <Text className="font-sans-semibold text-[12px] text-ink">
                                    Dispatch
                                  </Text>
                                </Pressable>
                              </>
                            )}
                          </View>
                        </Pressable>
                      );
                    })}
                  </InsetGroup>
                )}
              </View>

              {/* ON TRACK GROUP (quiet, collapsible so healthy clients never create noise) */}
              <View>
                <Pressable
                  onPress={() => {
                    hapticLight();
                    setOnTrackExpanded((prev) => !prev);
                  }}
                  className="mb-2.5 flex-row items-center justify-between px-1"
                >
                  <View className="flex-row items-center gap-1.5">
                    <Text className="font-sans-bold text-[16px] leading-[22px] text-ink">
                      On Track
                    </Text>
                    <Text className="font-sans-medium text-[13px] text-ink-muted">
                      ({clientRadar.onTrack.length})
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1">
                    <Text className="font-sans-semibold text-[13px] text-brand-700">
                      {onTrackExpanded ? 'Collapse' : 'Show'}
                    </Text>
                    <ChevronDown
                      size={15}
                      color={Palette.brand700}
                      style={{
                        transform: [{ rotate: onTrackExpanded ? '180deg' : '0deg' }],
                      }}
                    />
                  </View>
                </Pressable>

                {onTrackExpanded ? (
                  clientRadar.onTrack.length === 0 ? (
                    <InsetGroup>
                      <ListRow
                        title="No other clients"
                        subtitle="All matching clients are listed above."
                      />
                    </InsetGroup>
                  ) : (
                    <InsetGroup dividerInset={68}>
                      {clientRadar.onTrack.map((entry) => {
                        const { client, triage } = entry;
                        return (
                          <Pressable
                            key={client.id}
                            onPress={() => handleOpenRadarClient(client)}
                            className="flex-row items-center gap-3 px-4 py-3 active:bg-surface/70"
                          >
                            <View className="h-10 w-10 overflow-hidden rounded-full border border-border bg-stone">
                              <Image
                                source={getClientPortrait(client.id, client.fullName)}
                                contentFit="cover"
                                contentPosition="top"
                                transition={200}
                                style={{ width: '100%', height: '100%' }}
                              />
                            </View>
                            <View className="flex-1 pr-1">
                              <Text
                                numberOfLines={1}
                                className="font-sans-semibold text-[14.5px] text-ink"
                              >
                                {client.fullName}
                              </Text>
                              <Text
                                numberOfLines={1}
                                className="mt-0.5 font-sans text-[12px] text-ink-secondary"
                              >
                                {entry.statusLine}
                              </Text>
                            </View>
                            {triage?.outcomeTrend.latestValue !== null &&
                            triage?.outcomeTrend.latestValue !== undefined ? (
                              <Text
                                style={{ fontVariant: ['tabular-nums'] }}
                                className="font-sans-semibold text-[12px] text-brand-700"
                              >
                                {triage.outcomeTrend.latestValue}/5
                              </Text>
                            ) : (
                              <Badge label={entry.badgeLabel} tone={entry.badgeTone} />
                            )}
                            <ChevronRight size={15} color={Palette.inkMuted} />
                          </Pressable>
                        );
                      })}
                    </InsetGroup>
                  )
                ) : null}
              </View>

              <Pressable
                onPress={() => router.push('/(provider)/clients')}
                className="items-center justify-center rounded-full border border-border bg-white py-3 active:bg-stone/50"
              >
                <Text className="font-sans-semibold text-[13.5px] text-forest">
                  Open Full Client Directory →
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* ==================== MODE 3: PRACTICE REPORTS ==================== */}
          {workspaceTab === 'reports' ? (
            <ProviderReportsPanel
              report={reportData}
              onOpenClients={() => router.push('/(provider)/clients')}
              onOpenDispatch={() => router.push('/(provider)/nurses')}
              onOpenFlows={() => router.push('/qualification-studio')}
              onAddClient={() => setAddClientOpen(true)}
              onNewProgram={() => {
                setCustomPlanClientId(undefined);
                setNewProgramOpen(true);
              }}
              onJumpToClientRadar={(target) => {
                setWorkspaceTab('clients');
                if (target === 'on_track') {
                  setOnTrackExpanded(true);
                }
              }}
            />
          ) : null}
        </ResponsiveContainer>
      </ScrollView>

      {/* QUICK ACTIONS SHEET */}
      <ProviderQuickActionsSheet
        visible={quickActionsOpen}
        onClose={() => setQuickActionsOpen(false)}
        onDispatchVisit={() => {
          setScheduleVisitClientId(undefined);
          setScheduleVisitOpen(true);
        }}
        onAddClient={() => setAddClientOpen(true)}
        onNewProgram={() => {
          setCustomPlanClientId(undefined);
          setNewProgramOpen(true);
        }}
        onOpenFlows={() => router.push('/qualification-studio')}
      />

      {/* SHARED MANAGEMENT SHEETS */}
      <IntakeReviewSheet
        clientId={reviewClientId}
        onClose={() => setReviewClientId(null)}
      />

      <ClientDetailSheet
        clientId={selectedClientId}
        onClose={() => setSelectedClientId(null)}
        onOpenVisit={(apptId) => setSelectedVisitId(apptId)}
        onScheduleVisit={(cid) => {
          setScheduleVisitClientId(cid);
          setScheduleVisitOpen(true);
        }}
        onOpenCustomProgram={(cid) => {
          setCustomPlanClientId(cid);
          setNewProgramOpen(true);
        }}
      />

      <ClientOverridesSheet
        clientId={overrideClientId}
        onClose={() => setOverrideClientId(null)}
      />

      <VisitManageSheet
        appointmentId={selectedVisitId}
        onClose={() => setSelectedVisitId(null)}
      />

      <ScheduleVisitSheet
        visible={scheduleVisitOpen}
        onClose={() => setScheduleVisitOpen(false)}
        initialClientId={scheduleVisitClientId}
      />

      <AddClientSheet
        visible={addClientOpen}
        onClose={() => setAddClientOpen(false)}
        onCreated={(cid) => setSelectedClientId(cid)}
      />

      <ProgramEditorSheet
        visible={newProgramOpen}
        onClose={() => {
          setNewProgramOpen(false);
          setCustomPlanClientId(undefined);
        }}
        assignedClientId={customPlanClient?.id}
        assignedClientName={customPlanClient?.fullName}
      />
    </SafeAreaView>
  );
}
