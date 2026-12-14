import {
  describeScheduleRule,
  getBlocksForSection,
  getBlocksForTab,
  resolveProgramTabs,
  resolveTabSections,
} from '@/engine/programEngine';
import {
  BLOCK_TYPE_META,
  normalizeConflictKey,
  TIME_WINDOW_META,
  validateProgramBlock,
  type BlockAuthority,
  type CheckinMetricSpec,
  type DailyLifestyleTaskPayload,
  type MealPrepNutritionPayload,
  type MedicationProtocolPayload,
  type NurseOrLabMilestonePayload,
  type PeptideIntroActivationMode,
  type PeptideIntroPayload,
  type ProgramBlock,
  type ProgramBlockType,
  type ProgramPhase,
  type ProgramSection,
  type ProgramTab,
  type ProgramTabLayout,
  type ProgramVersion,
  type RecurrenceKind,
  type ResourceGuidePayload,
  type StructuredCheckinLogPayload,
  type TimeWindow,
  type VideoBriefingPayload,
} from '@/types/programOs';

export interface AuthoringContext {
  programVersionId: string;
  durationDays: number;
  activeTab?: ProgramTab;
  activeSectionId?: string;
  defaultPhase?: ProgramPhase;
  fallbackTabId?: string;
}

export interface BlockEditorDraft {
  id?: string;
  blockType: ProgramBlockType;
  title: string;
  /** Optional custom subtitle; when blank, a concise client-facing subtitle is auto-generated. */
  subtitle: string;
  tabId: string;
  sectionId: string;
  phaseId: string;
  authority: BlockAuthority;
  isRequired: boolean;

  // Schedule
  recurrence: RecurrenceKind;
  timeWindow: TimeWindow;
  startDay: number;
  endDay: number;
  weekdays: number[];
  cycleOnDays: number;
  cycleOffDays: number;
  prerequisiteBlockId: string;

  // Medication & Peptide shared
  compoundName: string;
  dosage: string;
  route: 'SubQ Injection' | 'IM Injection' | 'Oral / Sublingual';
  administeredBy: 'self' | 'nurse';
  instructions: string;
  storageNote: string;
  vialSpec: string;

  // Peptide Intro specific
  stageLabel: string;
  whyNow: string;
  benefitsText: string;
  safetyNote: string;
  activationMode: PeptideIntroActivationMode;
  linkedProtocolBlockId: string;

  // Video Briefing
  speaker: string;
  videoUrl: string;
  durationSec: number;
  contextLabel: string;
  transcriptSummary: string;
  takeawaysText: string;

  // Resource Guide
  resourceFormat: ResourceGuidePayload['format'];
  readTimeMin: number;
  resourceUrl: string;
  resourceSectionHeading: string;
  resourceBulletsText: string;

  // Meal Prep & Nutrition
  mealMode: MealPrepNutritionPayload['mode'];
  mealSlot: NonNullable<MealPrepNutritionPayload['mealSlot']>;
  proteinG: number;
  prepSummary: string;
  prepStepsText: string;
  travelSwap: string;
  logOptions: string[];

  // Daily Lifestyle Task
  habitCategory: DailyLifestyleTaskPayload['habitCategory'];
  habitDurationMin: number;
  cue: string;
  whyItMatters: string;

  // Structured Check-In
  checkinPrompt: string;
  metricLabel: string;
  alertBelow: number;
  extraMetrics: CheckinMetricSpec[];
  symptomTagsText: string;
  allowNote: boolean;

  // Nurse / Lab Milestone
  milestoneType: NurseOrLabMilestonePayload['milestoneType'];
  recommendedAction: string;
  prepInstructions: string;
  defaultCompound: string;
  defaultDosage: string;
}

export interface VersionIntegrityReport {
  ok: boolean;
  blockErrors: { blockId: string; title: string; errors: string[] }[];
  orphanedTabBlockIds: string[];
  orphanedSectionBlockIds: string[];
  orphanedPhaseBlockIds: string[];
  orphanedPrerequisiteBlockIds: string[];
  orphanedLinkedProtocolBlockIds: string[];
}

export function makeAuthoringId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function defaultRecurrenceForBlock(
  blockType: ProgramBlockType,
  tabLayout?: ProgramTabLayout,
): RecurrenceKind {
  if (tabLayout === 'collection') {
    return blockType === 'meal_prep_nutrition' ? 'weekly_days' : 'phase_always';
  }
  switch (blockType) {
    case 'resource_guide':
    case 'peptide_intro':
      return 'phase_always';
    case 'video_briefing':
    case 'nurse_or_lab_milestone':
      return 'once_on_day';
    case 'meal_prep_nutrition':
      return 'daily';
    case 'medication_protocol':
    case 'daily_lifestyle_task':
    case 'structured_checkin_log':
      return 'daily';
  }
}

export function defaultTimeWindowForBlock(blockType: ProgramBlockType): TimeWindow {
  switch (blockType) {
    case 'structured_checkin_log':
      return 'afternoon';
    case 'meal_prep_nutrition':
      return 'midday';
    case 'peptide_intro':
    case 'resource_guide':
    case 'video_briefing':
    case 'nurse_or_lab_milestone':
      return 'anytime';
    case 'medication_protocol':
    case 'daily_lifestyle_task':
      return 'morning_fasted';
  }
}

