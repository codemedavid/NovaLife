import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SEED_PROGRAM_VERSIONS,
} from '@/data/programOsSeed';
import type {
  ClientProgramLog,
  DailyLifestyleTaskPayload,
  EnrollmentBlockOverride,
  MedicationProtocolPayload,
  ProgramBlock,
  ProgramEnrollment,
  ProgramTemplate,
  ProgramVersion,
} from '@/types/domain';
import { validateProgramBlock } from '@/types/programOs';
import {
  addDaysISO,
  computeClientTriageSummary,
  computeCourseFlowSummary,
  getBlocksForTab,
  getEnrollmentProgress,
  materializeDailyAgenda,
  resolveProgramTabs,
} from '@/engine/programEngine';

function makeBaseProgram(id: string, title: string, versionId: string): ProgramTemplate {
  return {
    id,
    title,
    subtitle: 'Test program',
    kind: 'open_lifestyle',
    category: 'Executive Longevity',
    status: 'published',
    latestVersionId: versionId,
    coverAccent: '#10281E',
    targetAudience: 'Founders',
    durationWeeks: 4,
    summary: 'Summary',
    highlights: [],
    includesNurseSupport: true,
    peptides: [],
    products: [],
  };
}

function makeVersionV1(): ProgramVersion {
  const versionId = 'ver-exec-v1';
  const blocks: ProgramBlock[] = [
    {
      id: 'blk-video-d1',
      programVersionId: versionId,
      phaseId: 'ph-1',
      blockType: 'video_briefing',
      pillar: 'education',
      authority: 'clinician_locked',
      title: 'Day 1 Welcome & Vial Briefing',
      subtitle: '90-sec orientation',
      sortOrder: 1,
      isRequired: true,
      schedule: { recurrence: 'once_on_day', startDay: 1, timeWindow: 'morning_fasted' },
      payload: {
        videoUrl: 'https://novalife.concierge/videos/exec-day1',
        durationSec: 90,
        speaker: 'Sir Larry, NP',
        contextLabel: 'Day 1 Kickoff',
        keyTakeaways: ['Draw slowly', 'Keep refrigerated'],
        transcriptSummary: 'Intro transcript',
      },
    },
    {
      id: 'blk-nad-5on2off',
      programVersionId: versionId,
      phaseId: 'ph-1',
      blockType: 'medication_protocol',
      pillar: 'clinical',
      authority: 'clinician_locked',
      title: 'NAD+ Clinical Protocol',
      subtitle: '50 mg · SubQ',
      sortOrder: 2,
      isRequired: true,
      schedule: {
        recurrence: 'cycle_on_off',
        startDay: 1,
        endDay: 28,
        cycleOnDays: 5,
        cycleOffDays: 2,
        timeWindow: 'morning_fasted',
      },
      payload: {
        compoundName: 'NAD+',
        conflictKey: 'nad_plus',
        category: 'Cellular Energy',
        dosage: '50 mg',
        route: 'SubQ Injection',
        administeredBy: 'nurse',
        instructions: 'Slow SubQ injection before deep work.',
      },
    },
    {
      id: 'blk-bpc-daily',
      programVersionId: versionId,
      phaseId: 'ph-1',
      blockType: 'medication_protocol',
      pillar: 'clinical',
      authority: 'clinician_locked',
      title: 'BPC-157 Recovery',
      subtitle: '250 mcg · Daily',
      sortOrder: 3,
      isRequired: true,
      schedule: { recurrence: 'daily', startDay: 1, endDay: 28, timeWindow: 'morning_fasted' },
      payload: {
        compoundName: 'BPC-157',
        conflictKey: 'bpc_157',
        category: 'Recovery',
        dosage: '250 mcg',
        route: 'SubQ Injection',
        administeredBy: 'self',
        instructions: 'Rotate abdominal sites.',
      },
    },
    {
      id: 'blk-sunday-prep',
      programVersionId: versionId,
      phaseId: 'ph-1',
      blockType: 'meal_prep_nutrition',
      pillar: 'nutrition',
      authority: 'client_flexible',
      title: 'Sunday Executive Meal Prep',
      subtitle: 'Batch protein & low-glycemic lunches',
      sortOrder: 4,
      isRequired: true,
      schedule: {
        recurrence: 'weekly_days',
        startDay: 1,
        endDay: 28,
        weekdays: [0], // Sunday
        timeWindow: 'evening',
      },
      payload: {
        mode: 'weekly_prep',
        targetMacros: { proteinG: 45, carbsG: 30, fatsG: 18 },
        prepSummary: 'Prep 4 high-protein bowls for Mon-Thu.',
        prepSteps: ['Roast salmon/chicken', 'Portion greens'],
        travelSwap: 'Order grilled fish + double greens.',
        logOptions: ['Completed Prep', 'Travel Swap', 'Skipped'],
      },
    },
    {
      id: 'blk-energy-checkin',
      programVersionId: versionId,
      phaseId: 'ph-1',
      blockType: 'structured_checkin_log',
      pillar: 'telemetry',
      authority: 'clinician_locked',
      title: '3 PM Energy & Focus Check-In',
      subtitle: '10-sec telemetry',
      sortOrder: 5,
      isRequired: true,
      schedule: { recurrence: 'daily', startDay: 1, endDay: 28, timeWindow: 'afternoon' },
      payload: {
        prompt: 'Rate your afternoon energy & focus',
        metrics: [
          { key: 'energy', label: 'Energy', kind: 'scale_1_5', alertBelow: 2 },
          { key: 'focus', label: 'Focus', kind: 'scale_1_5' },
        ],
        symptomTags: ['Clear', 'Travel Fatigue', 'Mild Headache'],
        allowNote: true,
      },
    },
  ];

  return {
    id: versionId,
    programId: 'prog-exec',
    versionNumber: 1,
    status: 'published',
    durationDays: 28,
    changelog: 'Initial release',
    publishedAt: '2026-12-01T00:00:00Z',
    phases: [
      {
        id: 'ph-1',
        programVersionId: versionId,
        phaseIndex: 1,
        title: 'Phase 1: Cellular Ignition',
        goal: 'Stabilize baseline energy',
        startDay: 1,
        endDay: 14,
      },
      {
        id: 'ph-2',
        programVersionId: versionId,
        phaseIndex: 2,
        title: 'Phase 2: Peak Output',
        goal: 'Sustain afternoon focus',
        startDay: 15,
        endDay: 28,
      },
    ],
    blocks,
  };
}

