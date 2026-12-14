import type {
  AnsweredStepSummary,
  BiometricsAnswer,
  ClinicalSafetyFlag,
  ComputedBiometrics,
  ContactCaptureAnswer,
  EligibilityOutcome,
  QualificationAnswerValue,
  QualificationFlow,
  QualificationStep,
  StepCondition,
  StructuredQualificationResult,
  YesNoAnswer,
} from '@/types/qualification';

export interface ProjectedWeightPoint {
  week: number;
  label: string;
  weightKg: number;
}

export function isBiometricsAnswer(val: unknown): val is BiometricsAnswer {
  return (
    typeof val === 'object' &&
    val !== null &&
    'heightCm' in val &&
    'weightKg' in val &&
    typeof (val as BiometricsAnswer).heightCm === 'number' &&
    typeof (val as BiometricsAnswer).weightKg === 'number'
  );
}

export function isContactAnswer(val: unknown): val is ContactCaptureAnswer {
  return (
    typeof val === 'object' &&
    val !== null &&
    'fullName' in val &&
    'email' in val &&
    typeof (val as ContactCaptureAnswer).fullName === 'string'
  );
}

export function isYesNoAnswer(val: unknown): val is YesNoAnswer {
  return (
    typeof val === 'object' &&
    val !== null &&
    'choice' in val &&
    ((val as YesNoAnswer).choice === 'yes' || (val as YesNoAnswer).choice === 'no')
  );
}

export function computeBmi(heightCm: number, weightKg: number): number {
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg) || heightCm <= 50 || weightKg <= 20) {
    return 0;
  }
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function getBmiCategory(
  bmi: number,
): ComputedBiometrics['bmiCategory'] {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Healthy Weight';
  if (bmi < 30) return 'Overweight';
  if (bmi < 35) return 'Obesity Class I';
  return 'Obesity Class II+';
}

export function extractBiometrics(
  flow: QualificationFlow,
  answers: Record<string, QualificationAnswerValue>,
): ComputedBiometrics | undefined {
  const bioStep = flow.steps.find((s) => s.type === 'biometrics');
  if (!bioStep) return undefined;
  const raw = answers[bioStep.id];
  if (!isBiometricsAnswer(raw)) return undefined;
  const bmi = computeBmi(raw.heightCm, raw.weightKg);
  if (bmi <= 0) return undefined;
  return {
    heightCm: raw.heightCm,
    weightKg: raw.weightKg,
    targetWeightKg: raw.targetWeightKg,
    bmi,
    bmiCategory: getBmiCategory(bmi),
    unitSystem: raw.unitSystem,
  };
}

/**
 * Computes a realistic, non-linear 12-week clinician-guided weight projection curve
 * (modeled on gradual metabolic adaptation — never promising extreme unsafe drops).
 */
export function computeProjectedWeightTimeline(
  currentWeightKg: number,
  targetWeightKg?: number,
  weeks = 12,
): ProjectedWeightPoint[] {
  const safeCurrent = Math.max(40, currentWeightKg);
  // Default clinical projection: ~10-12% body weight reduction over 12 weeks, capped gently by user's target
  const conservative12WkDrop = safeCurrent * 0.11;
  const desiredDrop =
    targetWeightKg && targetWeightKg < safeCurrent
      ? Math.min(safeCurrent - targetWeightKg, safeCurrent * 0.14)
      : conservative12WkDrop;

  const checkpoints = [0, 4, 8, weeks];
  return checkpoints.map((wk) => {
    const t = wk / weeks;
    // Ease-out curve: steady start + smooth clinical tapering
    const progress = 1 - Math.pow(1 - t, 1.35);
    const weightKg = Math.round((safeCurrent - desiredDrop * progress) * 10) / 10;
    return {
      week: wk,
      label: wk === 0 ? 'Today' : `Wk ${wk}`,
      weightKg,
    };
  });
}