export function createDefaultBlockDraft(
  blockType: ProgramBlockType,
  ctx: AuthoringContext,
): BlockEditorDraft {
  const meta = BLOCK_TYPE_META[blockType];
  const targetTabId =
    ctx.activeTab && ctx.activeTab.layout !== 'logs'
      ? ctx.activeTab.id
      : (ctx.fallbackTabId ?? '');
  const phaseId = ctx.defaultPhase?.id ?? '';
  const startDay = ctx.defaultPhase?.startDay ?? 1;
  const endDay = ctx.defaultPhase?.endDay ?? Math.max(1, ctx.durationDays);

  return {
    blockType,
    title: '',
    subtitle: '',
    tabId: targetTabId,
    sectionId: ctx.activeSectionId ?? '',
    phaseId,
    authority: meta.defaultAuthority,
    isRequired: blockType !== 'resource_guide',

    recurrence: defaultRecurrenceForBlock(blockType, ctx.activeTab?.layout),
    timeWindow: defaultTimeWindowForBlock(blockType),
    startDay,
    endDay,
    weekdays: [0],
    cycleOnDays: 5,
    cycleOffDays: 2,
    prerequisiteBlockId: '',

    compoundName: '',
    dosage: blockType === 'peptide_intro' ? '250 mcg SubQ · 5 days on / 2 off' : '250 mcg',
    route: 'SubQ Injection',
    administeredBy: 'self',
    instructions: 'Follow clinical guidance from your care team.',
    storageNote: '',
    vialSpec: '',

    stageLabel: ctx.defaultPhase ? `${ctx.defaultPhase.title} · Peptide Intro` : 'Peptide Introduction',
    whyNow: '',
    benefitsText:
      'Supports targeted cellular recovery and sustained energy\nPairs cleanly with your daily program cadence',
    safetyNote: 'Store refrigerated at 2–8 °C. Rotate injection sites daily.',
    activationMode: 'self_unlock',
    linkedProtocolBlockId: '',

    speaker: 'Sir Larry, NP',
    videoUrl: 'https://novalife.concierge/briefings/intro',
    durationSec: 120,
    contextLabel: 'Clinical Briefing',
    transcriptSummary: '',
    takeawaysText: '',

    resourceFormat: 'playbook',
    readTimeMin: 3,
    resourceUrl: '',
    resourceSectionHeading: 'Key Guidance',
    resourceBulletsText: '',

    mealMode: 'daily_meal',
    mealSlot: 'lunch',
    proteinG: 45,
    prepSummary: '',
    prepStepsText: '',
    travelSwap: 'Double grilled protein + greens; skip heavy starches.',
    logOptions: ['Followed plan', 'Travel swap', 'Skipped'],

    habitCategory: 'circadian',
    habitDurationMin: 15,
    cue: 'Within 20 min of waking',
    whyItMatters: '',

    checkinPrompt: 'Rate your energy and clarity today',
    metricLabel: 'Afternoon Energy',
    alertBelow: 2,
    extraMetrics: [],
    symptomTagsText: 'Clear, Fatigue, Mild Headache',
    allowNote: true,

    milestoneType: 'home_nurse_visit',
    recommendedAction: '',
    prepInstructions: 'Hydrate well and keep protocol supplies ready.',
    defaultCompound: '',
    defaultDosage: '',
  };
}

