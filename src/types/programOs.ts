export type ProgramBlockType =
  | 'medication_protocol'
  | 'peptide_intro'
  | 'video_briefing'
  | 'resource_guide'
  | 'meal_prep_nutrition'
  | 'daily_lifestyle_task'
  | 'structured_checkin_log'
  | 'nurse_or_lab_milestone';

export type ProgramTabLayout = 'flow' | 'collection' | 'logs';

export interface ProgramTab {
  id: string;
  programVersionId: string;
  title: string;
  subtitle?: string;
  layout: ProgramTabLayout;
  sortOrder: number;
}

export interface ProgramSection {
  id: string;
  programVersionId: string;
  tabId: string;
  title: string;
  subtitle?: string;
  sortOrder: number;
}

export type ProgramPillar = 'clinical' | 'nutrition' | 'lifestyle' | 'education' | 'telemetry';

export type BlockAuthority = 'clinician_locked' | 'client_flexible';

export type TimeWindow = 'morning_fasted' | 'midday' | 'afternoon' | 'evening' | 'anytime';

export type RecurrenceKind =
  | 'once_on_day'
  | 'daily'
  | 'weekly_days'
  | 'cycle_on_off'
  | 'phase_always';

export type ProgramPublishStatus = 'draft' | 'published' | 'archived';

export type EnrollmentStatus = 'active' | 'paused' | 'completed' | 'archived';

export type OverrideAction = 'modify' | 'disable' | 'replace_schedule';

export type LogStatus = 'completed' | 'partial' | 'skipped' | 'flagged';

export type LogActor = 'client' | 'nurse' | 'provider';

export interface BlockScheduleRule {
  recurrence: RecurrenceKind;
  /** 1-indexed program day; defaults to phase.startDay or 1 */
  startDay?: number;
  /** 1-indexed inclusive program day; defaults to phase.endDay or version.durationDays */
  endDay?: number;
  /** Calendar weekdays: 0 = Sun, 1 = Mon ... 6 = Sat (used when recurrence === 'weekly_days') */
  weekdays?: number[];
  /** Number of active days in cycle (e.g. 5 for 5-on/2-off) */
  cycleOnDays?: number;
  /** Number of rest days in cycle (e.g. 2 for 5-on/2-off) */
  cycleOffDays?: number;
  timeWindow: TimeWindow;
  /** Optional block ID that must be completed before this block unlocks */
  prerequisiteBlockId?: string;
}

export interface MedicationProtocolPayload {
  compoundName: string;
  /** Normalized compound identifier for cross-program deduplication & conflict checks (e.g. 'nad_plus', 'bpc_157') */
  conflictKey: string;
  category: string;
  dosage: string;
  route: 'SubQ Injection' | 'IM Injection' | 'Oral / Sublingual';
  administeredBy: 'self' | 'nurse';
  instructions: string;
  storageNote?: string;
  vialSpec?: string;
}

export type PeptideIntroActivationMode = 'self_unlock' | 'provider_consult';

export interface PeptideIntroPayload {
  compoundName: string;
  conflictKey: string;
  category: string;
  stageLabel: string;
  whyNow: string;
  benefits: string[];
  dosageOverview: string;
  route: 'SubQ Injection' | 'IM Injection' | 'Oral / Sublingual';
  administeredBy: 'self' | 'nurse';
  safetyNote: string;
  activationMode: PeptideIntroActivationMode;
  /** Optional medication_protocol block ID unlocked/activated from this intro */
  linkedProtocolBlockId?: string;
}

export interface VideoBriefingPayload {
  videoUrl: string;
  durationSec: number;
  speaker: string;
  contextLabel: string;
  keyTakeaways: string[];
  transcriptSummary: string;
}

export interface ResourceGuideSection {
  heading: string;
  bullets: string[];
}

export interface ResourceGuidePayload {
  format: 'playbook' | 'checklist' | 'pdf_link' | 'travel_card';
  readTimeMin: number;
  url?: string;
  sections: ResourceGuideSection[];
}

