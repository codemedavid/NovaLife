import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  auditVersionIntegrity,
  buildBlockFromDraft,
  createDefaultBlockDraft,
  deleteBlockInVersion,
  deletePhaseSafely,
  deleteSectionSafely,
  deleteTabSafely,
  draftFromBlock,
  duplicateBlockInVersion,
  moveBlockInSection,
  moveBlockInTab,
  reorderSectionInTab,
  reorderTabInVersion,
  upsertBlockInVersion,
  upsertPhaseInVersion,
  upsertSectionInVersion,
  upsertTabInVersion,
} from '@/engine/programAuthoring';
import {
  addDaysISO,
  getBlocksForSection,
  getBlocksForTab,
  materializeDailyAgenda,
  resolveProgramTabs,
  resolveTabSections,
} from '@/engine/programEngine';
import type { ProgramTemplate } from '@/types/domain';
import {
  validateProgramBlock,
  type ProgramBlockType,
  type ProgramEnrollment,
  type ProgramVersion,
} from '@/types/programOs';

const ALL_BLOCK_TYPES: ProgramBlockType[] = [
  'medication_protocol',
  'peptide_intro',
  'video_briefing',
  'resource_guide',
  'meal_prep_nutrition',
  'daily_lifestyle_task',
  'structured_checkin_log',
  'nurse_or_lab_milestone',
];

function makeStarterVersion(): ProgramVersion {
  return {
    id: 'ver-draft-1',
    programId: 'prog-test',
    versionNumber: 1,
    status: 'draft',
    durationDays: 56,
    changelog: 'Initial draft',
    tabs: [
      {
        id: 'tab-flow',
        programVersionId: 'ver-draft-1',
        title: 'Course Flow',
        layout: 'flow',
        sortOrder: 1,
      },
      {
        id: 'tab-logs',
        programVersionId: 'ver-draft-1',
        title: 'Progress',
        layout: 'logs',
        sortOrder: 2,
      },
    ],
    phases: [
      {
        id: 'ph-1',
        programVersionId: 'ver-draft-1',
        phaseIndex: 1,
        title: 'Phase 1: Foundation',
        goal: 'Establish daily baseline',
        startDay: 1,
        endDay: 28,
      },
    ],
    blocks: [],
  };
}

function makeTemplate(versionId: string): ProgramTemplate {
  return {
    id: 'prog-test',
    title: 'Executive Metabolic Reset',
    subtitle: '8-week concierge protocol',
    category: 'Metabolic',
    coverAccent: '#1B3B2B',
    kind: 'open_lifestyle',
    status: 'published',
    latestVersionId: versionId,
    targetAudience: 'Founders & Executives',
    durationWeeks: 8,
    summary: 'Structured 8-week protocol',
    highlights: [],
    includesNurseSupport: true,
    peptides: [],
    products: [],
  };
}