export function draftFromBlock(block: ProgramBlock, ctx: AuthoringContext): BlockEditorDraft {
  const base = createDefaultBlockDraft(block.blockType, ctx);
  const draft: BlockEditorDraft = {
    ...base,
    id: block.id,
    blockType: block.blockType,
    title: block.title,
    subtitle: block.subtitle,
    tabId: block.tabId ?? base.tabId,
    sectionId: block.sectionId ?? base.sectionId,
    phaseId: block.phaseId ?? base.phaseId,
    authority: block.authority,
    isRequired: block.isRequired,
    recurrence: block.schedule.recurrence,
    timeWindow: block.schedule.timeWindow,
    startDay: block.schedule.startDay ?? 1,
    endDay: block.schedule.endDay ?? ctx.durationDays,
    weekdays: block.schedule.weekdays?.length ? [...block.schedule.weekdays] : [0],
    cycleOnDays: block.schedule.cycleOnDays ?? 5,
    cycleOffDays: block.schedule.cycleOffDays ?? 2,
    prerequisiteBlockId: block.schedule.prerequisiteBlockId ?? '',
  };

  switch (block.blockType) {
    case 'medication_protocol':
      draft.compoundName = block.payload.compoundName;
      draft.dosage = block.payload.dosage;
      draft.route = block.payload.route;
      draft.administeredBy = block.payload.administeredBy;
      draft.instructions = block.payload.instructions;
      draft.storageNote = block.payload.storageNote ?? '';
      draft.vialSpec = block.payload.vialSpec ?? '';
      break;
    case 'peptide_intro':
      draft.compoundName = block.payload.compoundName;
      draft.stageLabel = block.payload.stageLabel;
      draft.whyNow = block.payload.whyNow;
      draft.benefitsText = block.payload.benefits.join('\n');
      draft.dosage = block.payload.dosageOverview;
      draft.route = block.payload.route;
      draft.administeredBy = block.payload.administeredBy;
      draft.safetyNote = block.payload.safetyNote;
      draft.activationMode = block.payload.activationMode;
      draft.linkedProtocolBlockId = block.payload.linkedProtocolBlockId ?? '';
      break;
    case 'video_briefing':
      draft.speaker = block.payload.speaker;
      draft.videoUrl = block.payload.videoUrl;
      draft.durationSec = block.payload.durationSec;
      draft.contextLabel = block.payload.contextLabel;
      draft.transcriptSummary = block.payload.transcriptSummary;
      draft.takeawaysText = block.payload.keyTakeaways.join('\n');
      break;
    case 'resource_guide':
      draft.resourceFormat = block.payload.format;
      draft.readTimeMin = block.payload.readTimeMin;
      draft.resourceUrl = block.payload.url ?? '';
      draft.resourceSectionHeading = block.payload.sections[0]?.heading ?? 'Key Guidance';
      draft.resourceBulletsText = block.payload.sections[0]?.bullets.join('\n') ?? '';
      break;
    case 'meal_prep_nutrition':
      draft.mealMode = block.payload.mode;
      draft.mealSlot = block.payload.mealSlot ?? 'lunch';
      draft.proteinG = block.payload.targetMacros.proteinG;
      draft.prepSummary = block.payload.prepSummary;
      draft.prepStepsText = block.payload.prepSteps.join('\n');
      draft.travelSwap = block.payload.travelSwap;
      draft.logOptions =
        block.payload.logOptions.length > 0 ? [...block.payload.logOptions] : base.logOptions;
      break;
    case 'daily_lifestyle_task':
      draft.habitCategory = block.payload.habitCategory;
      draft.habitDurationMin = block.payload.durationMin;
      draft.cue = block.payload.cue;
      draft.whyItMatters = block.payload.whyItMatters;
      break;
    case 'structured_checkin_log':
      draft.checkinPrompt = block.payload.prompt;
      draft.metricLabel = block.payload.metrics[0]?.label ?? 'Energy';
      draft.alertBelow = block.payload.metrics[0]?.alertBelow ?? 2;
      draft.extraMetrics = block.payload.metrics.slice(1);
      draft.symptomTagsText = block.payload.symptomTags.join(', ');
      draft.allowNote = block.payload.allowNote;
      break;
    case 'nurse_or_lab_milestone':
      draft.milestoneType = block.payload.milestoneType;
      draft.recommendedAction = block.payload.recommendedAction;
      draft.prepInstructions = block.payload.prepInstructions;
      draft.defaultCompound = block.payload.defaultCompound ?? '';
      draft.defaultDosage = block.payload.defaultDosage ?? '';
      break;
  }

  return draft;
}

export function resolveBlockTitle(draft: BlockEditorDraft): string {
  const trimmed = draft.title.trim();
  if (trimmed) return trimmed;
  if (
    (draft.blockType === 'medication_protocol' || draft.blockType === 'peptide_intro') &&
    draft.compoundName.trim()
  ) {
    return draft.blockType === 'peptide_intro'
      ? `Meet ${draft.compoundName.trim()}`
      : draft.compoundName.trim();
  }
  return '';
}

export function generateAutoSubtitle(draft: BlockEditorDraft): string {
  const win = TIME_WINDOW_META[draft.timeWindow].shortLabel;
  switch (draft.blockType) {
    case 'medication_protocol': {
      const admin = draft.administeredBy === 'nurse' ? 'Nurse Visit' : draft.route;
      return `${draft.dosage.trim() || 'Prescribed dose'} · ${admin}`;
    }
    case 'peptide_intro':
      return draft.activationMode === 'provider_consult'
        ? `${draft.dosage.trim() || 'Peptide module'} · Consult unlock`
        : `${draft.dosage.trim() || 'Peptide module'} · Self-unlock`;
    case 'video_briefing': {
      const mins = Math.max(1, Math.round(draft.durationSec / 60));
      return `${mins} min · ${draft.speaker.trim() || 'Clinical Briefing'}`;
    }
    case 'resource_guide':
      return `${draft.readTimeMin} min read · ${draft.resourceFormat.replace('_', ' ')}`;
    case 'meal_prep_nutrition':
      return `${draft.proteinG}g protein target · ${draft.mealMode === 'weekly_prep' ? 'Weekly Prep' : win}`;
    case 'daily_lifestyle_task':
      return `${draft.habitDurationMin} min · ${draft.cue.trim() || win}`;
    case 'structured_checkin_log':
      return `1–5 ${draft.metricLabel.trim() || 'Energy'} check-in · ${win}`;
    case 'nurse_or_lab_milestone': {
      const kindLabel =
        draft.milestoneType === 'home_nurse_visit'
          ? 'Home Nurse Visit'
          : draft.milestoneType === 'telehealth_consult'
            ? 'Telehealth Consult'
            : 'Lab Panel';
      return `${kindLabel} · Day ${draft.startDay}`;
    }
  }
}