export interface MealPrepMacros {
  proteinG: number;
  carbsG?: number;
  fatsG?: number;
  calories?: number;
}

export interface MealPrepNutritionPayload {
  mode: 'weekly_prep' | 'daily_meal';
  mealSlot?: 'breakfast' | 'lunch' | 'dinner' | 'hydration';
  targetMacros: MealPrepMacros;
  prepSummary: string;
  prepSteps: string[];
  shoppingList?: string[];
  travelSwap: string;
  logOptions: string[];
}

export interface DailyLifestyleTaskPayload {
  habitCategory: 'circadian' | 'movement' | 'recovery' | 'focus' | 'hydration';
  durationMin: number;
  cue: string;
  whyItMatters: string;
}

export interface CheckinMetricSpec {
  key: string;
  label: string;
  kind: 'scale_1_5' | 'number' | 'boolean';
  unit?: string;
  /** Emits a clinical drift flag when logged value is <= alertBelow */
  alertBelow?: number;
}

export interface StructuredCheckinLogPayload {
  prompt: string;
  metrics: CheckinMetricSpec[];
  symptomTags: string[];
  allowNote: boolean;
}

export interface NurseOrLabMilestonePayload {
  milestoneType: 'home_nurse_visit' | 'telehealth_consult' | 'lab_panel';
  recommendedAction: string;
  prepInstructions: string;
  defaultCompound?: string;
  defaultDosage?: string;
}

export interface ProgramBlockBase {
  id: string;
  programVersionId: string;
  phaseId?: string;
  /** Custom program tab ID where this block appears inside the program workspace */
  tabId?: string;
  /** Optional section ID grouping this block inside its tab */
  sectionId?: string;
  pillar: ProgramPillar;
  authority: BlockAuthority;
  title: string;
  subtitle: string;
  sortOrder: number;
  schedule: BlockScheduleRule;
  isRequired: boolean;
}

export type ProgramBlock =
  | (ProgramBlockBase & { blockType: 'medication_protocol'; payload: MedicationProtocolPayload })
  | (ProgramBlockBase & { blockType: 'peptide_intro'; payload: PeptideIntroPayload })
  | (ProgramBlockBase & { blockType: 'video_briefing'; payload: VideoBriefingPayload })
  | (ProgramBlockBase & { blockType: 'resource_guide'; payload: ResourceGuidePayload })
  | (ProgramBlockBase & { blockType: 'meal_prep_nutrition'; payload: MealPrepNutritionPayload })
  | (ProgramBlockBase & { blockType: 'daily_lifestyle_task'; payload: DailyLifestyleTaskPayload })
  | (ProgramBlockBase & { blockType: 'structured_checkin_log'; payload: StructuredCheckinLogPayload })
  | (ProgramBlockBase & { blockType: 'nurse_or_lab_milestone'; payload: NurseOrLabMilestonePayload });

export interface ProgramPhase {
  id: string;
  programVersionId: string;
  phaseIndex: number;
  title: string;
  goal: string;
  startDay: number;
  endDay: number;
}

export interface ProgramVersion {
  id: string;
  programId: string;
  versionNumber: number;
  status: ProgramPublishStatus;
  durationDays: number;
  changelog: string;
  publishedAt?: string;
  tabs?: ProgramTab[];
  sections?: ProgramSection[];
  phases: ProgramPhase[];
  blocks: ProgramBlock[];
}

export interface ProgramEnrollment {
  id: string;
  clientId: string;
  programId: string;
  programVersionId: string;
  status: EnrollmentStatus;
  /** Calendar start date (YYYY-MM-DD) representing Day 1 */
  startDate: string;
  timezone: string;
  pausedAt?: string;
  pausedDaysTotal: number;
  assignedBy: 'provider' | 'self';
  clinicianNotes: string;
}

