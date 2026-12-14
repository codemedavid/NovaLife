export type FocusIconKey =
  | 'energy'
  | 'sleep'
  | 'repair'
  | 'metabolic'
  | 'travel'
  | 'longevity';

export interface WelcomeFocusOption {
  /** Exact goal string shared with onboarding-intake.tsx for seamless prefill */
  intakeGoal: string;
  label: string;
  caption: string;
  icon: FocusIconKey;
}

export const WELCOME_FOCUS_OPTIONS: WelcomeFocusOption[] = [
  {
    intakeGoal: 'Executive Energy & Focus',
    label: 'Executive Energy & Focus',
    caption: 'Sustained daily clarity and drive',
    icon: 'energy',
  },
  {
    intakeGoal: 'Deep Sleep & Recovery',
    label: 'Deep Sleep & Recovery',
    caption: 'Restorative rest and overnight repair',
    icon: 'sleep',
  },
  {
    intakeGoal: 'Joint & Tissue Repair',
    label: 'Joint & Tissue Repair',
    caption: 'Targeted recovery protocols',
    icon: 'repair',
  },
  {
    intakeGoal: 'Metabolic Reset',
    label: 'Metabolic Reset',
    caption: 'Steady energy and metabolic balance',
    icon: 'metabolic',
  },
  {
    intakeGoal: 'Travel Resilience',
    label: 'Travel Resilience',
    caption: 'Circadian support across time zones',
    icon: 'travel',
  },
  {
    intakeGoal: 'Longevity & Anti-Aging',
    label: 'Longevity & Anti-Aging',
    caption: 'Long-term cellular health',
    icon: 'longevity',
  },
];