export function summarizeScheduleAndRules(
  draft: BlockEditorDraft,
  opts: {
    tabs: ProgramTab[];
    phases: ProgramPhase[];
    blocks: ProgramBlock[];
  },
): string {
  const parts: string[] = [];
  const win = TIME_WINDOW_META[draft.timeWindow].shortLabel;

  switch (draft.recurrence) {
    case 'daily':
      parts.push(`Daily · ${win}`);
      break;
    case 'once_on_day':
      parts.push(`Day ${draft.startDay} · ${win}`);
      break;
    case 'phase_always':
      parts.push('Always available');
      break;
    case 'weekly_days': {
      const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const days = draft.weekdays.map((d) => names[d] ?? '').filter(Boolean).join('/');
      parts.push(`${days || 'Weekly'} · ${win}`);
      break;
    }
    case 'cycle_on_off':
      parts.push(`${draft.cycleOnDays}d on / ${draft.cycleOffDays}d off · ${win}`);
      break;
  }

  const phase = opts.phases.find((p) => p.id === draft.phaseId);
  if (phase) {
    parts.push(`Phase ${phase.phaseIndex}`);
  }

  if (draft.prerequisiteBlockId) {
    const prereq = opts.blocks.find((b) => b.id === draft.prerequisiteBlockId);
    if (prereq) {
      parts.push(`After “${prereq.title}”`);
    }
  }

  parts.push(draft.authority === 'clinician_locked' ? 'Clinician-locked' : 'Client-flexible');
  if (!draft.isRequired) {
    parts.push('Optional');
  }

  return parts.join(' · ');
}