export interface EnrollmentBlockOverride {
  id: string;
  enrollmentId: string;
  blockId: string;
  action: OverrideAction;
  overrideTitle?: string;
  overrideSchedule?: Partial<BlockScheduleRule>;
  overridePayload?: Record<string, unknown>;
  reason: string;
  createdBy: LogActor;
}

export interface ProgramLogEntry {
  takenAt?: string;
  siteNote?: string;
  administeredBy?: 'self' | 'nurse';
  selectedOption?: string;
  watchedPct?: number;
  readCompleted?: boolean;
  scores?: Record<string, number>;
  symptoms?: string[];
  note?: string;
  appointmentId?: string;
}

export interface ClientProgramLog {
  id: string;
  clientId: string;
  enrollmentId: string;
  blockId: string;
  blockType: ProgramBlockType;
  pillar: ProgramPillar;
  /** Calendar date YYYY-MM-DD */
  logDate: string;
  programDay: number;
  status: LogStatus;
  /** Primary numeric outcome metric for fast aggregation (e.g. Energy 1-5) */
  metricValue?: number;
  entry: ProgramLogEntry;
  loggedBy: LogActor;
  loggedAt: string;
}

export interface BlockTypeMetadata {
  label: string;
  shortLabel: string;
  defaultPillar: ProgramPillar;
  defaultAuthority: BlockAuthority;
  description: string;
}

export const BLOCK_TYPE_META: Record<ProgramBlockType, BlockTypeMetadata> = {
  medication_protocol: {
    label: 'Medication / Peptide Protocol',
    shortLabel: 'Protocol',
    defaultPillar: 'clinical',
    defaultAuthority: 'clinician_locked',
    description: 'Clinician-prescribed dosing schedule with route, instructions, and conflict key.',
  },
  peptide_intro: {
    label: 'Peptide Introduction',
    shortLabel: 'Peptide Intro',
    defaultPillar: 'education',
    defaultAuthority: 'clinician_locked',
    description: 'Course-flow module introducing a peptide with benefits, dosing overview, safety notes, and protocol unlock.',
  },
  video_briefing: {
    label: 'Video Briefing',
    shortLabel: 'Video',
    defaultPillar: 'education',
    defaultAuthority: 'clinician_locked',
    description: 'Just-in-time intro or phase coaching video with takeaways and transcript.',
  },
  resource_guide: {
    label: 'Resource / Playbook',
    shortLabel: 'Resource',
    defaultPillar: 'education',
    defaultAuthority: 'clinician_locked',
    description: 'Structured guide, cold-chain protocol, travel card, or downloadable PDF.',
  },
  meal_prep_nutrition: {
    label: 'Meal Prep & Nutrition',
    shortLabel: 'Nutrition',
    defaultPillar: 'nutrition',
    defaultAuthority: 'client_flexible',
    description: 'Weekly prep blueprint or daily meal protocol with macros, travel swap, and 1-tap log.',
  },
  daily_lifestyle_task: {
    label: 'Daily Lifestyle Habit',
    shortLabel: 'Lifestyle',
    defaultPillar: 'lifestyle',
    defaultAuthority: 'client_flexible',
    description: 'Circadian, hydration, movement, focus, or sleep action anchored to a time window.',
  },
  structured_checkin_log: {
    label: 'Outcome & Energy Check-In',
    shortLabel: 'Check-In',
    defaultPillar: 'telemetry',
    defaultAuthority: 'clinician_locked',
    description: 'Structured 1–5 ratings (energy, focus, sleep) + symptom flags feeding provider triage.',
  },
  nurse_or_lab_milestone: {
    label: 'Nurse / Lab Milestone',
    shortLabel: 'Milestone',
    defaultPillar: 'clinical',
    defaultAuthority: 'clinician_locked',
    description: 'Scheduled home nurse injection, telehealth consult, or biomarker lab checkpoint.',
  },
};