export function evaluateStepCondition(
  condition: StepCondition | undefined,
  answers: Record<string, QualificationAnswerValue>,
  biometrics?: ComputedBiometrics,
): boolean {
  if (!condition) return true;

  if (condition.operator === 'bmi_gte') {
    if (!biometrics) return false;
    return biometrics.bmi >= Number(condition.value);
  }
  if (condition.operator === 'bmi_lt') {
    if (!biometrics) return false;
    return biometrics.bmi < Number(condition.value);
  }

  const raw = answers[condition.stepId];
  if (raw === undefined || raw === null) return false;

  const target = String(condition.value);

  if (isYesNoAnswer(raw)) {
    if (condition.operator === 'equals') return raw.choice === target;
    if (condition.operator === 'not_equals') return raw.choice !== target;
    return false;
  }

  if (Array.isArray(raw)) {
    if (condition.operator === 'includes') return raw.includes(target);
    if (condition.operator === 'not_includes') return !raw.includes(target);
    if (condition.operator === 'equals') return raw.length === 1 && raw[0] === target;
    if (condition.operator === 'not_equals') return !raw.includes(target);
    return false;
  }

  const normalized = String(raw);
  if (condition.operator === 'equals') return normalized === target;
  if (condition.operator === 'not_equals') return normalized !== target;
  if (condition.operator === 'includes') return normalized.includes(target);
  if (condition.operator === 'not_includes') return !normalized.includes(target);
  return true;
}

export function getVisibleSteps(
  flow: QualificationFlow,
  answers: Record<string, QualificationAnswerValue>,
): QualificationStep[] {
  const biometrics = extractBiometrics(flow, answers);
  return flow.steps.filter((step) => {
    // Skip bmi_projection if biometrics hasn't been entered yet
    if (step.type === 'bmi_projection' && !biometrics) {
      return false;
    }
    return evaluateStepCondition(step.showIf, answers, biometrics);
  });
}

export function isStepAnswered(
  step: QualificationStep,
  answer: QualificationAnswerValue | undefined,
): boolean {
  if (!step.required) return true;
  if (step.type === 'interstitial' || step.type === 'bmi_projection') return true;

  switch (step.type) {
    case 'single_choice':
      return typeof answer === 'string' && answer.trim().length > 0;
    case 'multi_choice':
      return Array.isArray(answer) && answer.length > 0;
    case 'yes_no':
      return isYesNoAnswer(answer);
    case 'scale_rating':
      return typeof answer === 'number' && Number.isFinite(answer);
    case 'text_input':
      return typeof answer === 'string' && answer.trim().length > 0;
    case 'biometrics':
      return isBiometricsAnswer(answer) && computeBmi(answer.heightCm, answer.weightKg) > 0;
    case 'contact_capture':
      return (
        isContactAnswer(answer) &&
        answer.fullName.trim().length > 0 &&
        answer.email.trim().length > 0
      );
    case 'consent_review':
      return answer === true;
    default:
      return true;
  }
}

export function formatStepAnswerDisplay(
  step: QualificationStep,
  answer: QualificationAnswerValue | undefined,
): string {
  if (answer === undefined || answer === null) return 'Not provided';

  switch (step.type) {
    case 'single_choice': {
      const opt = step.options?.find((o) => o.id === answer || o.label === answer);
      return opt?.label ?? String(answer);
    }
    case 'multi_choice': {
      if (!Array.isArray(answer) || answer.length === 0) return 'None selected';
      return answer
        .map((id) => step.options?.find((o) => o.id === id || o.label === id)?.label ?? id)
        .join(', ');
    }
    case 'yes_no': {
      if (!isYesNoAnswer(answer)) return String(answer);
      const base =
        answer.choice === 'yes'
          ? (step.yesNoConfig?.yesLabel ?? 'Yes')
          : (step.yesNoConfig?.noLabel ?? 'No');
      return answer.detail?.trim() ? `${base} — ${answer.detail.trim()}` : base;
    }
    case 'biometrics': {
      if (!isBiometricsAnswer(answer)) return 'Not provided';
      const bmi = computeBmi(answer.heightCm, answer.weightKg);
      if (answer.unitSystem === 'imperial') {
        const totalInches = Math.round(answer.heightCm / 2.54);
        const feet = Math.floor(totalInches / 12);
        const inches = totalInches % 12;
        const lbs = Math.round(answer.weightKg * 2.20462);
        const targetStr = answer.targetWeightKg
          ? ` → Goal ${Math.round(answer.targetWeightKg * 2.20462)} lbs`
          : '';
        return `${feet}'${inches}" · ${lbs} lbs${targetStr} (BMI ${bmi})`;
      }
      const targetStr = answer.targetWeightKg ? ` → Goal ${Math.round(answer.targetWeightKg)} kg` : '';
      return `${Math.round(answer.heightCm)} cm · ${Math.round(answer.weightKg)} kg${targetStr} (BMI ${bmi})`;
    }
    case 'scale_rating': {
      const max = step.scaleConfig?.max ?? 5;
      return `${answer} / ${max}`;
    }
    case 'text_input':
      return typeof answer === 'string' && answer.trim() ? answer.trim() : 'None';
    case 'contact_capture':
      return isContactAnswer(answer) ? `${answer.fullName} · ${answer.email}` : 'Provided';
    case 'consent_review':
      return answer === true ? 'Confirmed & signed electronically' : 'Pending';
    default:
      return '';
  }
}