export function buildBlockFromDraft(
  draft: BlockEditorDraft,
  ctx: AuthoringContext & { sortOrder: number },
): { ok: true; block: ProgramBlock } | { ok: false; errors: string[] } {
  const resolvedTitle = resolveBlockTitle(draft);
  if (!resolvedTitle) {
    return {
      ok: false,
      errors: [
        draft.blockType === 'medication_protocol' || draft.blockType === 'peptide_intro'
          ? 'Enter a compound name or block title.'
          : 'Enter a block title.',
      ],
    };
  }

  const meta = BLOCK_TYPE_META[draft.blockType];
  const parsedStart = Math.max(1, Math.round(draft.startDay || 1));
  const parsedEnd = Math.max(parsedStart, Math.round(draft.endDay || ctx.durationDays));

  const schedule = {
    recurrence: draft.recurrence,
    startDay: parsedStart,
    endDay: parsedEnd,
    weekdays:
      draft.recurrence === 'weekly_days'
        ? draft.weekdays.length > 0
          ? [...draft.weekdays].sort((a, b) => a - b)
          : [0]
        : undefined,
    cycleOnDays:
      draft.recurrence === 'cycle_on_off' ? Math.max(1, Math.round(draft.cycleOnDays || 5)) : undefined,
    cycleOffDays:
      draft.recurrence === 'cycle_on_off' ? Math.max(1, Math.round(draft.cycleOffDays || 2)) : undefined,
    timeWindow: draft.timeWindow,
    prerequisiteBlockId: draft.prerequisiteBlockId || undefined,
  };

  const base = {
    id: draft.id ?? makeAuthoringId('blk'),
    programVersionId: ctx.programVersionId,
    phaseId: draft.phaseId || ctx.defaultPhase?.id,
    tabId: draft.tabId || ctx.fallbackTabId,
    sectionId:
      draft.sectionId && !draft.sectionId.endsWith(':sec-default')
        ? draft.sectionId
        : undefined,
    pillar: meta.defaultPillar,
    authority: draft.authority,
    title: resolvedTitle,
    subtitle: draft.subtitle.trim() || generateAutoSubtitle(draft),
    sortOrder: ctx.sortOrder,
    schedule,
    isRequired: draft.isRequired,
  };

  let block: ProgramBlock;

  switch (draft.blockType) {
    case 'medication_protocol': {
      const comp = draft.compoundName.trim() || resolvedTitle;
      const payload: MedicationProtocolPayload = {
        compoundName: comp,
        conflictKey: normalizeConflictKey(comp) || normalizeConflictKey(resolvedTitle) || 'compound',
        category: 'Clinical Protocol',
        dosage: draft.dosage.trim() || '250 mcg',
        route: draft.route,
        administeredBy: draft.administeredBy,
        instructions: draft.instructions.trim() || 'Follow clinical guidance from your care team.',
        ...(draft.storageNote.trim() ? { storageNote: draft.storageNote.trim() } : {}),
        ...(draft.vialSpec.trim() ? { vialSpec: draft.vialSpec.trim() } : {}),
      };
      block = { ...base, blockType: 'medication_protocol', payload };
      break;
    }

    case 'peptide_intro': {
      const comp = draft.compoundName.trim() || resolvedTitle;
      const benefits = draft.benefitsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload: PeptideIntroPayload = {
        compoundName: comp,
        conflictKey: normalizeConflictKey(comp) || normalizeConflictKey(resolvedTitle) || 'peptide',
        category: 'Peptide Pathway',
        stageLabel: draft.stageLabel.trim() || 'Peptide Introduction',
        whyNow:
          draft.whyNow.trim() ||
          `Introduces ${comp} at this stage of the program to support your core clinical goals.`,
        benefits:
          benefits.length > 0
            ? benefits
            : ['Targeted cellular support', 'Concierge clinical supervision'],
        dosageOverview: draft.dosage.trim() || '250 mcg SubQ · 5 days on / 2 off',
        route: draft.route,
        administeredBy: draft.administeredBy,
        safetyNote:
          draft.safetyNote.trim() || 'Store refrigerated at 2–8 °C. Rotate injection sites daily.',
        activationMode: draft.activationMode,
        linkedProtocolBlockId: draft.linkedProtocolBlockId || undefined,
      };
      block = { ...base, blockType: 'peptide_intro', payload };
      break;
    }

    case 'video_briefing': {
      const takeaways = draft.takeawaysText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload: VideoBriefingPayload = {
        videoUrl: draft.videoUrl.trim() || 'https://novalife.concierge/briefings/intro',
        durationSec: Math.max(15, Math.round(draft.durationSec || 120)),
        speaker: draft.speaker.trim() || 'Sir Larry, NP',
        contextLabel: draft.contextLabel.trim() || 'Clinical Briefing',
        keyTakeaways: takeaways.length > 0 ? takeaways : [resolvedTitle],
        transcriptSummary:
          draft.transcriptSummary.trim() || 'Brief clinical overview tailored to this stage.',
      };
      block = { ...base, blockType: 'video_briefing', payload };
      break;
    }

    case 'resource_guide': {
      const bullets = draft.resourceBulletsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const url = draft.resourceUrl.trim() || undefined;
      const payload: ResourceGuidePayload = {
        format: draft.resourceFormat,
        readTimeMin: Math.max(1, Math.round(draft.readTimeMin || 3)),
        url,
        sections: [
          {
            heading: draft.resourceSectionHeading.trim() || 'Key Guidance',
            bullets:
              bullets.length > 0
                ? bullets
                : [url ? 'Review the linked clinical guide.' : `Follow the ${resolvedTitle} checklist.`],
          },
        ],
      };
      block = { ...base, blockType: 'resource_guide', payload };
      break;
    }

    case 'meal_prep_nutrition': {
      const steps = draft.prepStepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload: MealPrepNutritionPayload = {
        mode: draft.mealMode,
        mealSlot: draft.mealSlot,
        targetMacros: { proteinG: Math.max(10, Math.round(draft.proteinG || 45)) },
        prepSummary:
          draft.prepSummary.trim() || 'High-protein, low-glycemic template built for steady energy.',
        prepSteps: steps.length > 0 ? steps : ['Anchor with lean protein and fiber-rich greens.'],
        travelSwap:
          draft.travelSwap.trim() || 'Double grilled protein + greens; skip heavy starches.',
        logOptions:
          draft.logOptions.length > 0 ? draft.logOptions : ['Followed plan', 'Travel swap', 'Skipped'],
      };
      block = { ...base, blockType: 'meal_prep_nutrition', payload };
      break;
    }

    case 'daily_lifestyle_task': {
      const payload: DailyLifestyleTaskPayload = {
        habitCategory: draft.habitCategory,
        durationMin: Math.max(1, Math.round(draft.habitDurationMin || 15)),
        cue: draft.cue.trim() || 'Within 20 min of waking',
        whyItMatters:
          draft.whyItMatters.trim() || 'Reinforces metabolic consistency alongside your protocol.',
      };
      block = { ...base, blockType: 'daily_lifestyle_task', payload };
      break;
    }

    case 'structured_checkin_log': {
      const primaryLabel = draft.metricLabel.trim() || 'Afternoon Energy';
      const primaryMetric: CheckinMetricSpec = {
        key: normalizeConflictKey(primaryLabel) || 'energy',
        label: primaryLabel,
        kind: 'scale_1_5',
        alertBelow: Math.max(1, Math.min(4, Math.round(draft.alertBelow || 2))),
      };
      const symptoms = draft.symptomTagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload: StructuredCheckinLogPayload = {
        prompt: draft.checkinPrompt.trim() || 'Rate your energy and clarity today',
        metrics: [primaryMetric, ...draft.extraMetrics],
        symptomTags: symptoms.length > 0 ? symptoms : ['Clear', 'Fatigue', 'Mild Headache'],
        allowNote: draft.allowNote,
      };
      block = { ...base, blockType: 'structured_checkin_log', payload };
      break;
    }

    case 'nurse_or_lab_milestone': {
      const payload: NurseOrLabMilestonePayload = {
        milestoneType: draft.milestoneType,
        recommendedAction:
          draft.recommendedAction.trim() || 'Schedule your concierge clinical checkpoint.',
        prepInstructions:
          draft.prepInstructions.trim() || 'Hydrate well and keep protocol supplies ready.',
        ...(draft.defaultCompound.trim() ? { defaultCompound: draft.defaultCompound.trim() } : {}),
        ...(draft.defaultDosage.trim() ? { defaultDosage: draft.defaultDosage.trim() } : {}),
      };
      block = { ...base, blockType: 'nurse_or_lab_milestone', payload };
      break;
    }
  }

  const check = validateProgramBlock(block);
  if (!check.ok) {
    return { ok: false, errors: check.errors };
  }

  return { ok: true, block };
}

// ─── Pure Version Mutation Helpers ───────────────────────────────────────────

export function upsertBlockInVersion(version: ProgramVersion, block: ProgramBlock): ProgramVersion {
  const exists = version.blocks.some((b) => b.id === block.id);
  const nextBlocks = exists
    ? version.blocks.map((b) => (b.id === block.id ? block : b))
    : [...version.blocks, block];
  return { ...version, blocks: nextBlocks };
}

