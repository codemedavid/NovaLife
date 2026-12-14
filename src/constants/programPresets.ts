import type {
  AdministrationRoute,
  ProgramKind,
  ProgramPeptideBlueprint,
  ProgramProduct,
} from '@/types/domain';

export interface CompoundPreset {
  id: string;
  name: string;
  category: string;
  dosage: string;
  frequency: string;
  timing: string;
  route: AdministrationRoute;
  administeredBy: 'self' | 'nurse';
  instructions: string;
  tag: string;
}

export interface KitItemPreset {
  id: string;
  name: string;
  category: ProgramProduct['category'];
  cadence: string;
}

export interface ProgramBlueprintPreset {
  id: string;
  label: string;
  tagline: string;
  kind: Exclude<ProgramKind, 'custom'>;
  title: string;
  subtitle: string;
  targetAudience: string;
  durationWeeks: number;
  summary: string;
  includesNurseSupport: boolean;
  compoundIds: string[];
  kitIds: string[];
}

export const DURATION_PRESETS = [4, 8, 12, 16] as const;

export const AUDIENCE_PRESETS = [
  'Founders & Executives',
  'Metabolic & Weight',
  'Sleep & Recovery',
  'Active & Athletes',
  'New Clients',
] as const;

export const FREQUENCY_PRESETS = [
  'Daily (5 on / 2 off)',
  'Daily',
  '2× / week',
  'Once Weekly',
  '5 nights / week',
] as const;

export const TIMING_PRESETS = [
  'Morning · Fasted',
  'Morning · Pre-Work',
  'Evening · Pre-Bed',
  'Anytime',
] as const;

export const COMPOUND_PRESETS: CompoundPreset[] = [
  {
    id: 'bpc-157',
    name: 'BPC-157',
    category: 'Tissue & Gut Recovery',
    dosage: '250 mcg',
    frequency: 'Daily (5 on / 2 off)',
    timing: 'Morning · Fasted',
    route: 'SubQ Injection',
    administeredBy: 'self',
    instructions: 'Inject subcutaneously near the abdomen. Rotate injection sites daily.',
    tag: 'Recovery',
  },
  {
    id: 'nad-plus',
    name: 'NAD+ Clinical Protocol',
    category: 'Cellular Energy & Focus',
    dosage: '50 mg',
    frequency: '2× / week',
    timing: 'Morning · Pre-Work',
    route: 'SubQ Injection',
    administeredBy: 'nurse',
    instructions: 'Slow administration for maximum comfort. Available via mobile nurse visit.',
    tag: 'Energy',
  },
  {
    id: 'tirzepatide',
    name: 'Tirzepatide',
    category: 'Metabolic Optimization',
    dosage: '2.5 mg',
    frequency: 'Once Weekly',
    timing: 'Morning · Fasted',
    route: 'SubQ Injection',
    administeredBy: 'nurse',
    instructions: 'Consistent weekly cadence. Hydrate with electrolytes on injection day.',
    tag: 'Metabolic',
  },
  {
    id: 'cjc-ipa',
    name: 'CJC-1295 / Ipamorelin',
    category: 'Recovery & Sleep',
    dosage: '200 mcg',
    frequency: '5 nights / week',
    timing: 'Evening · Pre-Bed',
    route: 'SubQ Injection',
    administeredBy: 'self',
    instructions: 'Administer at least 90 minutes after your last meal before sleep.',
    tag: 'Sleep',
  },
  {
    id: 'tb-500',
    name: 'TB-500',
    category: 'Joint & Mobility',
    dosage: '2.5 mg',
    frequency: '2× / week',
    timing: 'Anytime',
    route: 'SubQ Injection',
    administeredBy: 'self',
    instructions: 'Pairs cleanly with BPC-157 for tendon, joint, and soft-tissue recovery.',
    tag: 'Mobility',
  },
  {
    id: 'sermorelin',
    name: 'Sermorelin',
    category: 'Sleep & Longevity',
    dosage: '200 mcg',
    frequency: '5 nights / week',
    timing: 'Evening · Pre-Bed',
    route: 'SubQ Injection',
    administeredBy: 'self',
    instructions: 'Take fasted before bed to support overnight restorative sleep.',
    tag: 'Longevity',
  },
  {
    id: 'ghk-cu',
    name: 'GHK-Cu',
    category: 'Skin & Cellular Repair',
    dosage: '1.5 mg',
    frequency: 'Daily (5 on / 2 off)',
    timing: 'Morning · Fasted',
    route: 'SubQ Injection',
    administeredBy: 'self',
    instructions: 'Supports collagen remodeling and systemic cellular repair.',
    tag: 'Repair',
  },
  {
    id: 'epitalon',
    name: 'Epitalon',
    category: 'Circadian & Longevity',
    dosage: '5 mg',
    frequency: 'Daily',
    timing: 'Evening · Pre-Bed',
    route: 'SubQ Injection',
    administeredBy: 'self',
    instructions: 'Short circadian reset cycle for deep sleep architecture and longevity.',
    tag: 'Circadian',
  },
];

