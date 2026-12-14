import type {
  BlockAuthority,
  ClientProgramLog,
  EnrollmentBlockOverride,
  LogActor,
  MedicationProtocolPayload,
  ProgramBlock,
  ProgramEnrollment,
  ProgramPeptideBlueprint,
  ProgramPhase,
  ProgramPillar,
  ProgramSection,
  ProgramTab,
  ProgramTemplate,
  ProgramVersion,
  StructuredCheckinLogPayload,
  TimeWindow,
} from '../types/domain';
import { TIME_WINDOW_META } from '../types/programOs';

const MS_PER_DAY = 86_400_000;

export function toISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODateUTC(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function addDaysISO(dateISO: string, days: number): string {
  const dt = parseISODateUTC(dateISO);
  dt.setUTCDate(dt.getUTCDate() + days);
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysISO(startISO: string, endISO: string): number {
  const start = parseISODateUTC(startISO).getTime();
  const end = parseISODateUTC(endISO).getTime();
  return Math.floor((end - start) / MS_PER_DAY);
}

/** Returns 0 = Sun, 1 = Mon ... 6 = Sat in UTC so YYYY-MM-DD is timezone-invariant. */
export function getWeekdayUTC(dateISO: string): number {
  return parseISODateUTC(dateISO).getUTCDay();
}

export interface EnrollmentProgress {
  programDay: number;
  rawDay: number;
  durationDays: number;
  progressPct: number;
  daysRemaining: number;
  isBeforeStart: boolean;
  isWithinProgram: boolean;
  activePhase?: ProgramPhase;
}

export function getEnrollmentProgress(
  enrollment: ProgramEnrollment,
  version: ProgramVersion,
  dateISO: string,
): EnrollmentProgress {
  const rawDay = diffDaysISO(enrollment.startDate, dateISO) + 1 - (enrollment.pausedDaysTotal || 0);
  const isBeforeStart = rawDay < 1;
  const isWithinProgram = rawDay >= 1 && rawDay <= version.durationDays;
  const programDay = Math.max(1, Math.min(version.durationDays, rawDay));
  const sortedPhases = [...version.phases].sort((a, b) => a.phaseIndex - b.phaseIndex);
  const activePhase =
    sortedPhases.find((p) => programDay >= p.startDay && programDay <= p.endDay) ??
    sortedPhases[sortedPhases.length - 1];

  return {
    programDay,
    rawDay,
    durationDays: version.durationDays,
    progressPct: isBeforeStart
      ? 0
      : Math.min(100, Math.round((programDay / Math.max(1, version.durationDays)) * 100)),
    daysRemaining: Math.max(0, version.durationDays - programDay),
    isBeforeStart,
    isWithinProgram,
    activePhase,
  };
}

export interface EffectiveBlockResult {
  block: ProgramBlock;
  isOverridden: boolean;
  overrideReason?: string;
  overriddenBy?: LogActor;
}

export function applyEnrollmentOverride(
  block: ProgramBlock,
  override?: EnrollmentBlockOverride,
): EffectiveBlockResult | null {
  if (!override) {
    return { block, isOverridden: false };
  }
  if (override.action === 'disable') {
    return null;
  }

  const mergedSchedule = override.overrideSchedule
    ? { ...block.schedule, ...override.overrideSchedule }
    : block.schedule;

  const mergedPayload = override.overridePayload
    ? ({ ...block.payload, ...override.overridePayload } as ProgramBlock['payload'])
    : block.payload;

  const nextBlock = {
    ...block,
    title: override.overrideTitle?.trim() || block.title,
    schedule: mergedSchedule,
    payload: mergedPayload,
  } as ProgramBlock;

  return {
    block: nextBlock,
    isOverridden: true,
    overrideReason: override.reason,
    overriddenBy: override.createdBy,
  };
}

export interface ScheduleEvaluation {
  scheduled: boolean;
  lockedByPrerequisite: boolean;
}

export function isBlockScheduledOnDate(
  block: ProgramBlock,
  phase: ProgramPhase | undefined,
  versionDurationDays: number,
  programDay: number,
  dateISO: string,
  completedBlockIds: Set<string>,
): ScheduleEvaluation {
  const { schedule } = block;
  const windowStart = schedule.startDay ?? phase?.startDay ?? 1;
  const windowEnd = schedule.endDay ?? phase?.endDay ?? versionDurationDays;

  if (programDay < windowStart || programDay > windowEnd) {
    return { scheduled: false, lockedByPrerequisite: false };
  }

  let due = false;
  switch (schedule.recurrence) {
    case 'once_on_day':
      due = programDay === windowStart;
      break;
    case 'daily':
    case 'phase_always':
      due = true;
      break;
    case 'weekly_days': {
      const weekday = getWeekdayUTC(dateISO);
      due = Array.isArray(schedule.weekdays) && schedule.weekdays.includes(weekday);
      break;
    }
    case 'cycle_on_off': {
      const onDays = Math.max(1, schedule.cycleOnDays ?? 5);
      const offDays = Math.max(1, schedule.cycleOffDays ?? 2);
      const cycleLen = onDays + offDays;
      const offset = programDay - windowStart;
      due = offset >= 0 && offset % cycleLen < onDays;
      break;
    }
  }

  if (!due) {
    return { scheduled: false, lockedByPrerequisite: false };
  }

  const lockedByPrerequisite = Boolean(
    schedule.prerequisiteBlockId && !completedBlockIds.has(schedule.prerequisiteBlockId),
  );

  return { scheduled: true, lockedByPrerequisite };
}

export function getLatestLogForBlockOnDate(
  logs: ClientProgramLog[],
  enrollmentId: string,
  blockId: string,
  dateISO: string,
): ClientProgramLog | undefined {
  let latest: ClientProgramLog | undefined;
  for (const log of logs) {
    if (
      log.enrollmentId === enrollmentId &&
      log.blockId === blockId &&
      log.logDate === dateISO
    ) {
      if (!latest || log.loggedAt >= latest.loggedAt) {
        latest = log;
      }
    }
  }
  return latest;
}

export interface ProtocolConflict {
  conflictKey: string;
  compoundName: string;
  programs: { programTitle: string; dosage: string; enrollmentId: string; blockId: string }[];
  message: string;
}

export interface MaterializedAgendaItem {
  key: string;
  enrollmentId: string;
  programId: string;
  programTitle: string;
  programDay: number;
  phaseTitle: string;
  block: ProgramBlock;
  isOverridden: boolean;
  overrideReason?: string;
  overriddenBy?: LogActor;
  lockedByPrerequisite: boolean;
  latestLog?: ClientProgramLog;
  isCompleted: boolean;
  isFlagged: boolean;
  sharedProgramTitles: string[];
  conflict?: ProtocolConflict;
}

export interface DailyAgendaWindow {
  window: TimeWindow;
  label: string;
  shortLabel: string;
  items: MaterializedAgendaItem[];
}

export interface PillarCounts {
  done: number;
  total: number;
}

export interface DailyAgenda {
  dateISO: string;
  items: MaterializedAgendaItem[];
  pinnedBriefings: MaterializedAgendaItem[];
  vaultResources: MaterializedAgendaItem[];
  windows: DailyAgendaWindow[];
  conflicts: ProtocolConflict[];
  requiredTotal: number;
  requiredCompleted: number;
  adherencePct: number;
  pillarSummary: Record<ProgramPillar, PillarCounts>;
}

export interface MaterializeAgendaInput {
  clientId: string;
  dateISO: string;
  programs: ProgramTemplate[];
  versions: ProgramVersion[];
  enrollments: ProgramEnrollment[];
  overrides: EnrollmentBlockOverride[];
  logs: ClientProgramLog[];
}

function normalizeDosage(dosage: string): string {
  return dosage.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function materializeDailyAgenda(input: MaterializeAgendaInput): DailyAgenda {
  const { clientId, dateISO, programs, versions, enrollments, overrides, logs } = input;
  const programById = new Map(programs.map((p) => [p.id, p]));
  const versionById = new Map(versions.map((v) => [v.id, v]));

  const activeEnrollments = enrollments.filter(
    (e) => e.clientId === clientId && e.status === 'active',
  );

  const clientLogs = logs.filter((l) => l.clientId === clientId);
  const rawActionItems: MaterializedAgendaItem[] = [];
  const pinnedBriefings: MaterializedAgendaItem[] = [];
  const vaultResources: MaterializedAgendaItem[] = [];

  for (const enrollment of activeEnrollments) {
    const version = versionById.get(enrollment.programVersionId);
    const program = programById.get(enrollment.programId);
    if (!version || !program) continue;

    const progress = getEnrollmentProgress(enrollment, version, dateISO);
    if (!progress.isWithinProgram) continue;

    const phaseById = new Map(version.phases.map((ph) => [ph.id, ph]));
    const overrideByBlockId = new Map(
      overrides
        .filter((o) => o.enrollmentId === enrollment.id)
        .map((o) => [o.blockId, o]),
    );

    const enrollmentLogs = clientLogs.filter((l) => l.enrollmentId === enrollment.id);
    const everCompletedBlockIds = new Set<string>();
    const latestEverByBlock = new Map<string, ClientProgramLog>();

    for (const log of enrollmentLogs) {
      if (log.logDate <= dateISO) {
        const prev = latestEverByBlock.get(log.blockId);
        if (!prev || log.loggedAt >= prev.loggedAt) {
          latestEverByBlock.set(log.blockId, log);
        }
        if (log.status === 'completed' || log.status === 'partial') {
          everCompletedBlockIds.add(log.blockId);
        }
      }
    }

    const sortedBlocks = [...version.blocks].sort((a, b) => a.sortOrder - b.sortOrder);

    for (const rawBlock of sortedBlocks) {
      const effective = applyEnrollmentOverride(rawBlock, overrideByBlockId.get(rawBlock.id));
      if (!effective) continue;

      const phase = effective.block.phaseId
        ? phaseById.get(effective.block.phaseId)
        : progress.activePhase;

      const evalResult = isBlockScheduledOnDate(
        effective.block,
        phase,
        version.durationDays,
        progress.programDay,
        dateISO,
        everCompletedBlockIds,
      );

      if (!evalResult.scheduled) continue;

      const latestTodayLog = getLatestLogForBlockOnDate(
        enrollmentLogs,
        enrollment.id,
        effective.block.id,
        dateISO,
      );

      // For one-time or always-available briefings/resources/peptide intros, remember completion across days too
      const effectiveLog =
        effective.block.blockType === 'video_briefing' ||
        effective.block.blockType === 'resource_guide' ||
        effective.block.blockType === 'peptide_intro'
          ? latestTodayLog ?? latestEverByBlock.get(effective.block.id)
          : latestTodayLog;

      const isCompleted =
        effectiveLog?.status === 'completed' || effectiveLog?.status === 'partial';
      const isFlagged = effectiveLog?.status === 'flagged';

      const item: MaterializedAgendaItem = {
        key: `${enrollment.id}:${effective.block.id}`,
        enrollmentId: enrollment.id,
        programId: program.id,
        programTitle: program.title,
        programDay: progress.programDay,
        phaseTitle: phase?.title ?? progress.activePhase?.title ?? 'Active Phase',
        block: effective.block,
        isOverridden: effective.isOverridden,
        overrideReason: effective.overrideReason,
        overriddenBy: effective.overriddenBy,
        lockedByPrerequisite: evalResult.lockedByPrerequisite,
        latestLog: effectiveLog,
        isCompleted,
        isFlagged,
        sharedProgramTitles: [program.title],
      };

      if (effective.block.blockType === 'resource_guide' && effective.block.schedule.recurrence === 'phase_always') {
        vaultResources.push(item);
        continue;
      }

      if (
        effective.block.blockType === 'video_briefing' ||
        effective.block.blockType === 'peptide_intro'
      ) {
        if (!isCompleted && !evalResult.lockedByPrerequisite) {
          pinnedBriefings.push(item);
        }
        // Completed briefings & peptide intros tuck neatly out of the pinned banner into the vault
        vaultResources.push(item);
        continue;
      }

      rawActionItems.push(item);
    }
  }

  // Multi-program medication conflict detection & deduplication
  const dedupedItems: MaterializedAgendaItem[] = [];
  const medByConflictKey = new Map<string, MaterializedAgendaItem>();
  const conflictsByKey = new Map<string, ProtocolConflict>();

  for (const item of rawActionItems) {
    if (item.block.blockType !== 'medication_protocol') {
      dedupedItems.push(item);
      continue;
    }

    const payload = item.block.payload;
    const cKey = payload.conflictKey.trim().toLowerCase();
    const existing = medByConflictKey.get(cKey);

    if (!existing) {
      medByConflictKey.set(cKey, item);
      dedupedItems.push(item);
      continue;
    }

    const existingPayload = existing.block.payload as MedicationProtocolPayload;
    if (normalizeDosage(existingPayload.dosage) === normalizeDosage(payload.dosage)) {
      // Same compound & same dosage across two active programs -> deduplicate cleanly
      if (!existing.sharedProgramTitles.includes(item.programTitle)) {
        existing.sharedProgramTitles = [...existing.sharedProgramTitles, item.programTitle];
      }
      if (item.isCompleted && !existing.isCompleted) {
        existing.isCompleted = true;
        existing.latestLog = item.latestLog;
      }
    } else {
      // Conflicting dosages across concurrent programs -> keep both & raise clinical conflict alert
      let conflict = conflictsByKey.get(cKey);
      if (!conflict) {
        conflict = {
          conflictKey: cKey,
          compoundName: existingPayload.compoundName,
          programs: [
            {
              programTitle: existing.programTitle,
              dosage: existingPayload.dosage,
              enrollmentId: existing.enrollmentId,
              blockId: existing.block.id,
            },
          ],
          message: `${existingPayload.compoundName} has differing doses across active programs. Confirm with Sir Larry before dosing.`,
        };
        conflictsByKey.set(cKey, conflict);
        existing.conflict = conflict;
      }
      conflict.programs.push({
        programTitle: item.programTitle,
        dosage: payload.dosage,
        enrollmentId: item.enrollmentId,
        blockId: item.block.id,
      });
      item.conflict = conflict;
      dedupedItems.push(item);
    }
  }

  // Group into ordered time windows
  const windowMap = new Map<TimeWindow, MaterializedAgendaItem[]>();
  const orderedWindowKeys: TimeWindow[] = [
    'morning_fasted',
    'midday',
    'afternoon',
    'evening',
    'anytime',
  ];
  for (const wk of orderedWindowKeys) {
    windowMap.set(wk, []);
  }

  for (const item of dedupedItems) {
    if (item.lockedByPrerequisite) continue;
    const bucket = windowMap.get(item.block.schedule.timeWindow) ?? [];
    bucket.push(item);
    windowMap.set(item.block.schedule.timeWindow, bucket);
  }

  const windows: DailyAgendaWindow[] = orderedWindowKeys
    .map((wk) => ({
      window: wk,
      label: TIME_WINDOW_META[wk].label,
      shortLabel: TIME_WINDOW_META[wk].shortLabel,
      items: (windowMap.get(wk) ?? []).sort((a, b) => a.block.sortOrder - b.block.sortOrder),
    }))
    .filter((w) => w.items.length > 0);

  const pillarSummary: Record<ProgramPillar, PillarCounts> = {
    clinical: { done: 0, total: 0 },
    nutrition: { done: 0, total: 0 },
    lifestyle: { done: 0, total: 0 },
    telemetry: { done: 0, total: 0 },
    education: { done: 0, total: 0 },
  };

  let requiredTotal = 0;
  let requiredCompleted = 0;

  for (const item of dedupedItems) {
    if (item.lockedByPrerequisite) continue;
    pillarSummary[item.block.pillar].total += 1;
    if (item.isCompleted) {
      pillarSummary[item.block.pillar].done += 1;
    }
    if (item.block.isRequired) {
      requiredTotal += 1;
      if (item.isCompleted) {
        requiredCompleted += 1;
      }
    }
  }

  // Include required briefings in education pillar counts
  pillarSummary.education.total += pinnedBriefings.length;

  const adherencePct =
    requiredTotal > 0 ? Math.round((requiredCompleted / requiredTotal) * 100) : 0;

  return {
    dateISO,
    items: dedupedItems,
    pinnedBriefings,
    vaultResources,
    windows,
    conflicts: Array.from(conflictsByKey.values()),
    requiredTotal,
    requiredCompleted,
    adherencePct,
    pillarSummary,
  };
}

export interface DriftFlag {
  id: string;
  severity: 'high' | 'medium';
  kind: 'missed_clinical_streak' | 'low_outcome_metric' | 'symptom_flagged' | 'adherence_drop' | 'protocol_conflict';
  title: string;
  detail: string;
  dateISO: string;
}

export interface ActiveEnrollmentSnapshot {
  enrollmentId: string;
  programId: string;
  programTitle: string;
  versionNumber: number;
  phaseTitle: string;
  programDay: number;
  durationDays: number;
  progressPct: number;
  overrideCount: number;
}

export interface OutcomeTrendPoint {
  dateISO: string;
  value: number;
}

export interface ClientTriageSummary {
  clientId: string;
  asOfDateISO: string;
  windowDays: number;
  activeEnrollments: ActiveEnrollmentSnapshot[];
  overallAdherencePct: number | null;
  pillarAdherence: {
    clinical: number | null;
    nutrition: number | null;
    lifestyle: number | null;
    telemetry: number | null;
  };
  outcomeTrend: {
    metricLabel: string;
    points: OutcomeTrendPoint[];
    latestValue: number | null;
    delta: number | null;
  };
  driftFlags: DriftFlag[];
  overrideCount: number;
  flaggedLogsCount: number;
}

export interface TriageInput {
  clientId: string;
  asOfDateISO: string;
  windowDays?: number;
  programs: ProgramTemplate[];
  versions: ProgramVersion[];
  enrollments: ProgramEnrollment[];
  overrides: EnrollmentBlockOverride[];
  logs: ClientProgramLog[];
}

export function computeClientTriageSummary(input: TriageInput): ClientTriageSummary {
  const {
    clientId,
    asOfDateISO,
    windowDays = 7,
    programs,
    versions,
    enrollments,
    overrides,
    logs,
  } = input;

  const programById = new Map(programs.map((p) => [p.id, p]));
  const versionById = new Map(versions.map((v) => [v.id, v]));

  const clientActiveEnrollments = enrollments.filter(
    (e) => e.clientId === clientId && e.status === 'active',
  );

  const activeEnrollmentIds = new Set(clientActiveEnrollments.map((e) => e.id));
  const clientOverrides = overrides.filter((o) => activeEnrollmentIds.has(o.enrollmentId));

  const activeEnrollments: ActiveEnrollmentSnapshot[] = [];
  for (const enrollment of clientActiveEnrollments) {
    const version = versionById.get(enrollment.programVersionId);
    const program = programById.get(enrollment.programId);
    if (!version || !program) continue;

    const prog = getEnrollmentProgress(enrollment, version, asOfDateISO);
    const overrideCount = clientOverrides.filter((o) => o.enrollmentId === enrollment.id).length;

    activeEnrollments.push({
      enrollmentId: enrollment.id,
      programId: program.id,
      programTitle: program.title,
      versionNumber: version.versionNumber,
      phaseTitle: prog.activePhase?.title ?? 'Phase 1',
      programDay: prog.programDay,
      durationDays: prog.durationDays,
      progressPct: prog.progressPct,
      overrideCount,
    });
  }

  let requiredTotal = 0;
  let requiredDone = 0;
  const pillarTotals: Record<'clinical' | 'nutrition' | 'lifestyle' | 'telemetry', PillarCounts> = {
    clinical: { done: 0, total: 0 },
    nutrition: { done: 0, total: 0 },
    lifestyle: { done: 0, total: 0 },
    telemetry: { done: 0, total: 0 },
  };

  let consecutiveMissedClinicalDays = 0;
  let maxMissedClinicalStreak = 0;
  let lastMissedClinicalDate = asOfDateISO;
  const lowMetricDates: { dateISO: string; label: string; value: number; threshold: number }[] = [];
  const symptomAlerts: { dateISO: string; symptoms: string[]; note?: string }[] = [];
  const outcomePoints: OutcomeTrendPoint[] = [];
  let metricLabel = 'Energy Score';
  let todayConflicts: ProtocolConflict[] = [];
  let flaggedLogsCount = 0;

  const startOffset = -(windowDays - 1);
  for (let offset = startOffset; offset <= 0; offset += 1) {
    const dateISO = addDaysISO(asOfDateISO, offset);
    const agenda = materializeDailyAgenda({
      clientId,
      dateISO,
      programs,
      versions,
      enrollments,
      overrides,
      logs,
    });

    if (offset === 0) {
      todayConflicts = agenda.conflicts;
    }

    // Do not penalize "today" as a missed streak before the day ends, but DO count completed items & alerts
    const isPastDay = offset < 0;

    if (isPastDay || agenda.requiredCompleted > 0) {
      requiredTotal += agenda.requiredTotal;
      requiredDone += agenda.requiredCompleted;

      for (const pillar of ['clinical', 'nutrition', 'lifestyle', 'telemetry'] as const) {
        pillarTotals[pillar].total += agenda.pillarSummary[pillar].total;
        pillarTotals[pillar].done += agenda.pillarSummary[pillar].done;
      }
    }

    if (isPastDay && agenda.pillarSummary.clinical.total > 0) {
      if (agenda.pillarSummary.clinical.done === 0) {
        consecutiveMissedClinicalDays += 1;
        lastMissedClinicalDate = dateISO;
        if (consecutiveMissedClinicalDays > maxMissedClinicalStreak) {
          maxMissedClinicalStreak = consecutiveMissedClinicalDays;
        }
      } else {
        consecutiveMissedClinicalDays = 0;
      }
    }

    // Scan telemetry & flagged logs on this date
    const dayMetricValues: number[] = [];
    for (const item of agenda.items) {
      if (item.latestLog?.status === 'flagged') {
        flaggedLogsCount += 1;
      }

      if (item.block.blockType === 'structured_checkin_log' && item.latestLog) {
        const payload = item.block.payload as StructuredCheckinLogPayload;
        const primaryMetric = payload.metrics[0];
        if (primaryMetric) {
          metricLabel = primaryMetric.label;
        }
        const value =
          item.latestLog.metricValue ??
          (primaryMetric ? item.latestLog.entry.scores?.[primaryMetric.key] : undefined);
        if (typeof value === 'number' && !Number.isNaN(value)) {
          dayMetricValues.push(value);
          const threshold = primaryMetric?.alertBelow ?? 2;
          if (value <= threshold) {
            lowMetricDates.push({
              dateISO,
              label: primaryMetric?.label ?? 'Energy',
              value,
              threshold,
            });
          }
        }
      }

      const symptoms = item.latestLog?.entry.symptoms?.filter(
        (s) => s.toLowerCase() !== 'clear' && s.toLowerCase() !== 'none',
      );
      if ((symptoms && symptoms.length > 0) || item.latestLog?.status === 'flagged') {
        symptomAlerts.push({
          dateISO,
          symptoms: symptoms ?? ['Flagged Check-In'],
          note: item.latestLog?.entry.note,
        });
      }
    }

    if (dayMetricValues.length > 0) {
      const avg =
        Math.round((dayMetricValues.reduce((sum, v) => sum + v, 0) / dayMetricValues.length) * 10) /
        10;
      outcomePoints.push({ dateISO, value: avg });
    }
  }

  const pctOrNull = (counts: PillarCounts): number | null =>
    counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : null;

  const overallAdherencePct =
    requiredTotal > 0 ? Math.round((requiredDone / requiredTotal) * 100) : null;

  const latestValue =
    outcomePoints.length > 0 ? outcomePoints[outcomePoints.length - 1].value : null;
  const firstValue = outcomePoints.length > 1 ? outcomePoints[0].value : null;
  const delta =
    latestValue !== null && firstValue !== null
      ? Math.round((latestValue - firstValue) * 10) / 10
      : null;

  const driftFlags: DriftFlag[] = [];

  for (const conflict of todayConflicts) {
    driftFlags.push({
      id: `conflict-${conflict.conflictKey}`,
      severity: 'high',
      kind: 'protocol_conflict',
      title: `Dosage conflict: ${conflict.compoundName}`,
      detail: conflict.message,
      dateISO: asOfDateISO,
    });
  }

  if (maxMissedClinicalStreak >= 2) {
    driftFlags.push({
      id: `missed-clinical-${clientId}`,
      severity: 'high',
      kind: 'missed_clinical_streak',
      title: `${maxMissedClinicalStreak} consecutive missed clinical days`,
      detail: 'Protocol adherence slipped across multiple days — consider nurse check-in or schedule adjustment.',
      dateISO: lastMissedClinicalDate,
    });
  }

  if (lowMetricDates.length >= 2) {
    const latestLow = lowMetricDates[lowMetricDates.length - 1];
    driftFlags.push({
      id: `low-metric-${clientId}`,
      severity: 'high',
      kind: 'low_outcome_metric',
      title: `Low ${latestLow.label} (${latestLow.value}/5) for ${lowMetricDates.length} days`,
      detail: `Logged at or below ${latestLow.threshold}/5 multiple times this week — review protocol or sleep/travel load.`,
      dateISO: latestLow.dateISO,
    });
  } else if (lowMetricDates.length === 1 && lowMetricDates[0].dateISO === asOfDateISO) {
    const latestLow = lowMetricDates[0];
    driftFlags.push({
      id: `low-metric-today-${clientId}`,
      severity: 'medium',
      kind: 'low_outcome_metric',
      title: `${latestLow.label} dipped to ${latestLow.value}/5 today`,
      detail: 'Monitor tomorrow or dispatch quick provider check-in.',
      dateISO: latestLow.dateISO,
    });
  }

  if (symptomAlerts.length > 0) {
    const latestSymptom = symptomAlerts[symptomAlerts.length - 1];
    driftFlags.push({
      id: `symptom-${clientId}-${latestSymptom.dateISO}`,
      severity: 'medium',
      kind: 'symptom_flagged',
      title: `Reported: ${latestSymptom.symptoms.join(', ')}`,
      detail: latestSymptom.note || 'Client flagged symptom during daily check-in.',
      dateISO: latestSymptom.dateISO,
    });
  }

  if (overallAdherencePct !== null && overallAdherencePct < 60 && requiredTotal >= 3) {
    driftFlags.push({
      id: `adherence-drop-${clientId}`,
      severity: 'medium',
      kind: 'adherence_drop',
      title: `7-day adherence at ${overallAdherencePct}%`,
      detail: 'Overall program execution dropped below 60% — simplify schedule or activate Travel Mode override.',
      dateISO: asOfDateISO,
    });
  }

  driftFlags.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'high' ? -1 : 1));

  return {
    clientId,
    asOfDateISO,
    windowDays,
    activeEnrollments,
    overallAdherencePct,
    pillarAdherence: {
      clinical: pctOrNull(pillarTotals.clinical),
      nutrition: pctOrNull(pillarTotals.nutrition),
      lifestyle: pctOrNull(pillarTotals.lifestyle),
      telemetry: pctOrNull(pillarTotals.telemetry),
    },
    outcomeTrend: {
      metricLabel,
      points: outcomePoints,
      latestValue,
      delta,
    },
    driftFlags,
    overrideCount: clientOverrides.length,
    flaggedLogsCount,
  };
}

export function resolveProgramTabs(version: ProgramVersion): ProgramTab[] {
  if (version.tabs && version.tabs.length > 0) {
    return [...version.tabs].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  const tabs: ProgramTab[] = [
    {
      id: `${version.id}:tab-flow`,
      programVersionId: version.id,
      title: 'Course Flow',
      subtitle: 'Step-by-step modules & clinical unlocks',
      layout: 'flow',
      sortOrder: 1,
    },
  ];

  const hasResources = version.blocks.some(
    (b) => b.blockType === 'video_briefing' || b.blockType === 'resource_guide',
  );
  if (hasResources) {
    tabs.push({
      id: `${version.id}:tab-resources`,
      programVersionId: version.id,
      title: 'Resources',
      subtitle: 'Briefings, playbooks & guides',
      layout: 'collection',
      sortOrder: tabs.length + 1,
    });
  }

  const hasMeals = version.blocks.some((b) => b.blockType === 'meal_prep_nutrition');
  if (hasMeals) {
    tabs.push({
      id: `${version.id}:tab-nutrition`,
      programVersionId: version.id,
      title: 'Nutrition',
      subtitle: 'Meal blueprints & travel swaps',
      layout: 'collection',
      sortOrder: tabs.length + 1,
    });
  }

  tabs.push({
    id: `${version.id}:tab-logs`,
    programVersionId: version.id,
    title: 'Logs',
    subtitle: 'Adherence & outcome trends',
    layout: 'logs',
    sortOrder: tabs.length + 1,
  });

  return tabs;
}

export function getBlocksForTab(
  version: ProgramVersion,
  effectiveBlocks: EffectiveBlockResult[],
  tab: ProgramTab,
): EffectiveBlockResult[] {
  const sorted = [...effectiveBlocks].sort((a, b) => a.block.sortOrder - b.block.sortOrder);
  if (tab.layout === 'logs') return [];

  const resolvedTabs = resolveProgramTabs(version);
  const validTabIds = new Set(resolvedTabs.map((t) => t.id));
  const firstFlowTab = resolvedTabs.find((t) => t.layout === 'flow') ?? resolvedTabs[0];

  const hasExplicitTabIds = sorted.some(
    (eb) => Boolean(eb.block.tabId) && validTabIds.has(eb.block.tabId!),
  );

  if (hasExplicitTabIds) {
    return sorted.filter((eb) => {
      if (eb.block.tabId && validTabIds.has(eb.block.tabId)) {
        return eb.block.tabId === tab.id;
      }
      return tab.id === firstFlowTab?.id;
    });
  }

  // Fallback mapping for legacy versions that predate custom tabIds
  if (tab.id.endsWith(':tab-resources')) {
    return sorted.filter(
      (eb) =>
        eb.block.blockType === 'video_briefing' || eb.block.blockType === 'resource_guide',
    );
  }
  if (tab.id.endsWith(':tab-nutrition')) {
    return sorted.filter((eb) => eb.block.blockType === 'meal_prep_nutrition');
  }
  if (tab.layout === 'flow') {
    return sorted;
  }
  return [];
}

export function resolveTabSections(version: ProgramVersion, tab: ProgramTab): ProgramSection[] {
  if (tab.layout === 'logs') return [];
  const explicit = (version.sections ?? [])
    .filter((s) => s.tabId === tab.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (explicit.length > 0) return explicit;

  return [
    {
      id: `${tab.id}:sec-default`,
      programVersionId: version.id,
      tabId: tab.id,
      title: tab.layout === 'flow' ? 'Core Steps' : 'Items',
      sortOrder: 1,
    },
  ];
}

export function getBlocksForSection(
  version: ProgramVersion,
  effectiveBlocks: EffectiveBlockResult[],
  tab: ProgramTab,
  section: ProgramSection,
): EffectiveBlockResult[] {
  const tabBlocks = getBlocksForTab(version, effectiveBlocks, tab);
  const sections = resolveTabSections(version, tab);
  const validSectionIds = new Set(sections.map((s) => s.id));
  const firstSectionId = sections[0]?.id;

  return tabBlocks.filter((eb) => {
    const sid = eb.block.sectionId;
    if (sid && validSectionIds.has(sid)) {
      return sid === section.id;
    }
    return section.id === firstSectionId;
  });
}

export type FlowStepStatus = 'completed' | 'current' | 'locked' | 'available';

export interface CourseFlowStep {
  stepNumber: number;
  effective: EffectiveBlockResult;
  status: FlowStepStatus;
  prerequisiteBlock?: ProgramBlock;
}

export interface CourseFlowSummary {
  steps: CourseFlowStep[];
  completedCount: number;
  totalCount: number;
  progressPct: number;
  nextStep?: CourseFlowStep;
}

export function computeCourseFlowSummary(
  tabBlocks: EffectiveBlockResult[],
  allBlocks: ProgramBlock[],
  completedBlockIds: Set<string>,
): CourseFlowSummary {
  const blockById = new Map(allBlocks.map((b) => [b.id, b]));
  let foundCurrent = false;
  let completedCount = 0;

  const steps: CourseFlowStep[] = tabBlocks.map((effective, index) => {
    const { block } = effective;
    const isCompleted = completedBlockIds.has(block.id);
    const prereqId = block.schedule.prerequisiteBlockId;
    const prerequisiteBlock = prereqId ? blockById.get(prereqId) : undefined;
    const isLocked = Boolean(prereqId && !completedBlockIds.has(prereqId));

    let status: FlowStepStatus;
    if (isCompleted) {
      status = 'completed';
      completedCount += 1;
    } else if (isLocked) {
      status = 'locked';
    } else if (!foundCurrent) {
      status = 'current';
      foundCurrent = true;
    } else {
      status = 'available';
    }

    return {
      stepNumber: index + 1,
      effective,
      status,
      prerequisiteBlock,
    };
  });

  const totalCount = steps.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const nextStep = steps.find((s) => s.status === 'current') ?? steps.find((s) => s.status === 'available');

  return {
    steps,
    completedCount,
    totalCount,
    progressPct,
    nextStep,
  };
}

export function describeScheduleRule(block: ProgramBlock): string {
  const { schedule } = block;
  const win = TIME_WINDOW_META[schedule.timeWindow].shortLabel;
  switch (schedule.recurrence) {
    case 'once_on_day':
      return `Day ${schedule.startDay ?? 1} · ${win}`;
    case 'daily':
      return `Daily · ${win}`;
    case 'phase_always':
      return `Always in Phase · Vault`;
    case 'weekly_days': {
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const days = (schedule.weekdays ?? []).map((d) => names[d] ?? '').filter(Boolean).join('/');
      return `${days || 'Weekly'} · ${win}`;
    }
    case 'cycle_on_off':
      return `${schedule.cycleOnDays ?? 5}d on / ${schedule.cycleOffDays ?? 2}d off · ${win}`;
  }
}

export function extractMedicationBlueprintsFromVersion(
  version: ProgramVersion,
): ProgramPeptideBlueprint[] {
  return version.blocks
    .filter(
      (b): b is Extract<ProgramBlock, { blockType: 'medication_protocol' }> =>
        b.blockType === 'medication_protocol',
    )
    .map((b) => ({
      name: b.payload.compoundName,
      category: b.payload.category,
      dosage: b.payload.dosage,
      frequency: describeScheduleRule(b),
      timing: TIME_WINDOW_META[b.schedule.timeWindow].label,
      route: b.payload.route,
      administeredBy: b.payload.administeredBy,
      instructions: b.payload.instructions,
    }));
}

export function getClientClinicalBriefForNurse(params: {
  clientId: string;
  dateISO: string;
  programs: ProgramTemplate[];
  versions: ProgramVersion[];
  enrollments: ProgramEnrollment[];
  overrides: EnrollmentBlockOverride[];
  logs: ClientProgramLog[];
}) {
  const triage = computeClientTriageSummary({
    ...params,
    asOfDateISO: params.dateISO,
    windowDays: 7,
  });

  const agenda = materializeDailyAgenda(params);
  const clinicalProtocols = agenda.items
    .filter((i) => i.block.blockType === 'medication_protocol')
    .map((i) => {
      const payload = i.block.payload as MedicationProtocolPayload;
      return {
        blockId: i.block.id,
        enrollmentId: i.enrollmentId,
        compoundName: payload.compoundName,
        dosage: payload.dosage,
        route: payload.route,
        administeredBy: payload.administeredBy,
        isOverridden: i.isOverridden,
        overrideReason: i.overrideReason,
        isCompleted: i.isCompleted,
        authority: i.block.authority as BlockAuthority,
      };
    });

  return {
    primaryEnrollment: triage.activeEnrollments[0],
    clinicalAdherencePct: triage.pillarAdherence.clinical,
    latestEnergy: triage.outcomeTrend.latestValue,
    driftFlags: triage.driftFlags,
    clinicalProtocols,
  };
}