export function duplicateBlockInVersion(
  version: ProgramVersion,
  blockId: string,
): { version: ProgramVersion; duplicated: ProgramBlock } | null {
  const source = version.blocks.find((b) => b.id === blockId);
  if (!source) return null;

  const cloned: ProgramBlock = {
    ...source,
    id: makeAuthoringId('blk'),
    title: `${source.title} (Copy)`,
    sortOrder: source.sortOrder + 0.5,
    schedule: { ...source.schedule },
    payload: JSON.parse(JSON.stringify(source.payload)),
  } as ProgramBlock;

  const sorted = [...version.blocks, cloned]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((b, idx) => ({ ...b, sortOrder: idx + 1 }));

  const finalDuplicated = sorted.find((b) => b.id === cloned.id)!;
  return {
    version: { ...version, blocks: sorted },
    duplicated: finalDuplicated,
  };
}

export function deleteBlockInVersion(version: ProgramVersion, blockId: string): ProgramVersion {
  const remaining = version.blocks
    .filter((b) => b.id !== blockId)
    .map((b, idx) => {
      let nextBlock = b;
      if (b.schedule.prerequisiteBlockId === blockId) {
        nextBlock = {
          ...nextBlock,
          schedule: { ...nextBlock.schedule, prerequisiteBlockId: undefined },
        };
      }
      if (
        nextBlock.blockType === 'peptide_intro' &&
        nextBlock.payload.linkedProtocolBlockId === blockId
      ) {
        nextBlock = {
          ...nextBlock,
          payload: { ...nextBlock.payload, linkedProtocolBlockId: undefined },
        };
      }
      return { ...nextBlock, sortOrder: idx + 1 };
    });

  return { ...version, blocks: remaining };
}

export function toggleBlockRequiredInVersion(
  version: ProgramVersion,
  blockId: string,
): ProgramVersion {
  return {
    ...version,
    blocks: version.blocks.map((b) =>
      b.id === blockId ? { ...b, isRequired: !b.isRequired } : b,
    ),
  };
}

export function moveBlockInTab(
  version: ProgramVersion,
  tab: ProgramTab,
  blockId: string,
  direction: -1 | 1,
): ProgramVersion {
  const effective = version.blocks.map((block) => ({ block, isOverridden: false }));
  const tabBlocks = getBlocksForTab(version, effective, tab).map((e) => e.block);
  const idx = tabBlocks.findIndex((b) => b.id === blockId);
  const targetIdx = idx + direction;
  if (idx < 0 || targetIdx < 0 || targetIdx >= tabBlocks.length) return version;

  const reordered = [...tabBlocks];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);

  const tabOrders = new Map(reordered.map((b, i) => [b.id, i + 1]));
  const otherBlocks = version.blocks.filter((b) => !tabOrders.has(b.id));

  const nextBlocks = [
    ...reordered.map((b, i) => ({ ...b, sortOrder: i + 1 })),
    ...otherBlocks.map((b, i) => ({ ...b, sortOrder: reordered.length + i + 1 })),
  ];

  return { ...version, blocks: nextBlocks };
}

export function upsertTabInVersion(
  version: ProgramVersion,
  tabInput: { id?: string; title: string; subtitle?: string; layout: ProgramTabLayout },
): { version: ProgramVersion; tab: ProgramTab } {
  const currentTabs = resolveProgramTabs(version);
  if (tabInput.id) {
    let updatedTab: ProgramTab | undefined;
    const nextTabs = currentTabs.map((t) => {
      if (t.id !== tabInput.id) return t;
      updatedTab = {
        ...t,
        title: tabInput.title.trim(),
        subtitle: tabInput.subtitle?.trim() || undefined,
        layout: tabInput.layout,
      };
      return updatedTab;
    });
    return {
      version: { ...version, tabs: nextTabs },
      tab: updatedTab ?? currentTabs[0],
    };
  }

  const created: ProgramTab = {
    id: makeAuthoringId('tab'),
    programVersionId: version.id,
    title: tabInput.title.trim(),
    subtitle: tabInput.subtitle?.trim() || undefined,
    layout: tabInput.layout,
    sortOrder: currentTabs.length + 1,
  };
  return {
    version: { ...version, tabs: [...currentTabs, created] },
    tab: created,
  };
}

export function reorderTabInVersion(
  version: ProgramVersion,
  tabId: string,
  direction: -1 | 1,
): ProgramVersion {
  const tabs = resolveProgramTabs(version);
  const idx = tabs.findIndex((t) => t.id === tabId);
  const targetIdx = idx + direction;
  if (idx < 0 || targetIdx < 0 || targetIdx >= tabs.length) return version;

  const reordered = [...tabs];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);

  return {
    ...version,
    tabs: reordered.map((t, i) => ({ ...t, sortOrder: i + 1 })),
  };
}

export function deleteTabSafely(
  version: ProgramVersion,
  tabId: string,
): { version: ProgramVersion; fallbackTab: ProgramTab } | null {
  const currentTabs = resolveProgramTabs(version);
  if (currentTabs.length <= 1) return null;

  const remainingTabs = currentTabs
    .filter((t) => t.id !== tabId)
    .map((t, idx) => ({ ...t, sortOrder: idx + 1 }));
  const fallbackTab = remainingTabs.find((t) => t.layout !== 'logs') ?? remainingTabs[0];

  const nextBlocks = version.blocks.map((blk) =>
    blk.tabId === tabId ? { ...blk, tabId: fallbackTab.id, sectionId: undefined } : blk,
  );
  const nextSections = (version.sections ?? []).filter((s) => s.tabId !== tabId);

  return {
    version: { ...version, tabs: remainingTabs, sections: nextSections, blocks: nextBlocks },
    fallbackTab,
  };
}

