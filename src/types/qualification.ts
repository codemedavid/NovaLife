export type QualificationCategory =
  | 'glp1_weight_loss'
  | 'peptides'
  | 'longevity'
  | 'hormone_optimization'
  | 'sleep_recovery'
  | 'general';

export type QualificationFlowStatus = 'draft' | 'published' | 'archived';

export type QualificationStepType =
  | 'single_choice'
  | 'multi_choice'
  | 'yes_no'
  | 'biometrics'
  | 'bmi_projection'
  | 'interstitial'
  | 'scale_rating'
  | 'text_input'
  | 'contact_capture'
  | 'consent_review';

export type ClinicalFlagSeverity = 'none' | 'review' | 'disqualify';

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'includes'
  | 'not_includes'
  | 'bmi_gte'
  | 'bmi_lt';

export interface StepCondition {
  stepId: string;
  operator: ConditionOperator;
  value: string | number;
}

export interface QualificationOption {
  id: string;
  label: string;
  subtitle?: string;
  badge?: string;
  /** When true in multi_choice, selecting this clears all other selections (e.g. "None of the above") */
  isExclusive?: boolean;
  /** Triggers clinical safety warning or contraindication when selected */
  flagSeverity?: ClinicalFlagSeverity;
  flagReason?: string;
  /** Optional program ID to recommend if the user selects this option */
  recommendProgramId?: string;
}

export interface InterstitialContent {
  eyebrow?: string;
  statValue?: string;
  statLabel?: string;
  bullets?: string[];
  trustNote?: string;
}

export interface ScaleConfig {
  min: number;
  max: number;
  lowLabel: string;
  highLabel: string;
}

export interface TextInputConfig {
  placeholder?: string;
  multiline?: boolean;
  quickChips?: string[];
  fieldRole?: 'allergies' | 'medications' | 'schedule' | 'notes' | 'custom';
}

export interface BiometricsAnswer {
  unitSystem: 'metric' | 'imperial';
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
}

export interface ContactCaptureAnswer {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  occupation: string;
  preferHomeNurse: boolean;
  /** Optional account password captured during unauthenticated onboarding signup */
  password?: string;
}

export interface YesNoAnswer {
  choice: 'yes' | 'no';
  detail?: string;
}

export type QualificationAnswerValue =
  | string
  | string[]
  | number
  | boolean
  | BiometricsAnswer
  | ContactCaptureAnswer
  | YesNoAnswer;

export interface QualificationStep {
  id: string;
  type: QualificationStepType;
  /** Subtle uppercase phase label shown above question (e.g. "YOUR GOALS", "CLINICAL SAFETY") */
  sectionLabel?: string;
  /** Primary editorial serif question or interstitial headline */
  title: string;
  /** Concise single-sentence guidance below headline */
  subtitle?: string;
  /** Expandable Hims/Hers-style inline "Why we ask this" explanation */
  whyWeAsk?: string;
  /** Privacy / clinical reassurance microcopy near bottom */
  reassuranceNote?: string;
  required: boolean;
  /** For single_choice / yes_no: auto-advance smoothly after tap */
  autoAdvance?: boolean;
  /** Conditional display logic based on previous step answer or computed BMI */
  showIf?: StepCondition;
  /** Choice options for single_choice and multi_choice */
  options?: QualificationOption[];
  /** Yes/No clinical safety configuration */
  yesNoConfig?: {
    yesLabel?: string;
    noLabel?: string;
    yesFlagSeverity?: ClinicalFlagSeverity;
    yesFlagReason?: string;
    askDetailOnYes?: boolean;
    detailPlaceholder?: string;
  };
  /** Editorial interstitial block content */
  interstitial?: InterstitialContent;
  /** Scale configuration for scale_rating */
  scaleConfig?: ScaleConfig;
  /** Text input configuration for text_input */
  textConfig?: TextInputConfig;
  /** Optional map key for bridging to legacy IntakeSubmission fields */
  mapsToField?: 'primaryGoals' | 'scheduleStyle' | 'allergies' | 'currentMedications' | 'notes';
}

export interface QualificationFlow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: QualificationCategory;
  status: QualificationFlowStatus;
  estimatedMinutes: number;
  accentColor: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroBody: string;
  heroBadges: string[];
  linkedProgramIds: string[];
  linkedMedications: string[];
  defaultRecommendedProgramId?: string;
  disqualificationHeadline: string;
  disqualificationMessage: string;
  completionHeadline: string;
  completionBody: string;
  steps: QualificationStep[];
  createdAt: string;
  updatedAt: string;
}

export type QualificationInviteStatus = 'sent' | 'opened' | 'completed' | 'expired';