describe('Program OS Deterministic Engine Invariants', () => {
  it('1. Schedules calendar weekday blocks (Sunday Meal Prep) accurately regardless of Wednesday start date', () => {
    const version = makeVersionV1();
    const program = makeBaseProgram('prog-exec', 'Executive High Energy', version.id);
    // 2026-12-09 is a Wednesday; 2026-12-13 is Sunday (Day 5)
    const enrollment: ProgramEnrollment = {
      id: 'enr-1',
      clientId: 'client-1',
      programId: program.id,
      programVersionId: version.id,
      status: 'active',
      startDate: '2026-12-09',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };

    const wedAgenda = materializeDailyAgenda({
      clientId: 'client-1',
      dateISO: '2026-12-09',
      programs: [program],
      versions: [version],
      enrollments: [enrollment],
      overrides: [],
      logs: [],
    });
    assert.equal(
      wedAgenda.items.some((i) => i.block.id === 'blk-sunday-prep'),
      false,
      'Sunday prep should not appear on Wednesday',
    );
    assert.equal(wedAgenda.pinnedBriefings.length, 1, 'Day 1 video should be pinned on Day 1');

    const sunAgenda = materializeDailyAgenda({
      clientId: 'client-1',
      dateISO: '2026-12-13',
      programs: [program],
      versions: [version],
      enrollments: [enrollment],
      overrides: [],
      logs: [],
    });
    assert.equal(
      sunAgenda.items.some((i) => i.block.id === 'blk-sunday-prep'),
      true,
      'Sunday prep must appear on Sunday even when enrolled on Wednesday',
    );
    assert.equal(sunAgenda.pinnedBriefings.length, 0, 'Day 1 video only triggers on Day 1');
  });

  it('2. Evaluates 5-on / 2-off cycle deterministically across rest days and next cycle', () => {
    const version = makeVersionV1();
    const program = makeBaseProgram('prog-exec', 'Executive High Energy', version.id);
    const enrollment: ProgramEnrollment = {
      id: 'enr-1',
      clientId: 'client-1',
      programId: program.id,
      programVersionId: version.id,
      status: 'active',
      startDate: '2026-12-01',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };

    const hasNadOnDay = (dayNumber: number) => {
      const dateISO = addDaysISO('2026-12-01', dayNumber - 1);
      const agenda = materializeDailyAgenda({
        clientId: 'client-1',
        dateISO,
        programs: [program],
        versions: [version],
        enrollments: [enrollment],
        overrides: [],
        logs: [],
      });
      return agenda.items.some((i) => i.block.id === 'blk-nad-5on2off');
    };

    assert.equal(hasNadOnDay(1), true);
    assert.equal(hasNadOnDay(5), true);
    assert.equal(hasNadOnDay(6), false, 'Day 6 is rest day 1');
    assert.equal(hasNadOnDay(7), false, 'Day 7 is rest day 2');
    assert.equal(hasNadOnDay(8), true, 'Day 8 starts second 5-on cycle');
  });

  it('3. Isolates published template versions so editing v2 never mutates clients enrolled on v1', () => {
    const v1 = makeVersionV1();
    const v2: ProgramVersion = {
      ...v1,
      id: 'ver-exec-v2',
      versionNumber: 2,
      blocks: v1.blocks.map((b) =>
        b.id === 'blk-nad-5on2off' && b.blockType === 'medication_protocol'
          ? { ...b, id: 'blk-nad-v2', programVersionId: 'ver-exec-v2', payload: { ...b.payload, dosage: '75 mg' } }
          : { ...b, programVersionId: 'ver-exec-v2' },
      ),
    };
    const program = makeBaseProgram('prog-exec', 'Executive High Energy', v2.id);

    const enrV1: ProgramEnrollment = {
      id: 'enr-v1',
      clientId: 'client-v1',
      programId: program.id,
      programVersionId: v1.id,
      status: 'active',
      startDate: '2026-12-01',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };
    const enrV2: ProgramEnrollment = {
      ...enrV1,
      id: 'enr-v2',
      clientId: 'client-v2',
      programVersionId: v2.id,
    };

    const agendaV1 = materializeDailyAgenda({
      clientId: 'client-v1',
      dateISO: '2026-12-02',
      programs: [program],
      versions: [v1, v2],
      enrollments: [enrV1, enrV2],
      overrides: [],
      logs: [],
    });
    const agendaV2 = materializeDailyAgenda({
      clientId: 'client-v2',
      dateISO: '2026-12-02',
      programs: [program],
      versions: [v1, v2],
      enrollments: [enrV1, enrV2],
      overrides: [],
      logs: [],
    });

    const nadV1 = agendaV1.items.find((i) => i.block.blockType === 'medication_protocol' && i.block.payload.conflictKey === 'nad_plus');
    const nadV2 = agendaV2.items.find((i) => i.block.blockType === 'medication_protocol' && i.block.payload.conflictKey === 'nad_plus');

    assert.equal((nadV1?.block.payload as MedicationProtocolPayload).dosage, '50 mg');
    assert.equal((nadV2?.block.payload as MedicationProtocolPayload).dosage, '75 mg');
  });

  it('4. Applies per-client overrides (dosage modify + disable) only to the target enrollment', () => {
    const v1 = makeVersionV1();
    const program = makeBaseProgram('prog-exec', 'Executive High Energy', v1.id);
    const enrA: ProgramEnrollment = {
      id: 'enr-a',
      clientId: 'client-a',
      programId: program.id,
      programVersionId: v1.id,
      status: 'active',
      startDate: '2026-12-01',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };
    const enrB: ProgramEnrollment = { ...enrA, id: 'enr-b', clientId: 'client-b' };

    const overrides: EnrollmentBlockOverride[] = [
      {
        id: 'ov-1',
        enrollmentId: 'enr-a',
        blockId: 'blk-nad-5on2off',
        action: 'modify',
        overridePayload: { dosage: '25 mg' },
        reason: 'Gentle ramp week 1',
        createdBy: 'provider',
      },
      {
        id: 'ov-2',
        enrollmentId: 'enr-a',
        blockId: 'blk-bpc-daily',
        action: 'disable',
        reason: 'Temporarily paused while traveling',
        createdBy: 'provider',
      },
    ];

    const agendaA = materializeDailyAgenda({
      clientId: 'client-a',
      dateISO: '2026-12-02',
      programs: [program],
      versions: [v1],
      enrollments: [enrA, enrB],
      overrides,
      logs: [],
    });
    const agendaB = materializeDailyAgenda({
      clientId: 'client-b',
      dateISO: '2026-12-02',
      programs: [program],
      versions: [v1],
      enrollments: [enrA, enrB],
      overrides,
      logs: [],
    });

    const nadA = agendaA.items.find((i) => i.block.id === 'blk-nad-5on2off');
    assert.equal((nadA?.block.payload as MedicationProtocolPayload).dosage, '25 mg');
    assert.equal(nadA?.isOverridden, true);
    assert.equal(agendaA.items.some((i) => i.block.id === 'blk-bpc-daily'), false);

    const nadB = agendaB.items.find((i) => i.block.id === 'blk-nad-5on2off');
    assert.equal((nadB?.block.payload as MedicationProtocolPayload).dosage, '50 mg');
    assert.equal(agendaB.items.some((i) => i.block.id === 'blk-bpc-daily'), true);
  });

  it('5. Deduplicates matching compounds and flags dosage conflicts across concurrent programs', () => {
    const v1 = makeVersionV1();
    const prog1 = makeBaseProgram('prog-exec', 'Executive High Energy', v1.id);

    const makeSecondProgram = (dosage: string): { prog: ProgramTemplate; ver: ProgramVersion } => {
      const verId = `ver-rec-${dosage}`;
      return {
        prog: makeBaseProgram('prog-rec', 'Joint Recovery', verId),
        ver: {
          id: verId,
          programId: 'prog-rec',
          versionNumber: 1,
          status: 'published',
          durationDays: 28,
          changelog: '',
          phases: [
            { id: 'ph-r1', programVersionId: verId, phaseIndex: 1, title: 'Recovery', goal: '', startDay: 1, endDay: 28 },
          ],
          blocks: [
            {
              id: 'blk-rec-bpc',
              programVersionId: verId,
              phaseId: 'ph-r1',
              blockType: 'medication_protocol',
              pillar: 'clinical',
              authority: 'clinician_locked',
              title: 'BPC-157 Tendon Support',
              subtitle: dosage,
              sortOrder: 1,
              isRequired: true,
              schedule: { recurrence: 'daily', startDay: 1, endDay: 28, timeWindow: 'morning_fasted' },
              payload: {
                compoundName: 'BPC-157',
                conflictKey: 'bpc_157',
                category: 'Recovery',
                dosage,
                route: 'SubQ Injection',
                administeredBy: 'self',
                instructions: 'SubQ daily',
              },
            },
          ],
        },
      };
    };

    const sameDose = makeSecondProgram('250 mcg');
    const enr1: ProgramEnrollment = {
      id: 'enr-1',
      clientId: 'c1',
      programId: prog1.id,
      programVersionId: v1.id,
      status: 'active',
      startDate: '2026-12-01',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };
    const enr2Same: ProgramEnrollment = {
      ...enr1,
      id: 'enr-2',
      programId: sameDose.prog.id,
      programVersionId: sameDose.ver.id,
    };

    const dedupAgenda = materializeDailyAgenda({
      clientId: 'c1',
      dateISO: '2026-12-02',
      programs: [prog1, sameDose.prog],
      versions: [v1, sameDose.ver],
      enrollments: [enr1, enr2Same],
      overrides: [],
      logs: [],
    });

    const bpcItems = dedupAgenda.items.filter(
      (i) => i.block.blockType === 'medication_protocol' && i.block.payload.conflictKey === 'bpc_157',
    );
    assert.equal(bpcItems.length, 1, 'Matching BPC-157 dosage should deduplicate to one item');
    assert.deepEqual(bpcItems[0].sharedProgramTitles, ['Executive High Energy', 'Joint Recovery']);
    assert.equal(dedupAgenda.conflicts.length, 0);

    const diffDose = makeSecondProgram('500 mcg');
    const enr2Diff: ProgramEnrollment = {
      ...enr1,
      id: 'enr-3',
      programId: diffDose.prog.id,
      programVersionId: diffDose.ver.id,
    };
    const conflictAgenda = materializeDailyAgenda({
      clientId: 'c1',
      dateISO: '2026-12-02',
      programs: [prog1, diffDose.prog],
      versions: [v1, diffDose.ver],
      enrollments: [enr1, enr2Diff],
      overrides: [],
      logs: [],
    });
    assert.equal(conflictAgenda.conflicts.length, 1, 'Conflicting dosages must emit a ProtocolConflict');
    assert.equal(conflictAgenda.conflicts[0].conflictKey, 'bpc_157');
  });

  it('6. Preserves append-only multi-day logs and computes accurate triage drift flags & trends', () => {
    const v1 = makeVersionV1();
    const prog = makeBaseProgram('prog-exec', 'Executive High Energy', v1.id);
    const enrollment: ProgramEnrollment = {
      id: 'enr-triage',
      clientId: 'c-drift',
      programId: prog.id,
      programVersionId: v1.id,
      status: 'active',
      startDate: '2026-12-01',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };

    // Days 1-2 completed; Days 3-4 missed clinical + low energy (2/5) + symptom flag
    const logs: ClientProgramLog[] = [
      {
        id: 'l-1',
        clientId: 'c-drift',
        enrollmentId: enrollment.id,
        blockId: 'blk-bpc-daily',
        blockType: 'medication_protocol',
        pillar: 'clinical',
        logDate: '2026-12-01',
        programDay: 1,
        status: 'completed',
        entry: { takenAt: '7:30 AM' },
        loggedBy: 'client',
        loggedAt: '2026-12-01T15:30:00Z',
      },
      {
        id: 'l-2',
        clientId: 'c-drift',
        enrollmentId: enrollment.id,
        blockId: 'blk-energy-checkin',
        blockType: 'structured_checkin_log',
        pillar: 'telemetry',
        logDate: '2026-12-01',
        programDay: 1,
        status: 'completed',
        metricValue: 4,
        entry: { scores: { energy: 4, focus: 4 }, symptoms: ['Clear'] },
        loggedBy: 'client',
        loggedAt: '2026-12-01T23:00:00Z',
      },
      {
        id: 'l-3',
        clientId: 'c-drift',
        enrollmentId: enrollment.id,
        blockId: 'blk-energy-checkin',
        blockType: 'structured_checkin_log',
        pillar: 'telemetry',
        logDate: '2026-12-03',
        programDay: 3,
        status: 'flagged',
        metricValue: 2,
        entry: { scores: { energy: 2, focus: 2 }, symptoms: ['Travel Fatigue'], note: 'Red-eye flight' },
        loggedBy: 'client',
        loggedAt: '2026-12-03T23:00:00Z',
      },
      {
        id: 'l-4',
        clientId: 'c-drift',
        enrollmentId: enrollment.id,
        blockId: 'blk-energy-checkin',
        blockType: 'structured_checkin_log',
        pillar: 'telemetry',
        logDate: '2026-12-04',
        programDay: 4,
        status: 'flagged',
        metricValue: 2,
        entry: { scores: { energy: 2, focus: 3 }, symptoms: ['Mild Headache'] },
        loggedBy: 'client',
        loggedAt: '2026-12-04T23:00:00Z',
      },
    ];

    // Verify Day 1 remains completed even after later days are logged
    const day1Agenda = materializeDailyAgenda({
      clientId: 'c-drift',
      dateISO: '2026-12-01',
      programs: [prog],
      versions: [v1],
      enrollments: [enrollment],
      overrides: [],
      logs,
    });
    assert.equal(
      day1Agenda.items.find((i) => i.block.id === 'blk-bpc-daily')?.isCompleted,
      true,
    );

    const triage = computeClientTriageSummary({
      clientId: 'c-drift',
      asOfDateISO: '2026-12-05',
      windowDays: 5,
      programs: [prog],
      versions: [v1],
      enrollments: [enrollment],
      overrides: [],
      logs,
    });

    assert.equal(triage.outcomeTrend.latestValue, 2);
    assert.equal(triage.outcomeTrend.delta, -2);
    assert.equal(
      triage.driftFlags.some((f) => f.kind === 'missed_clinical_streak'),
      true,
      'Should flag consecutive missed clinical days',
    );
    assert.equal(
      triage.driftFlags.some((f) => f.kind === 'low_outcome_metric'),
      true,
      'Should flag 2+ days of low energy',
    );
    assert.equal(
      triage.driftFlags.some((f) => f.kind === 'symptom_flagged'),
      true,
      'Should flag reported symptoms',
    );

    const progress = getEnrollmentProgress(enrollment, v1, '2026-12-15');
    assert.equal(progress.programDay, 15);
    assert.equal(progress.activePhase?.id, 'ph-2');
  });

  it('7. Validates malformed block payloads and schedules at the schema boundary', () => {
    const v1 = makeVersionV1();
    for (const block of v1.blocks) {
      assert.equal(validateProgramBlock(block).ok, true);
    }

    const broken: ProgramBlock = {
      ...v1.blocks[3],
      schedule: { recurrence: 'weekly_days', weekdays: [], timeWindow: 'evening' },
    };
    const res = validateProgramBlock(broken);
    assert.equal(res.ok, false);
  });

  it('8. Supports flexible custom tabs without meal plans and unlocks peptide protocols after peptide_intro completion', () => {
    const versionId = 'ver-sleep-flex';
    const customVersion: ProgramVersion = {
      id: versionId,
      programId: 'prog-sleep',
      versionNumber: 1,
      status: 'published',
      durationDays: 28,
      changelog: 'Flexible meal-free sleep course',
      tabs: [
        {
          id: 'tab-sleep-flow',
          programVersionId: versionId,
          title: 'Sleep Flow',
          layout: 'flow',
          sortOrder: 1,
        },
        {
          id: 'tab-sleep-resources',
          programVersionId: versionId,
          title: 'Sleep Lab',
          layout: 'collection',
          sortOrder: 2,
        },
        {
          id: 'tab-sleep-logs',
          programVersionId: versionId,
          title: 'Progress',
          layout: 'logs',
          sortOrder: 3,
        },
      ],
      phases: [
        {
          id: 'ph-s1',
          programVersionId: versionId,
          phaseIndex: 1,
          title: 'Phase 1',
          goal: 'Evening recovery',
          startDay: 1,
          endDay: 28,
        },
      ],
      blocks: [
        {
          id: 'blk-s-habit',
          programVersionId: versionId,
          phaseId: 'ph-s1',
          tabId: 'tab-sleep-flow',
          blockType: 'daily_lifestyle_task',
          pillar: 'lifestyle',
          authority: 'client_flexible',
          title: '90-Min Kitchen Close',
          subtitle: 'Stop calories before bed',
          sortOrder: 1,
          isRequired: true,
          schedule: { recurrence: 'daily', startDay: 1, endDay: 28, timeWindow: 'evening' },
          payload: {
            habitCategory: 'recovery',
            durationMin: 5,
            cue: '8:30 PM',
            whyItMatters: 'Protects GH pulse',
          },
        },
        {
          id: 'blk-s-intro',
          programVersionId: versionId,
          phaseId: 'ph-s1',
          tabId: 'tab-sleep-flow',
          blockType: 'peptide_intro',
          pillar: 'education',
          authority: 'clinician_locked',
          title: 'Introducing CJC-1295 / Ipamorelin',
          subtitle: 'Evening recovery peptide',
          sortOrder: 2,
          isRequired: true,
          schedule: { recurrence: 'phase_always', startDay: 1, endDay: 28, timeWindow: 'evening' },
          payload: {
            compoundName: 'CJC-1295 / Ipamorelin',
            conflictKey: 'cjc_ipamorelin',
            category: 'Sleep',
            stageLabel: 'Step 2 · Peptide Intro',
            whyNow: 'Amplifies slow-wave sleep after evening habit is locked in.',
            benefits: ['Deeper REM sleep'],
            dosageOverview: '200 mcg SubQ · 5 nights on / 2 off',
            route: 'SubQ Injection',
            administeredBy: 'self',
            safetyNote: 'Take 90 min fasted before bed.',
            activationMode: 'self_unlock',
            linkedProtocolBlockId: 'blk-s-proto',
          },
        },
        {
          id: 'blk-s-proto',
          programVersionId: versionId,
          phaseId: 'ph-s1',
          tabId: 'tab-sleep-flow',
          blockType: 'medication_protocol',
          pillar: 'clinical',
          authority: 'clinician_locked',
          title: 'CJC-1295 / Ipamorelin Dose',
          subtitle: '200 mcg SubQ',
          sortOrder: 3,
          isRequired: true,
          schedule: {
            recurrence: 'daily',
            startDay: 1,
            endDay: 28,
            timeWindow: 'evening',
            prerequisiteBlockId: 'blk-s-intro',
          },
          payload: {
            compoundName: 'CJC-1295 / Ipamorelin',
            conflictKey: 'cjc_ipamorelin',
            category: 'Sleep',
            dosage: '200 mcg',
            route: 'SubQ Injection',
            administeredBy: 'self',
            instructions: 'SubQ pre-sleep',
          },
        },
        {
          id: 'blk-s-guide',
          programVersionId: versionId,
          phaseId: 'ph-s1',
          tabId: 'tab-sleep-resources',
          blockType: 'resource_guide',
          pillar: 'education',
          authority: 'clinician_locked',
          title: 'REM Architecture Guide',
          subtitle: 'Sleep hygiene basics',
          sortOrder: 4,
          isRequired: false,
          schedule: { recurrence: 'phase_always', startDay: 1, endDay: 28, timeWindow: 'anytime' },
          payload: {
            format: 'playbook',
            readTimeMin: 2,
            sections: [{ heading: 'Room Temp', bullets: ['Keep at 18–19 °C'] }],
          },
        },
      ],
    };

    for (const blk of customVersion.blocks) {
      assert.equal(validateProgramBlock(blk).ok, true);
    }

    const tabs = resolveProgramTabs(customVersion);
    assert.deepEqual(
      tabs.map((t) => t.title),
      ['Sleep Flow', 'Sleep Lab', 'Progress'],
    );
    assert.equal(
      tabs.some((t) => t.title.toLowerCase().includes('meal')),
      false,
      'Meal-free program must not have a Meals tab',
    );

    const effective = customVersion.blocks.map((block) => ({ block, isOverridden: false }));
    const flowBlocks = getBlocksForTab(customVersion, effective, tabs[0]);
    const resourceBlocks = getBlocksForTab(customVersion, effective, tabs[1]);
    assert.equal(flowBlocks.length, 3);
    assert.equal(resourceBlocks.length, 1);

    // Before peptide_intro is completed, protocol is locked in flow AND hidden from Today windows
    const beforeFlow = computeCourseFlowSummary(flowBlocks, customVersion.blocks, new Set());
    assert.equal(beforeFlow.steps[2].status, 'locked');
    assert.equal(beforeFlow.steps[2].prerequisiteBlock?.id, 'blk-s-intro');

    const program = makeBaseProgram('prog-sleep', 'Sleep Baseline', versionId);
    const enrollment: ProgramEnrollment = {
      id: 'enr-sleep',
      clientId: 'client-sleep',
      programId: program.id,
      programVersionId: versionId,
      status: 'active',
      startDate: '2026-12-01',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };

    const beforeAgenda = materializeDailyAgenda({
      clientId: 'client-sleep',
      dateISO: '2026-12-02',
      programs: [program],
      versions: [customVersion],
      enrollments: [enrollment],
      overrides: [],
      logs: [],
    });
    assert.equal(
      beforeAgenda.pinnedBriefings.some((b) => b.block.id === 'blk-s-intro'),
      true,
      'Uncompleted peptide_intro should surface in pinned briefings',
    );
    assert.equal(
      beforeAgenda.windows.some((w) => w.items.some((i) => i.block.id === 'blk-s-proto')),
      false,
      'Locked peptide protocol must stay out of Today windows until intro is completed',
    );

    // After completing peptide_intro, protocol unlocks in both Course Flow and Today windows!
    const introCompletedLog: ClientProgramLog = {
      id: 'log-intro-done',
      clientId: 'client-sleep',
      enrollmentId: enrollment.id,
      blockId: 'blk-s-intro',
      blockType: 'peptide_intro',
      pillar: 'education',
      logDate: '2026-12-02',
      programDay: 2,
      status: 'completed',
      entry: { readCompleted: true, selectedOption: 'Protocol Unlocked & Activated' },
      loggedBy: 'client',
      loggedAt: '2026-12-02T12:00:00Z',
    };

    const afterFlow = computeCourseFlowSummary(
      flowBlocks,
      customVersion.blocks,
      new Set(['blk-s-intro']),
    );
    assert.equal(afterFlow.steps[2].status === 'locked', false);

    const afterAgenda = materializeDailyAgenda({
      clientId: 'client-sleep',
      dateISO: '2026-12-02',
      programs: [program],
      versions: [customVersion],
      enrollments: [enrollment],
      overrides: [],
      logs: [introCompletedLog],
    });
    assert.equal(
      afterAgenda.pinnedBriefings.some((b) => b.block.id === 'blk-s-intro'),
      false,
      'Completed peptide_intro tucks out of pinned briefings',
    );
    assert.equal(
      afterAgenda.windows.some((w) => w.items.some((i) => i.block.id === 'blk-s-proto')),
      true,
      'Unlocked peptide protocol must now appear in Today windows',
    );
  });

  it('9. Validates the full Basic Metabolic seed and isolates per-client custom movement plans (gym vs walk)', () => {
    const metVersion = SEED_PROGRAM_VERSIONS.find((v) => v.id === 'ver-metabolic-v1');
    if (!metVersion) {
      throw new Error('ver-metabolic-v1 must exist in SEED_PROGRAM_VERSIONS');
    }

    for (const blk of metVersion.blocks) {
      const check = validateProgramBlock(blk);
      assert.equal(check.ok, true, `Block ${blk.id} failed validation`);
    }

    const tabs = resolveProgramTabs(metVersion);
    assert.deepEqual(
      tabs.map((t) => t.title),
      ['Reset Flow', 'Meal Plan', 'Movement', 'Videos & Guides', 'Progress'],
    );

    // Ensure rich coverage of all requested block types
    assert.ok(metVersion.blocks.some((b) => b.blockType === 'video_briefing'));
    assert.ok(metVersion.blocks.some((b) => b.blockType === 'resource_guide'));
    assert.ok(metVersion.blocks.some((b) => b.blockType === 'meal_prep_nutrition'));
    assert.ok(
      metVersion.blocks.some(
        (b) => b.blockType === 'daily_lifestyle_task' && b.payload.habitCategory === 'movement',
      ),
    );
    assert.ok(metVersion.blocks.some((b) => b.blockType === 'medication_protocol'));
    assert.ok(metVersion.blocks.some((b) => b.blockType === 'nurse_or_lab_milestone'));

    // Per-client custom movement override: Client A switches gym block to Daily Walk, Client B keeps Gym Strength
    const metProg = makeBaseProgram('prog-metabolic-reset', 'Metabolic Reset & Lean Vitality', metVersion.id);
    const enrWalkClient: ProgramEnrollment = {
      id: 'enr-walk-client',
      clientId: 'client-walk',
      programId: metProg.id,
      programVersionId: metVersion.id,
      status: 'active',
      startDate: '2026-12-01',
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };
    const enrGymClient: ProgramEnrollment = {
      ...enrWalkClient,
      id: 'enr-gym-client',
      clientId: 'client-gym',
    };

    const walkOverride: EnrollmentBlockOverride = {
      id: 'ov-walk-only',
      enrollmentId: enrWalkClient.id,
      blockId: 'blk-met-gym-plan',
      action: 'modify',
      overrideTitle: 'Custom Movement: Daily Brisk Walk',
      overrideSchedule: { recurrence: 'daily', weekdays: undefined },
      overridePayload: { durationMin: 30, cue: '30-min outdoor brisk walk' },
      reason: 'Client prefers daily walking over gym',
      createdBy: 'client',
    };

    // 2026-12-08 is a Tuesday (weekday 2) — default Gym is Mon/Wed/Fri (1,3,5), Walk override is daily
    const walkAgendaTue = materializeDailyAgenda({
      clientId: 'client-walk',
      dateISO: '2026-12-08',
      programs: [metProg],
      versions: [metVersion],
      enrollments: [enrWalkClient, enrGymClient],
      overrides: [walkOverride],
      logs: [],
    });
    const gymAgendaTue = materializeDailyAgenda({
      clientId: 'client-gym',
      dateISO: '2026-12-08',
      programs: [metProg],
      versions: [metVersion],
      enrollments: [enrWalkClient, enrGymClient],
      overrides: [walkOverride],
      logs: [],
    });

    const walkItem = walkAgendaTue.items.find((i) => i.block.id === 'blk-met-gym-plan');
    if (!walkItem) {
      throw new Error('Daily Walk override must appear on Tuesday');
    }
    assert.equal(walkItem.block.title, 'Custom Movement: Daily Brisk Walk');
    assert.equal((walkItem.block.payload as DailyLifestyleTaskPayload).durationMin, 30);

    const gymItem = gymAgendaTue.items.find((i) => i.block.id === 'blk-met-gym-plan');
    assert.equal(gymItem, undefined, 'Default Mon/Wed/Fri Gym block must not appear on Tuesday for other clients');
  });
});