export function upsertSectionInVersion(
  version: ProgramVersion,
  input: { id?: string; tabId: string; title: string; subtitle?: string },
): { version: ProgramVersion; section: ProgramSection } {
  const existing = version.sections ?? [];
  const tabSections = existing
    .filter((s) => s.tabId === input.tabId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  // Editing an existing explicit section
  if (input.id && !input.id.endsWith(':sec-default')) {
    let updated: ProgramSection | undefined;
    const nextSections = existing.map((s) => {
      if (s.id !== input.id) return s;
      updated = {
        ...s,
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() || undefined,
      };
      return updated;
    });
    return {
      version: { ...version, sections: nextSections },
      section: updated ?? tabSections[0],
    };
  }

  // Renaming the virtual default section turns it into a real section and binds existing tab blocks to it
  if (input.id && input.id.endsWith(':sec-default')) {
    const promoted: ProgramSection = {
      id: makeAuthoringId('sec'),
      programVersionId: version.id,
      tabId: input.tabId,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || undefined,
      sortOrder: 1,
    };
    const nextBlocks = version.blocks.map((b) =>
      b.tabId === input.tabId && !b.sectionId ? { ...b, sectionId: promoted.id } : b,
    );
    return {
      version: {
        ...version,
        sections: [...existing, promoted],
        blocks: nextBlocks,
      },
      section: promoted,
    };
  }

  // Adding a brand new section to a tab. If the tab previously only had a virtual default section
  // AND already has blocks, materialize the first section so existing blocks stay grouped cleanly.
  let nextSections = [...existing];
  let nextBlocks = [...version.blocks];
  const tabHasExistingBlocks = version.blocks.some((b) => b.tabId === input.tabId);

  if (tabSections.length === 0 && tabHasExistingBlocks) {
    const tab = resolveProgramTabs(version).find((t) => t.id === input.tabId);
    const initialSec: ProgramSection = {
      id: makeAuthoringId('sec'),
      programVersionId: version.id,
      tabId: input.tabId,
      title: tab?.layout === 'flow' ? 'Core Steps' : 'Items',
      sortOrder: 1,
    };
    nextSections.push(initialSec);
    nextBlocks = nextBlocks.map((b) =>
      b.tabId === input.tabId && !b.sectionId ? { ...b, sectionId: initialSec.id } : b,
    );
  }

  const nextSort =
    nextSections.filter((s) => s.tabId === input.tabId).length + 1;
  const created: ProgramSection = {
    id: makeAuthoringId('sec'),
    programVersionId: version.id,
    tabId: input.tabId,
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || undefined,
    sortOrder: nextSort,
  };
  nextSections.push(created);

  return {
    version: { ...version, sections: nextSections, blocks: nextBlocks },
    section: created,
  };
}

export function reorderSectionInTab(
  version: ProgramVersion,
  tabId: string,
  sectionId: string,
  direction: -1 | 1,
): ProgramVersion {
  const existing = version.sections ?? [];
  const inTab = existing
    .filter((s) => s.tabId === tabId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const idx = inTab.findIndex((s) => s.id === sectionId);
  const targetIdx = idx + direction;
  if (idx < 0 || targetIdx < 0 || targetIdx >= inTab.length) return version;

  const reordered = [...inTab];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);
  const normalized = reordered.map((s, i) => ({ ...s, sortOrder: i + 1 }));
  const others = existing.filter((s) => s.tabId !== tabId);

  return { ...version, sections: [...others, ...normalized] };
}

export function deleteSectionSafely(
  version: ProgramVersion,
  tabId: string,
  sectionId: string,
): ProgramVersion {
  const existing = version.sections ?? [];
  const remainingInTab = existing
    .filter((s) => s.tabId === tabId && s.id !== sectionId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s, idx) => ({ ...s, sortOrder: idx + 1 }));
  const fallbackSectionId = remainingInTab[0]?.id;

  const others = existing.filter((s) => s.tabId !== tabId);
  const nextBlocks = version.blocks.map((b) =>
    b.sectionId === sectionId ? { ...b, sectionId: fallbackSectionId } : b,
  );

  return {
    ...version,
    sections: [...others, ...remainingInTab],
    blocks: nextBlocks,
  };
}

export function moveBlockInSection(
  version: ProgramVersion,
  tab: ProgramTab,
  section: ProgramSection,
  blockId: string,
  direction: -1 | 1,
): ProgramVersion {
  const effective = version.blocks.map((block) => ({ block, isOverridden: false }));
  const secBlocks = getBlocksForSection(version, effective, tab, section).map((e) => e.block);
  const idx = secBlocks.findIndex((b) => b.id === blockId);
  const targetIdx = idx + direction;
  if (idx < 0 || targetIdx < 0 || targetIdx >= secBlocks.length) return version;

  const reordered = [...secBlocks];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(targetIdx, 0, moved);

  const secIds = new Set(reordered.map((b) => b.id));
  const orderedSlotNumbers = secBlocks.map((b) => b.sortOrder).sort((a, b) => a - b);
  const newSortById = new Map(reordered.map((b, i) => [b.id, orderedSlotNumbers[i] ?? i + 1]));

  const nextBlocks = version.blocks
    .map((b) => (secIds.has(b.id) ? { ...b, sortOrder: newSortById.get(b.id) ?? b.sortOrder } : b))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((b, i) => ({ ...b, sortOrder: i + 1 }));

  return { ...version, blocks: nextBlocks };
}