describe('Program Studio Authoring Invariants', () => {
  it('1. Produces valid blocks for all 8 block types using ONLY essential fields (no Advanced drawer)', () => {
    let version = makeStarterVersion();
    const flowTab = version.tabs![0];
    const phase1 = version.phases[0];

    const ctx = {
      programVersionId: version.id,
      durationDays: version.durationDays,
      activeTab: flowTab,
      defaultPhase: phase1,
      fallbackTabId: flowTab.id,
    };

    ALL_BLOCK_TYPES.forEach((type, idx) => {
      const draft = createDefaultBlockDraft(type, ctx);

      // Simulate minimal essential input only (title or compoundName)
      if (type === 'medication_protocol' || type === 'peptide_intro') {
        draft.compoundName = type === 'medication_protocol' ? 'NAD+ SubQ' : 'BPC-157';
      } else {
        draft.title = `Essential ${type}`;
      }

      const built = buildBlockFromDraft(draft, { ...ctx, sortOrder: idx + 1 });
      assert.equal(built.ok, true, `Expected ${type} to build validly with essential fields only`);
      if (!built.ok) return;

      const validation = validateProgramBlock(built.block);
      assert.equal(validation.ok, true, `Expected ${type} to pass validateProgramBlock`);
      assert.equal(built.block.tabId, flowTab.id, 'Should inherit active tabId');
      assert.equal(built.block.phaseId, phase1.id, 'Should inherit default phaseId');
      assert.ok(built.block.subtitle.trim().length > 0, 'Should auto-generate a non-empty subtitle');

      // Round-trip hydration through draftFromBlock preserves validity
      const rehydrated = draftFromBlock(built.block, ctx);
      const rebuilt = buildBlockFromDraft(rehydrated, { ...ctx, sortOrder: built.block.sortOrder });
      assert.equal(rebuilt.ok, true, `Expected ${type} round-trip edit to remain valid`);

      version = upsertBlockInVersion(version, built.block);
    });

    const report = auditVersionIntegrity(version);
    assert.equal(report.ok, true, 'All authored blocks should pass version integrity audit');
    assert.equal(version.blocks.length, ALL_BLOCK_TYPES.length);
  });

  it('2. Materializes default-authored program cleanly on Day 1, mid-program, and final day', () => {
    let version = makeStarterVersion();
    version = upsertPhaseInVersion(version, {
      title: 'Phase 2: Optimization',
      goal: 'Sustain gains through week 8',
      startDay: 29,
      endDay: 56,
    });

    const flowTab = version.tabs![0];
    const ctx = {
      programVersionId: version.id,
      durationDays: version.durationDays,
      activeTab: flowTab,
      defaultPhase: { ...version.phases[0], endDay: 56 },
      fallbackTabId: flowTab.id,
    };

    const medDraft = createDefaultBlockDraft('medication_protocol', ctx);
    medDraft.compoundName = 'NAD+ SubQ';
    medDraft.dosage = '50 mg';
    const medRes = buildBlockFromDraft(medDraft, { ...ctx, sortOrder: 1 });
    assert.equal(medRes.ok, true);
    if (medRes.ok) version = upsertBlockInVersion(version, medRes.block);

    const videoDraft = createDefaultBlockDraft('video_briefing', ctx);
    videoDraft.title = 'Day 1 Welcome Briefing';
    const videoRes = buildBlockFromDraft(videoDraft, { ...ctx, sortOrder: 2 });
    assert.equal(videoRes.ok, true);
    if (videoRes.ok) version = upsertBlockInVersion(version, videoRes.block);

    const checkinDraft = createDefaultBlockDraft('structured_checkin_log', ctx);
    checkinDraft.title = 'Afternoon Energy';
    const checkinRes = buildBlockFromDraft(checkinDraft, { ...ctx, sortOrder: 3 });
    assert.equal(checkinRes.ok, true);
    if (checkinRes.ok) version = upsertBlockInVersion(version, checkinRes.block);

    const program = makeTemplate(version.id);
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

    const day1 = materializeDailyAgenda({
      clientId: 'client-1',
      dateISO: '2026-12-01',
      programs: [program],
      versions: [version],
      enrollments: [enrollment],
      overrides: [],
      logs: [],
    });
    const day15 = materializeDailyAgenda({
      clientId: 'client-1',
      dateISO: addDaysISO('2026-12-01', 14),
      programs: [program],
      versions: [version],
      enrollments: [enrollment],
      overrides: [],
      logs: [],
    });
    const day56 = materializeDailyAgenda({
      clientId: 'client-1',
      dateISO: addDaysISO('2026-12-01', 55),
      programs: [program],
      versions: [version],
      enrollments: [enrollment],
      overrides: [],
      logs: [],
    });

    // Day 1 includes daily med + daily check-in in items (2) + Day 1 video in pinnedBriefings (1)
    assert.equal(day1.items.length, 2);
    assert.equal(day1.pinnedBriefings.length, 1);
    // Day 15 includes daily med + daily check-in = 2 (Day 1 video is once_on_day)
    assert.equal(day15.items.length, 2);
    assert.equal(day15.pinnedBriefings.length, 0);
    // Day 56 includes daily med + daily check-in = 2
    assert.equal(day56.items.length, 2);
  });

  it('3. Cleans up references safely when duplicating, reordering, or deleting tabs, phases, and blocks', () => {
    let version = makeStarterVersion();
    const { version: vWithRes, tab: resourcesTab } = upsertTabInVersion(version, {
      title: 'Resources',
      layout: 'collection',
    });
    version = vWithRes;

    version = upsertPhaseInVersion(version, {
      title: 'Phase 2: Titration',
      goal: 'Step up cadence',
      startDay: 29,
      endDay: 56,
    });
    const phase2 = version.phases[1];

    const ctx = {
      programVersionId: version.id,
      durationDays: version.durationDays,
      activeTab: resourcesTab,
      defaultPhase: phase2,
      fallbackTabId: resourcesTab.id,
    };

    const first = createDefaultBlockDraft('resource_guide', ctx);
    first.title = 'Travel Storage Card';
    const r1 = buildBlockFromDraft(first, { ...ctx, sortOrder: 1 });
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    version = upsertBlockInVersion(version, r1.block);

    const dup = duplicateBlockInVersion(version, r1.block.id);
    assert.ok(dup);
    version = dup!.version;

    // Set prerequisite on duplicated block pointing to first block
    version = upsertBlockInVersion(version, {
      ...dup!.duplicated,
      schedule: { ...dup!.duplicated.schedule, prerequisiteBlockId: r1.block.id },
    });

    // Reorder inside tab & reorder tabs
    version = moveBlockInTab(version, resourcesTab, dup!.duplicated.id, -1);
    const effective = version.blocks.map((block) => ({ block, isOverridden: false }));
    const ordered = getBlocksForTab(version, effective, resourcesTab);
    assert.equal(ordered[0].block.id, dup!.duplicated.id);

    version = reorderTabInVersion(version, resourcesTab.id, -1);
    assert.equal(resolveProgramTabs(version)[1].id, resourcesTab.id);

    // Delete tab, phase, and prerequisite block — integrity audit must stay 100% clean
    const afterTabDel = deleteTabSafely(version, resourcesTab.id);
    assert.ok(afterTabDel);
    version = afterTabDel!.version;

    const afterPhaseDel = deletePhaseSafely(version, phase2.id);
    assert.ok(afterPhaseDel);
    version = afterPhaseDel!;

    version = deleteBlockInVersion(version, r1.block.id);

    const report = auditVersionIntegrity(version);
    assert.equal(report.ok, true);
    assert.equal(report.orphanedTabBlockIds.length, 0);
    assert.equal(report.orphanedSectionBlockIds.length, 0);
    assert.equal(report.orphanedPhaseBlockIds.length, 0);
    assert.equal(report.orphanedPrerequisiteBlockIds.length, 0);
  });

  it('4. Groups items into sections inside a tab, reorders cleanly, and never orphans items on section delete', () => {
    let version = makeStarterVersion();
    const flowTab = version.tabs![0];
    const phase1 = version.phases[0];

    // Add initial item before explicit sections exist
    const baseCtx = {
      programVersionId: version.id,
      durationDays: version.durationDays,
      activeTab: flowTab,
      defaultPhase: phase1,
      fallbackTabId: flowTab.id,
    };
    const b1Draft = createDefaultBlockDraft('video_briefing', baseCtx);
    b1Draft.title = 'Welcome Video';
    const b1Res = buildBlockFromDraft(b1Draft, { ...baseCtx, sortOrder: 1 });
    assert.equal(b1Res.ok, true);
    if (!b1Res.ok) return;
    version = upsertBlockInVersion(version, b1Res.block);

    // Adding a second section should materialize the first section for existing items
    const { version: v2, section: sec2 } = upsertSectionInVersion(version, {
      tabId: flowTab.id,
      title: 'Daily Protocol',
    });
    version = v2;
    const sections = resolveTabSections(version, flowTab);
    assert.equal(sections.length, 2);
    assert.equal(sections[1].id, sec2.id);

    // Add two items inside sec2
    const sec2Ctx = { ...baseCtx, activeSectionId: sec2.id };
    const m1 = createDefaultBlockDraft('medication_protocol', sec2Ctx);
    m1.compoundName = 'BPC-157';
    const m1Res = buildBlockFromDraft(m1, { ...sec2Ctx, sortOrder: 2 });
    const m2 = createDefaultBlockDraft('medication_protocol', sec2Ctx);
    m2.compoundName = 'TB-500';
    const m2Res = buildBlockFromDraft(m2, { ...sec2Ctx, sortOrder: 3 });
    assert.equal(m1Res.ok && m2Res.ok, true);
    if (!m1Res.ok || !m2Res.ok) return;
    version = upsertBlockInVersion(version, m1Res.block);
    version = upsertBlockInVersion(version, m2Res.block);

    // Reorder items inside sec2
    version = moveBlockInSection(version, flowTab, sec2, m2Res.block.id, -1);
    const effective = version.blocks.map((block) => ({ block, isOverridden: false }));
    const sec2Blocks = getBlocksForSection(version, effective, flowTab, sec2);
    assert.equal(sec2Blocks.length, 2);
    assert.equal(sec2Blocks[0].block.id, m2Res.block.id);

    // Reorder sections inside the tab
    version = reorderSectionInTab(version, flowTab.id, sec2.id, -1);
    assert.equal(resolveTabSections(version, flowTab)[0].id, sec2.id);

    // Delete sec2 — its items should safely migrate to the remaining section with zero orphans
    version = deleteSectionSafely(version, flowTab.id, sec2.id);
    const report = auditVersionIntegrity(version);
    assert.equal(report.ok, true);
    assert.equal(report.orphanedSectionBlockIds.length, 0);
    assert.equal(version.blocks.length, 3);
  });
});