export interface QualificationInvite {
  id: string;
  token: string;
  flowId: string;
  programId?: string;
  recipientName?: string;
  recipientEmail?: string;
  recipientPhone?: string;
  personalNote?: string;
  status: QualificationInviteStatus;
  clientId?: string;
  createdAt: string;
  completedAt?: string;
}

export type EligibilityOutcome = 'qualified' | 'needs_review' | 'ineligible';

export interface ClinicalSafetyFlag {
  severity: 'review' | 'disqualify';
  reason: string;
  stepId: string;
  stepTitle: string;
}

export interface AnsweredStepSummary {
  stepId: string;
  section?: string;
  question: string;
  displayValue: string;
  flagged?: 'review' | 'disqualify';
  flagReason?: string;
}

export interface ComputedBiometrics {
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  bmi: number;
  bmiCategory: 'Underweight' | 'Healthy Weight' | 'Overweight' | 'Obesity Class I' | 'Obesity Class II+';
  unitSystem: 'metric' | 'imperial';
}

export interface StructuredQualificationResult {
  flowId: string;
  flowTitle: string;
  inviteToken?: string;
  answers: Record<string, QualificationAnswerValue>;
  answeredSummary: AnsweredStepSummary[];
  biometrics?: ComputedBiometrics;
  eligibilityResult: EligibilityOutcome;
  clinicalFlags: ClinicalSafetyFlag[];
  recommendedProgramId?: string;
}

export interface ProgramQualificationSubmission {
  programId: string;
  flowId: string;
  flowTitle: string;
  submittedAt: string;
  eligibilityResult: EligibilityOutcome;
  clinicalFlags: ClinicalSafetyFlag[];
  answeredSummary: AnsweredStepSummary[];
  biometrics?: ComputedBiometrics;
}

export const QUALIFICATION_CATEGORY_META: Record<
  QualificationCategory,
  { label: string; shortLabel: string }
> = {
  glp1_weight_loss: { label: 'GLP-1 & Weight Loss', shortLabel: 'Weight Loss' },
  peptides: { label: 'Peptide Therapy', shortLabel: 'Peptides' },
  longevity: { label: 'Longevity & Cellular', shortLabel: 'Longevity' },
  hormone_optimization: { label: 'Hormone Optimization', shortLabel: 'Hormones' },
  sleep_recovery: { label: 'Sleep & Recovery', shortLabel: 'Sleep' },
  general: { label: 'General Concierge', shortLabel: 'General' },
};

export const QUALIFICATION_STEP_TYPE_META: Record<
  QualificationStepType,
  { label: string; shortLabel: string; description: string }
> = {
  single_choice: {
    label: 'Single Choice Cards',
    shortLabel: 'Single Choice',
    description: 'Thumb-friendly full-width option cards with optional auto-advance & safety flags.',
  },
  multi_choice: {
    label: 'Multi-Select Checklist',
    shortLabel: 'Multi-Select',
    description: 'Select multiple goals, symptoms, or contraindications with optional "None of the above".',
  },
  yes_no: {
    label: 'Yes / No Clinical Screen',
    shortLabel: 'Yes / No',
    description: 'High-clarity binary safety check with optional follow-up detail box when Yes is selected.',
  },
  biometrics: {
    label: 'Biometrics (Height & Weight)',
    shortLabel: 'Biometrics',
    description: 'Height, current weight, and goal weight with metric/imperial toggle & live BMI.',
  },
  bmi_projection: {
    label: 'BMI Spectrum & Projection',
    shortLabel: 'BMI Chart',
    description: 'Hims/Hers & &you style educational BMI spectrum bar and 12-week projected outcome curve.',
  },
  interstitial: {
    label: 'Editorial Milestone / Proof',
    shortLabel: 'Interstitial',
    description: 'Calm reassurance screen between phases with clinical stat highlight and trust bullets.',
  },
  scale_rating: {
    label: 'Rating Scale (1–5 / 1–10)',
    shortLabel: 'Scale',
    description: 'Quick baseline rating for energy, sleep quality, stress, or appetite control.',
  },
  text_input: {
    label: 'Open Clinical Note',
    shortLabel: 'Text Input',
    description: 'Clean text response with optional 1-tap quick-fill chips like "None".',
  },
  contact_capture: {
    label: 'Client Contact & Preferences',
    shortLabel: 'Contact Info',
    description: 'Deferred name, email, phone, location, and mobile nurse preference (auto-prefills from invite).',
  },
  consent_review: {
    label: 'Telehealth Consent & Submit',
    shortLabel: 'Consent',
    description: 'Final medical accuracy and telehealth clinician review confirmation.',
  },
};