export function upsertPhaseInVersion(
  version: ProgramVersion,
  phaseInput: { id?: string; title: string; goal: string; startDay: number; endDay: number },
): ProgramVersion {
  const startDay = Math.max(1, Math.round(phaseInput.startDay || 1));
  const endDay = Math.max(startDay, Math.round(phaseInput.endDay || startDay + 20));
  let nextPhases: ProgramPhase[];

  if (phaseInput.id) {
    nextPhases = version.phases.map((p) =>
      p.id === phaseInput.id
        ? {
            ...p,
            title: phaseInput.title.trim(),
            goal: phaseInput.goal.trim() || 'Advance protocol consistency.',
            startDay,
            endDay,
          }
        : p,
    );
  } else {
    const created: ProgramPhase = {
      id: makeAuthoringId('ph'),
      programVersionId: version.id,
      phaseIndex: version.phases.length + 1,
      title: phaseInput.title.trim(),
      goal: phaseInput.goal.trim() || 'Advance protocol consistency.',
      startDay,
      endDay,
    };
    nextPhases = [...version.phases, created];
  }

  const normalizedPhases = nextPhases
    .sort((a, b) => a.startDay - b.startDay)
    .map((p, idx) => ({ ...p, phaseIndex: idx + 1 }));

  const maxEnd = Math.max(
    version.durationDays,
    ...normalizedPhases.map((p) => p.endDay),
  );

  return {
    ...version,
    durationDays: maxEnd,
    phases: normalizedPhases,
  };
}

export function deletePhaseSafely(version: ProgramVersion, phaseId: string): ProgramVersion | null {
  if (version.phases.length <= 1) return null;
  const remaining = version.phases
    .filter((p) => p.id !== phaseId)
    .map((p, idx) => ({ ...p, phaseIndex: idx + 1 }));
  const fallbackPhaseId = remaining[0]?.id;

  const nextBlocks = version.blocks.map((b) =>
    b.phaseId === phaseId ? { ...b, phaseId: fallbackPhaseId } : b,
  );

  return {
    ...version,
    phases: remaining,
    blocks: nextBlocks,
  };
}

export function auditVersionIntegrity(version: ProgramVersion): VersionIntegrityReport {
  const tabs = resolveProgramTabs(version);
  const tabIds = new Set(tabs.map((t) => t.id));
  const sectionIds = new Set(
    tabs.flatMap((t) => resolveTabSections(version, t).map((s) => s.id)),
  );
  const phaseIds = new Set(version.phases.map((p) => p.id));
  const blockIds = new Set(version.blocks.map((b) => b.id));

  const blockErrors: { blockId: string; title: string; errors: string[] }[] = [];
  const orphanedTabBlockIds: string[] = [];
  const orphanedSectionBlockIds: string[] = [];
  const orphanedPhaseBlockIds: string[] = [];
  const orphanedPrerequisiteBlockIds: string[] = [];
  const orphanedLinkedProtocolBlockIds: string[] = [];

  for (const blk of version.blocks) {
    const check = validateProgramBlock(blk);
    if (!check.ok) {
      blockErrors.push({ blockId: blk.id, title: blk.title, errors: check.errors });
    }
    if (blk.tabId && !tabIds.has(blk.tabId)) {
      orphanedTabBlockIds.push(blk.id);
    }
    if (blk.sectionId && !sectionIds.has(blk.sectionId)) {
      orphanedSectionBlockIds.push(blk.id);
    }
    if (blk.phaseId && !phaseIds.has(blk.phaseId)) {
      orphanedPhaseBlockIds.push(blk.id);
    }
    if (blk.schedule.prerequisiteBlockId && !blockIds.has(blk.schedule.prerequisiteBlockId)) {
      orphanedPrerequisiteBlockIds.push(blk.id);
    }
    if (
      blk.blockType === 'peptide_intro' &&
      blk.payload.linkedProtocolBlockId &&
      !blockIds.has(blk.payload.linkedProtocolBlockId)
    ) {
      orphanedLinkedProtocolBlockIds.push(blk.id);
    }
  }

  return {
    ok:
      blockErrors.length === 0 &&
      orphanedTabBlockIds.length === 0 &&
      orphanedSectionBlockIds.length === 0 &&
      orphanedPhaseBlockIds.length === 0 &&
      orphanedPrerequisiteBlockIds.length === 0 &&
      orphanedLinkedProtocolBlockIds.length === 0,
    blockErrors,
    orphanedTabBlockIds,
    orphanedSectionBlockIds,
    orphanedPhaseBlockIds,
    orphanedPrerequisiteBlockIds,
    orphanedLinkedProtocolBlockIds,
  };
}

export function describeBlockCompactMeta(block: ProgramBlock, phases: ProgramPhase[]): string {
  const sched = describeScheduleRule(block);
  const phase = phases.find((p) => p.id === block.phaseId);
  return phase ? `${sched} · Phase ${phase.phaseIndex}` : sched;
}