export interface EvaluatedQualificationBundle {
  structured: StructuredQualificationResult;
  contact: ContactCaptureAnswer;
  legacyBridge: {
    primaryGoals: string[];
    scheduleStyle: string;
    allergies: string;
    currentMedications: string;
    preferHomeNurse: boolean;
    notes: string;
  };
}

export function evaluateQualificationSubmission(params: {
  flow: QualificationFlow;
  answers: Record<string, QualificationAnswerValue>;
  inviteToken?: string;
  programOverrideId?: string;
}): EvaluatedQualificationBundle {
  const { flow, answers, inviteToken, programOverrideId } = params;
  const visibleSteps = getVisibleSteps(flow, answers);
  const biometrics = extractBiometrics(flow, answers);

  const clinicalFlags: ClinicalSafetyFlag[] = [];
  const answeredSummary: AnsweredStepSummary[] = [];
  let recommendedProgramId: string | undefined = programOverrideId ?? flow.defaultRecommendedProgramId;

  const primaryGoals: string[] = [];
  let scheduleStyle = '';
  let allergies = 'None reported';
  let currentMedications = 'None reported';
  let notes = '';

  let contact: ContactCaptureAnswer = {
    fullName: '',
    email: '',
    phone: '',
    location: '',
    occupation: '',
    preferHomeNurse: true,
  };

  for (const step of visibleSteps) {
    const answer = answers[step.id];

    if (step.type === 'contact_capture' && isContactAnswer(answer)) {
      contact = answer;
      continue;
    }

    if (step.type === 'interstitial' || step.type === 'bmi_projection') {
      continue;
    }

    let stepFlagSeverity: 'review' | 'disqualify' | undefined;
    let stepFlagReason: string | undefined;

    if (step.type === 'single_choice' && typeof answer === 'string') {
      const chosen = step.options?.find((o) => o.id === answer || o.label === answer);
      if (chosen) {
        if (chosen.recommendProgramId && !programOverrideId) {
          recommendedProgramId = chosen.recommendProgramId;
        }
        if (chosen.flagSeverity && chosen.flagSeverity !== 'none') {
          stepFlagSeverity = chosen.flagSeverity;
          stepFlagReason = chosen.flagReason || `${chosen.label} flagged for clinical review`;
          clinicalFlags.push({
            severity: chosen.flagSeverity,
            reason: stepFlagReason,
            stepId: step.id,
            stepTitle: step.title,
          });
        }
        if (step.mapsToField === 'primaryGoals') {
          primaryGoals.push(chosen.label);
        } else if (step.mapsToField === 'scheduleStyle') {
          scheduleStyle = chosen.label;
        }
      }
    }

    if (step.type === 'multi_choice' && Array.isArray(answer)) {
      const chosenOptions = (step.options ?? []).filter(
        (o) => answer.includes(o.id) || answer.includes(o.label),
      );
      for (const opt of chosenOptions) {
        if (opt.recommendProgramId && !programOverrideId) {
          recommendedProgramId = opt.recommendProgramId;
        }
        if (opt.flagSeverity && opt.flagSeverity !== 'none') {
          const reason = opt.flagReason || `${opt.label} requires clinician clearance`;
          if (!stepFlagSeverity || opt.flagSeverity === 'disqualify') {
            stepFlagSeverity = opt.flagSeverity;
            stepFlagReason = reason;
          }
          clinicalFlags.push({
            severity: opt.flagSeverity,
            reason,
            stepId: step.id,
            stepTitle: step.title,
          });
        }
        if (step.mapsToField === 'primaryGoals' && !opt.isExclusive) {
          primaryGoals.push(opt.label);
        }
      }
    }

    if (step.type === 'yes_no' && isYesNoAnswer(answer) && answer.choice === 'yes') {
      const sev = step.yesNoConfig?.yesFlagSeverity;
      if (sev && sev !== 'none') {
        stepFlagSeverity = sev;
        stepFlagReason = step.yesNoConfig?.yesFlagReason || `Answered Yes to "${step.title}"`;
        clinicalFlags.push({
          severity: sev,
          reason: stepFlagReason,
          stepId: step.id,
          stepTitle: step.title,
        });
      }
    }

    if (step.type === 'text_input' && typeof answer === 'string') {
      const trimmed = answer.trim();
      if (step.mapsToField === 'allergies' || step.textConfig?.fieldRole === 'allergies') {
        allergies = trimmed || 'None reported';
      } else if (
        step.mapsToField === 'currentMedications' ||
        step.textConfig?.fieldRole === 'medications'
      ) {
        currentMedications = trimmed || 'None reported';
      } else if (step.mapsToField === 'scheduleStyle' || step.textConfig?.fieldRole === 'schedule') {
        scheduleStyle = trimmed;
      } else if (step.mapsToField === 'notes' || step.textConfig?.fieldRole === 'notes') {
        notes = trimmed;
      }
    }

    const displayValue = formatStepAnswerDisplay(step, answer);
    answeredSummary.push({
      stepId: step.id,
      section: step.sectionLabel,
      question: step.title,
      displayValue,
      flagged: stepFlagSeverity,
      flagReason: stepFlagReason,
    });
  }

  let eligibilityResult: EligibilityOutcome = 'qualified';
  if (clinicalFlags.some((f) => f.severity === 'disqualify')) {
    eligibilityResult = 'ineligible';
  } else if (clinicalFlags.length > 0) {
    eligibilityResult = 'needs_review';
  }

  return {
    structured: {
      flowId: flow.id,
      flowTitle: flow.title,
      inviteToken,
      answers,
      answeredSummary,
      biometrics,
      eligibilityResult,
      clinicalFlags,
      recommendedProgramId,
    },
    contact,
    legacyBridge: {
      primaryGoals: primaryGoals.length > 0 ? primaryGoals : [flow.title],
      scheduleStyle: scheduleStyle || `${flow.title} intake`,
      allergies,
      currentMedications,
      preferHomeNurse: contact.preferHomeNurse,
      notes,
    },
  };
}

