import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SEED_QUALIFICATION_FLOWS } from '@/data/qualificationSeed';
import {
  buildQualificationShareUrl,
  computeBmi,
  computeProjectedWeightTimeline,
  evaluateQualificationSubmission,
  getBmiCategory,
  getVisibleSteps,
  isStepAnswered,
  resolveQualificationFlowForProgram,
} from '@/engine/qualificationEngine';
import type { QualificationAnswerValue } from '@/types/qualification';

describe('qualificationEngine', () => {
  const glp1Flow = SEED_QUALIFICATION_FLOWS.find((f) => f.id === 'flow-glp1-weight-loss')!;

  it('computes BMI and clinical categories accurately', () => {
    assert.equal(computeBmi(175, 85), 27.8);
    assert.equal(getBmiCategory(17.5), 'Underweight');
    assert.equal(getBmiCategory(22.4), 'Healthy Weight');
    assert.equal(getBmiCategory(27.8), 'Overweight');
    assert.equal(getBmiCategory(31.2), 'Obesity Class I');
    assert.equal(getBmiCategory(37.0), 'Obesity Class II+');
  });

  it('projects a gradual 12-week clinician-guided weight timeline', () => {
    const timeline = computeProjectedWeightTimeline(95, 80, 12);
    assert.equal(timeline.length, 4);
    assert.equal(timeline[0].weightKg, 95);
    assert.ok(timeline[3].weightKg < timeline[1].weightKg);
    assert.ok(timeline[3].weightKg >= 80);
  });

  it('dynamically branches steps based on prior answers and biometrics', () => {
    // Initially: biometrics not entered -> bmi_projection hidden; prior-use not 'yes' -> prior-dose-details hidden
    const baseVisible = getVisibleSteps(glp1Flow, {});
    assert.equal(baseVisible.some((s) => s.id === 'glp1-bmi-projection'), false);
    assert.equal(baseVisible.some((s) => s.id === 'glp1-prior-dose-details'), false);

    // After entering biometrics and answering Yes to prior GLP-1 use
    const answers: Record<string, QualificationAnswerValue> = {
      'glp1-biometrics': { unitSystem: 'metric', heightCm: 170, weightKg: 88, targetWeightKg: 74 },
      'glp1-prior-use': { choice: 'yes' },
    };
    const expandedVisible = getVisibleSteps(glp1Flow, answers);
    assert.equal(expandedVisible.some((s) => s.id === 'glp1-bmi-projection'), true);
    assert.equal(expandedVisible.some((s) => s.id === 'glp1-prior-dose-details'), true);
  });

  it('evaluates eligibility, safety flags, and legacy IntakeSubmission bridge', () => {
    const answers: Record<string, QualificationAnswerValue> = {
      'glp1-goal-range': 'lose-8-20',
      'glp1-motivations': ['quiet-food-noise', 'steady-energy'],
      'glp1-biometrics': { unitSystem: 'metric', heightCm: 172, weightKg: 90, targetWeightKg: 75 },
      'glp1-prior-use': { choice: 'no' },
      'glp1-contraindications': ['mtc-men2'],
      'glp1-meds-allergies': 'Levothyroxine 50mcg',
      'glp1-delivery-style': 'rn-kickoff-then-self',
      'glp1-contact': {
        fullName: 'Camille Reyes',
        email: 'camille@example.com',
        phone: '+63 917 555 0199',
        location: 'BGC, Taguig',
        occupation: 'Founder',
        preferHomeNurse: true,
      },
      'glp1-consent': true,
    };

    const result = evaluateQualificationSubmission({
      flow: glp1Flow,
      answers,
      inviteToken: 'NL-GLP1-TEST',
    });

    assert.equal(result.structured.eligibilityResult, 'ineligible');
    assert.equal(result.structured.clinicalFlags.length, 1);
    assert.equal(result.structured.clinicalFlags[0].severity, 'disqualify');
    assert.equal(result.structured.biometrics?.bmi, 30.4);
    assert.equal(result.legacyBridge.currentMedications, 'Levothyroxine 50mcg');
    assert.ok(result.legacyBridge.primaryGoals.includes('Lose 8–20 kg (16–45 lbs)'));
    assert.equal(result.contact.fullName, 'Camille Reyes');
  });

  it('evaluates clean qualified submissions with zero flags', () => {
    const answers: Record<string, QualificationAnswerValue> = {
      'glp1-goal-range': 'lose-1-7',
      'glp1-motivations': ['steady-energy'],
      'glp1-biometrics': { unitSystem: 'metric', heightCm: 178, weightKg: 82, targetWeightKg: 75 },
      'glp1-prior-use': { choice: 'no' },
      'glp1-contraindications': ['none-apply'],
      'glp1-meds-allergies': 'None',
      'glp1-delivery-style': 'self-guided',
      'glp1-contact': {
        fullName: 'Daniel Cruz',
        email: 'daniel@example.com',
        phone: '',
        location: 'Makati',
        occupation: 'Executive',
        preferHomeNurse: false,
      },
      'glp1-consent': true,
    };

    const result = evaluateQualificationSubmission({
      flow: glp1Flow,
      answers,
    });

    assert.equal(result.structured.eligibilityResult, 'qualified');
    assert.equal(result.structured.clinicalFlags.length, 0);
    assert.equal(result.structured.recommendedProgramId, 'prog-core-foundation');
  });

  it('validates required step completion and formats share URLs', () => {
    const contactStep = glp1Flow.steps.find((s) => s.type === 'contact_capture')!;
    assert.equal(
      isStepAnswered(contactStep, {
        fullName: '',
        email: 'a@b.com',
        phone: '',
        location: '',
        occupation: '',
        preferHomeNurse: true,
      }),
      false,
    );
    assert.equal(
      isStepAnswered(contactStep, {
        fullName: 'Alex Tan',
        email: 'alex@tan.co',
        phone: '',
        location: '',
        occupation: '',
        preferHomeNurse: true,
      }),
      true,
    );

    assert.equal(
      buildQualificationShareUrl('NL-GLP1-VIP'),
      'https://novalife.concierge/qualify/NL-GLP1-VIP',
    );
    assert.equal(
      buildQualificationShareUrl('NL-GLP1-VIP', 'https://app.novalife.io/'),
      'https://app.novalife.io/qualify/NL-GLP1-VIP',
    );
  });

  it('resolves the required qualification flow for a program in priority order', () => {
    // 1. Explicit qualificationFlowId takes priority
    const explicit = resolveQualificationFlowForProgram(
      { id: 'prog-joint-longevity', qualificationFlowId: 'flow-sleep-longevity' },
      SEED_QUALIFICATION_FLOWS,
    );
    assert.equal(explicit?.id, 'flow-sleep-longevity');

    // 2. Falls back to flow linked to the program
    const linked = resolveQualificationFlowForProgram(
      { id: 'prog-sleep-baseline' },
      SEED_QUALIFICATION_FLOWS,
    );
    assert.equal(linked?.id, 'flow-sleep-longevity');

    // 3. Falls back to first published flow when unlinked
    const fallback = resolveQualificationFlowForProgram(
      { id: 'prog-unlinked-custom' },
      SEED_QUALIFICATION_FLOWS,
    );
    assert.equal(fallback?.id, SEED_QUALIFICATION_FLOWS[0].id);

    // 4. Returns undefined when no flows exist
    assert.equal(
      resolveQualificationFlowForProgram({ id: 'prog-any' }, []),
      undefined,
    );
  });
});