export const TIME_WINDOW_META: Record<TimeWindow, { label: string; shortLabel: string; order: number }> = {
  morning_fasted: { label: 'Morning · Fasted', shortLabel: 'Morning', order: 0 },
  midday: { label: 'Midday · Fuel', shortLabel: 'Midday', order: 1 },
  afternoon: { label: 'Afternoon · Telemetry', shortLabel: 'Afternoon', order: 2 },
  evening: { label: 'Evening · Recovery', shortLabel: 'Evening', order: 3 },
  anytime: { label: 'Anytime Today', shortLabel: 'Anytime', order: 4 },
};

export const PILLAR_META: Record<ProgramPillar, { label: string; shortLabel: string }> = {
  clinical: { label: 'Clinical & Meds', shortLabel: 'Clinical' },
  nutrition: { label: 'Meals & Prep', shortLabel: 'Meals' },
  lifestyle: { label: 'Lifestyle', shortLabel: 'Lifestyle' },
  telemetry: { label: 'Energy & Logs', shortLabel: 'Logs' },
  education: { label: 'Videos & Guides', shortLabel: 'Briefings' },
};

export function normalizeConflictKey(compoundName: string): string {
  return compoundName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function validateProgramBlock(block: ProgramBlock): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];

  if (!block.id.trim()) errors.push('Block id is required.');
  if (!block.title.trim()) errors.push('Block title is required.');

  const { schedule } = block;
  if (schedule.startDay !== undefined && schedule.startDay < 1) {
    errors.push('schedule.startDay must be >= 1.');
  }
  if (
    schedule.startDay !== undefined &&
    schedule.endDay !== undefined &&
    schedule.endDay < schedule.startDay
  ) {
    errors.push('schedule.endDay must be >= schedule.startDay.');
  }
  if (schedule.recurrence === 'weekly_days' && (!schedule.weekdays || schedule.weekdays.length === 0)) {
    errors.push('weekly_days recurrence requires at least one weekday (0-6).');
  }
  if (schedule.recurrence === 'cycle_on_off') {
    if (!schedule.cycleOnDays || schedule.cycleOnDays < 1) {
      errors.push('cycle_on_off requires cycleOnDays >= 1.');
    }
    if (!schedule.cycleOffDays || schedule.cycleOffDays < 1) {
      errors.push('cycle_on_off requires cycleOffDays >= 1.');
    }
  }

  switch (block.blockType) {
    case 'medication_protocol':
      if (!block.payload.compoundName.trim()) errors.push('compoundName is required.');
      if (!block.payload.dosage.trim()) errors.push('dosage is required.');
      if (!block.payload.conflictKey.trim()) errors.push('conflictKey is required.');
      break;
    case 'peptide_intro':
      if (!block.payload.compoundName.trim()) errors.push('compoundName is required.');
      if (!block.payload.conflictKey.trim()) errors.push('conflictKey is required.');
      if (!block.payload.whyNow.trim()) errors.push('whyNow is required.');
      if (!block.payload.dosageOverview.trim()) errors.push('dosageOverview is required.');
      break;
    case 'video_briefing':
      if (!block.payload.speaker.trim()) errors.push('speaker is required.');
      if (block.payload.durationSec <= 0) errors.push('durationSec must be > 0.');
      break;
    case 'resource_guide':
      if (block.payload.sections.length === 0 && !block.payload.url) {
        errors.push('resource_guide needs at least one section or a url.');
      }
      break;
    case 'meal_prep_nutrition':
      if (!block.payload.prepSummary.trim()) errors.push('prepSummary is required.');
      if (block.payload.logOptions.length === 0) errors.push('logOptions cannot be empty.');
      break;
    case 'daily_lifestyle_task':
      if (!block.payload.cue.trim()) errors.push('cue is required.');
      break;
    case 'structured_checkin_log':
      if (block.payload.metrics.length === 0) errors.push('structured_checkin_log needs >= 1 metric.');
      break;
    case 'nurse_or_lab_milestone':
      if (!block.payload.recommendedAction.trim()) errors.push('recommendedAction is required.');
      break;
  }

  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}