export const KIT_ITEM_PRESETS: KitItemPreset[] = [
  {
    id: 'kit-travel',
    name: 'Insulated Cold-Chain Travel Kit',
    category: 'Concierge Kit',
    cadence: 'Included at onboarding',
  },
  {
    id: 'kit-electrolytes',
    name: 'NovaLife Daily Electrolytes',
    category: 'Supplement',
    cadence: '1 packet every morning',
  },
  {
    id: 'kit-labs',
    name: 'Comprehensive Biomarker Lab Panel',
    category: 'Lab Panel',
    cadence: 'Week 1 & final week',
  },
  {
    id: 'kit-magnesium',
    name: 'Magnesium Glycinate + L-Theanine',
    category: 'Supplement',
    cadence: '2 capsules 45 min pre-bed',
  },
  {
    id: 'kit-protein',
    name: 'Clean Protein & Amino Anchor',
    category: 'Supplement',
    cadence: 'Daily lean-mass support',
  },
  {
    id: 'kit-omega',
    name: 'Omega-3 EPA/DHA + CoQ10 Pack',
    category: 'Supplement',
    cadence: 'Daily with first meal',
  },
];

export const PROGRAM_BLUEPRINTS: ProgramBlueprintPreset[] = [
  {
    id: 'bp-exec-energy',
    label: 'Executive Energy',
    tagline: '12 wks · NAD+ & BPC-157 · RN',
    kind: 'open_lifestyle',
    title: 'Executive Energy & Focus Protocol',
    subtitle: 'Sustained cognitive output and travel recovery for busy founders',
    targetAudience: 'Founders & Executives',
    durationWeeks: 12,
    summary:
      'Combines cellular energy peptides, optional home or office mobile nurse visits, and daily foundational supplements for sustained high-output weeks.',
    includesNurseSupport: true,
    compoundIds: ['nad-plus', 'bpc-157'],
    kitIds: ['kit-travel', 'kit-omega', 'kit-labs'],
  },
  {
    id: 'bp-metabolic',
    label: 'Metabolic Reset',
    tagline: '16 wks · Tirzepatide · RN',
    kind: 'basic_template',
    title: 'Metabolic Reset & Lean Vitality',
    subtitle: 'Clinically guided weekly titration with lean-mass support',
    targetAudience: 'Metabolic & Weight',
    durationWeeks: 16,
    summary:
      'Structured weekly metabolic titration paired with high-protein nutrition anchors, baseline biomarker labs, and concierge RN visits.',
    includesNurseSupport: true,
    compoundIds: ['tirzepatide'],
    kitIds: ['kit-protein', 'kit-electrolytes', 'kit-labs', 'kit-travel'],
  },
  {
    id: 'bp-sleep',
    label: 'Deep Sleep',
    tagline: '8 wks · CJC / Ipamorelin',
    kind: 'basic_template',
    title: 'Deep Sleep & Cellular Recovery',
    subtitle: 'Simple 2-minute evening routine for restorative sleep',
    targetAudience: 'Sleep & Recovery',
    durationWeeks: 8,
    summary:
      'Evening secretagogue protocol paired with targeted sleep micronutrients for deeper REM recovery and clear mornings.',
    includesNurseSupport: false,
    compoundIds: ['cjc-ipa'],
    kitIds: ['kit-magnesium', 'kit-travel'],
  },
  {
    id: 'bp-joint',
    label: 'Tissue & Joint',
    tagline: '8 wks · BPC-157 & TB-500',
    kind: 'open_lifestyle',
    title: 'Active Recovery & Joint Longevity',
    subtitle: 'Accelerated soft-tissue and mobility repair for active clients',
    targetAudience: 'Active & Athletes',
    durationWeeks: 8,
    summary:
      'Dual-peptide recovery stack designed to calm inflammation, accelerate joint recovery, and keep active clients moving pain-free.',
    includesNurseSupport: true,
    compoundIds: ['bpc-157', 'tb-500'],
    kitIds: ['kit-electrolytes', 'kit-travel'],
  },
];

export function presetToPeptideBlueprint(preset: CompoundPreset): ProgramPeptideBlueprint {
  return {
    name: preset.name,
    category: preset.category,
    dosage: preset.dosage,
    frequency: preset.frequency,
    timing: preset.timing,
    route: preset.route,
    administeredBy: preset.administeredBy,
    instructions: preset.instructions,
  };
}

export function presetToKitProduct(preset: KitItemPreset): ProgramProduct {
  return {
    id: `prod-${preset.id}-${Date.now().toString(36)}`,
    name: preset.name,
    category: preset.category,
    cadence: preset.cadence,
  };
}