export function generateInviteToken(flowSlug: string): string {
  const prefix = flowSlug
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 4) || 'NOVA';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `NL-${prefix}-${rand}`;
}

export function slugifyFlowTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || `flow-${Date.now().toString(36)}`
  );
}

export function buildQualificationShareUrl(tokenOrSlug: string, webOrigin?: string): string {
  const clean = encodeURIComponent(tokenOrSlug.trim());
  if (webOrigin && /^https?:\/\//i.test(webOrigin)) {
    return `${webOrigin.replace(/\/+$/, '')}/qualify/${clean}`;
  }
  return `https://novalife.concierge/qualify/${clean}`;
}

export function interpolateTemplateCopy(
  text: string,
  context: { firstName?: string; goal?: string; bmi?: number },
): string {
  return text
    .replace(/\{\{firstName\}\}/g, context.firstName || 'there')
    .replace(/\{\{goal\}\}/g, context.goal || 'your health goals')
    .replace(/\{\{bmi\}\}/g, context.bmi ? String(context.bmi) : '—');
}

/**
 * Resolves the qualification flow required for a program.
 * Precedence:
 * 1. Explicit `program.qualificationFlowId` (if present in `flows`)
 * 2. Published flow with `linkedProgramIds` containing `program.id` or `defaultRecommendedProgramId === program.id`
 * 3. First published flow
 * 4. First flow of any status (fallback)
 */
export function resolveQualificationFlowForProgram(
  program: { id: string; qualificationFlowId?: string },
  flows: QualificationFlow[],
): QualificationFlow | undefined {
  if (flows.length === 0) return undefined;

  if (program.qualificationFlowId) {
    const explicit = flows.find((f) => f.id === program.qualificationFlowId);
    if (explicit) return explicit;
  }

  const published = flows.filter((f) => f.status === 'published');
  const pool = published.length > 0 ? published : flows;

  const linked = pool.find(
    (f) =>
      f.linkedProgramIds.includes(program.id) ||
      f.defaultRecommendedProgramId === program.id,
  );
  if (linked) return linked;

  return pool[0];
}
