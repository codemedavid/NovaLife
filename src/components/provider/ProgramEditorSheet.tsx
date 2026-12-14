import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Palette } from '@/constants/palette';
import {
  AUDIENCE_PRESETS,
  COMPOUND_PRESETS,
  DURATION_PRESETS,
  FREQUENCY_PRESETS,
  KIT_ITEM_PRESETS,
  PROGRAM_BLUEPRINTS,
  TIMING_PRESETS,
  presetToKitProduct,
  presetToPeptideBlueprint,
  type CompoundPreset,
  type KitItemPreset,
  type ProgramBlueprintPreset,
} from '@/constants/programPresets';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type {
  AdministrationRoute,
  ProgramKind,
  ProgramPeptideBlueprint,
  ProgramProduct,
  ProgramTemplate,
} from '@/types/domain';

interface ProgramEditorSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Pass an existing program to edit; omit/null to create new. */
  editingProgram?: ProgramTemplate | null;
  /** When creating a client-specific custom plan directly. */
  assignedClientId?: string;
  assignedClientName?: string;
  defaultKind?: ProgramKind;
  /** Optional callback invoked right after a new program is created. */
  onCreated?: (program: ProgramTemplate, options?: { openStudio?: boolean }) => void;
  /** Optional shortcut from Program Settings straight into Program Studio. */
  onOpenStudio?: (program: ProgramTemplate) => void;
}

type EditorStep = 'basics' | 'compounds' | 'launch';

const STEPS: { key: EditorStep; num: number; label: string }[] = [
  { key: 'basics', num: 1, label: 'Basics' },
  { key: 'compounds', num: 2, label: 'Compounds' },
  { key: 'launch', num: 3, label: 'Kit & Launch' },
];

const ROUTES: AdministrationRoute[] = ['SubQ Injection', 'IM Injection', 'Oral / Sublingual'];
const PRODUCT_CATEGORIES: ProgramProduct['category'][] = [
  'Peptide',
  'Supplement',
  'Lab Panel',
  'Concierge Kit',
];

function hapticTap() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function ProgramEditorSheet(props: ProgramEditorSheetProps) {
  if (!props.visible) return null;
  const formKey = props.editingProgram?.id ?? props.assignedClientId ?? props.defaultKind ?? 'new';
  return <ProgramEditorSheetContent key={formKey} {...props} />;
}

function ProgramEditorSheetContent({
  onClose,
  editingProgram,
  assignedClientId,
  assignedClientName,
  defaultKind = 'basic_template',
  onCreated,
  onOpenStudio,
}: ProgramEditorSheetProps) {
  const { state, createProgramTemplate, updateProgramTemplate } = useApp();

  const isCustomForClient = Boolean(assignedClientId) && !editingProgram;
  const isEditing = Boolean(editingProgram);

  const [step, setStep] = useState<EditorStep>('basics');
  const [activeBlueprintId, setActiveBlueprintId] = useState<string | null>(null);
  const [showExtraBasics, setShowExtraBasics] = useState(Boolean(editingProgram?.subtitle));
  const [customWeeksMode, setCustomWeeksMode] = useState(
    Boolean(editingProgram && !DURATION_PRESETS.includes(editingProgram.durationWeeks as 4 | 8 | 12 | 16)),
  );

  // Core program fields
  const [kind, setKind] = useState<ProgramKind>(
    editingProgram ? editingProgram.kind : isCustomForClient ? 'custom' : defaultKind,
  );
  const [title, setTitle] = useState(editingProgram?.title ?? '');
  const [subtitle, setSubtitle] = useState(
    editingProgram?.subtitle ??
      (assignedClientName ? `Tailored specifically for ${assignedClientName}` : ''),
  );
  const [targetAudience, setTargetAudience] = useState(
    editingProgram?.targetAudience ?? assignedClientName ?? 'Founders & Executives',
  );
  const [durationWeeks, setDurationWeeks] = useState(
    String(editingProgram?.durationWeeks ?? 8),
  );
  const [summary, setSummary] = useState(editingProgram?.summary ?? '');
  const [includesNurseSupport, setIncludesNurseSupport] = useState(
    editingProgram?.includesNurseSupport ?? true,
  );
  const [requiresQualification, setRequiresQualification] = useState(
    Boolean(editingProgram?.requiresQualification),
  );
  const [qualificationFlowId, setQualificationFlowId] = useState<string>(
    editingProgram?.qualificationFlowId ?? '',
  );

  const availableFlows = state.qualificationFlows.filter((f) => f.status !== 'archived');

  const [peptides, setPeptides] = useState<ProgramPeptideBlueprint[]>(() =>
    editingProgram ? editingProgram.peptides.map((p) => ({ ...p })) : [],
  );
  const [products, setProducts] = useState<ProgramProduct[]>(() =>
    editingProgram ? editingProgram.products.map((p) => ({ ...p })) : [],
  );

  // Inline compound edit state (tap any added compound to tweak its dose/cadence)
  const [editingPeptideIndex, setEditingPeptideIndex] = useState<number | null>(null);

  // Custom compound adder
  const [addingCustomPeptide, setAddingCustomPeptide] = useState(false);
  const [newPepName, setNewPepName] = useState('');
  const [newPepDosage, setNewPepDosage] = useState('250 mcg');
  const [newPepFreq, setNewPepFreq] = useState('Daily (5 on / 2 off)');
  const [newPepTiming, setNewPepTiming] = useState('Morning · Fasted');
  const [newPepRoute, setNewPepRoute] = useState<AdministrationRoute>('SubQ Injection');
  const [newPepAdmin, setNewPepAdmin] = useState<'self' | 'nurse'>('self');

  // Custom kit item adder
  const [addingCustomProduct, setAddingCustomProduct] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<ProgramProduct['category']>('Supplement');
  const [newProdCadence, setNewProdCadence] = useState('Daily companion support');

  const parsedWeeks = Math.max(1, Number.parseInt(durationWeeks, 10) || 8);

  const applyBlueprint = (bp: ProgramBlueprintPreset | null) => {
    hapticTap();
    if (!bp) {
      setActiveBlueprintId(null);
      setTitle('');
      setSubtitle(assignedClientName ? `Tailored specifically for ${assignedClientName}` : '');
      setTargetAudience(assignedClientName ?? 'Founders & Executives');
      setDurationWeeks('8');
      setCustomWeeksMode(false);
      setSummary('');
      setIncludesNurseSupport(true);
      setPeptides([]);
      setProducts([]);
      setEditingPeptideIndex(null);
      return;
    }

    setActiveBlueprintId(bp.id);
    if (!isCustomForClient) {
      setKind(bp.kind);
    }
    setTitle(assignedClientName ? `${bp.label} · ${assignedClientName.split(' ')[0]}` : bp.title);
    setSubtitle(
      assignedClientName ? `Tailored ${bp.label.toLowerCase()} plan for ${assignedClientName}` : bp.subtitle,
    );
    setTargetAudience(assignedClientName ?? bp.targetAudience);
    setDurationWeeks(String(bp.durationWeeks));
    setCustomWeeksMode(false);
    setSummary(bp.summary);
    setIncludesNurseSupport(bp.includesNurseSupport);

    const bpPeptides = bp.compoundIds
      .map((cid) => COMPOUND_PRESETS.find((c) => c.id === cid))
      .filter((c): c is CompoundPreset => Boolean(c))
      .map(presetToPeptideBlueprint);
    setPeptides(bpPeptides);

    const bpKit = bp.kitIds
      .map((kid) => KIT_ITEM_PRESETS.find((k) => k.id === kid))
      .filter((k): k is KitItemPreset => Boolean(k))
      .map(presetToKitProduct);
    setProducts(bpKit);
    setEditingPeptideIndex(null);
  };

  const toggleCompoundPreset = (preset: CompoundPreset) => {
    hapticTap();
    const existingIdx = peptides.findIndex(
      (p) => p.name.toLowerCase() === preset.name.toLowerCase(),
    );
    if (existingIdx >= 0) {
      setPeptides((prev) => prev.filter((_, i) => i !== existingIdx));
      if (editingPeptideIndex === existingIdx) {
        setEditingPeptideIndex(null);
      }
    } else {
      setPeptides((prev) => [...prev, presetToPeptideBlueprint(preset)]);
    }
  };

  const toggleKitPreset = (preset: KitItemPreset) => {
    hapticTap();
    const existingIdx = products.findIndex(
      (p) => p.name.toLowerCase() === preset.name.toLowerCase(),
    );
    if (existingIdx >= 0) {
      setProducts((prev) => prev.filter((_, i) => i !== existingIdx));
    } else {
      setProducts((prev) => [...prev, presetToKitProduct(preset)]);
    }
  };

  const updatePeptideField = <K extends keyof ProgramPeptideBlueprint>(
    index: number,
    field: K,
    value: ProgramPeptideBlueprint[K],
  ) => {
    setPeptides((prev) =>
      prev.map((pep, idx) => (idx === index ? { ...pep, [field]: value } : pep)),
    );
  };

  const handleAddCustomPeptide = () => {
    if (!newPepName.trim()) return;
    hapticTap();
    const item: ProgramPeptideBlueprint = {
      name: newPepName.trim(),
      category: kind === 'open_lifestyle' ? 'Lifestyle Protocol' : 'Clinical Protocol',
      dosage: newPepDosage.trim() || '250 mcg',
      frequency: newPepFreq.trim() || 'Daily',
      timing: newPepTiming.trim() || 'Morning · Fasted',
      route: newPepRoute,
      administeredBy: newPepAdmin,
      instructions: 'Follow clinical dosing guidance from Sir Larry’s care team.',
    };
    setPeptides((prev) => [...prev, item]);
    setNewPepName('');
    setAddingCustomPeptide(false);
  };

  const handleAddCustomProduct = () => {
    if (!newProdName.trim()) return;
    hapticTap();
    const item: ProgramProduct = {
      id: `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: newProdName.trim(),
      category: newProdCategory,
      cadence: newProdCadence.trim() || 'Included in kit',
    };
    setProducts((prev) => [...prev, item]);
    setNewProdName('');
    setAddingCustomProduct(false);
  };

  const buildAutoSummary = (finalPeptides: ProgramPeptideBlueprint[]) => {
    const names = finalPeptides.map((p) => p.name).join(' + ');
    return `${parsedWeeks}-week structured NovaLife protocol featuring ${names}${
      includesNurseSupport ? ' with optional concierge mobile nurse support' : ''
    }.`;
  };

  const handleSave = (openStudio = false) => {
    let finalPeptides = [...peptides];
    if (newPepName.trim()) {
      finalPeptides = [
        ...finalPeptides,
        {
          name: newPepName.trim(),
          category: kind === 'open_lifestyle' ? 'Lifestyle Protocol' : 'Clinical Protocol',
          dosage: newPepDosage.trim() || '250 mcg',
          frequency: newPepFreq.trim() || 'Daily',
          timing: newPepTiming.trim() || 'Morning · Fasted',
          route: newPepRoute,
          administeredBy: newPepAdmin,
          instructions: 'Follow clinical dosing guidance from Sir Larry’s care team.',
        },
      ];
    }

    let finalProducts = [...products];
    if (newProdName.trim()) {
      finalProducts = [
        ...finalProducts,
        {
          id: `prod-${Date.now().toString(36)}`,
          name: newProdName.trim(),
          category: newProdCategory,
          cadence: newProdCadence.trim() || 'Included in kit',
        },
      ];
    }

    if (!title.trim()) return;

    const resolvedSummary =
      summary.trim() ||
      (finalPeptides.length > 0
        ? buildAutoSummary(finalPeptides)
        : `Structured ${parsedWeeks}-week concierge program tailored for ${
            targetAudience.trim() || 'private clients'
          }.`);
    const resolvedSubtitle =
      subtitle.trim() ||
      (assignedClientName
        ? `Tailored specifically for ${assignedClientName}`
        : finalPeptides.length > 0
          ? `${parsedWeeks}-week ${finalPeptides.map((p) => p.name).slice(0, 2).join(' & ')} protocol`
          : `${parsedWeeks}-week guided concierge program`);

    if (editingProgram) {
      updateProgramTemplate(editingProgram.id, {
        title: title.trim(),
        subtitle: resolvedSubtitle,
        kind,
        targetAudience: targetAudience.trim() || 'Private Clients',
        durationWeeks: parsedWeeks,
        summary: resolvedSummary,
        includesNurseSupport,
        requiresQualification,
        qualificationFlowId: requiresQualification ? qualificationFlowId || null : null,
        products: finalProducts,
      });
      hapticSuccess();
      onClose();
      return;
    }

    const created = createProgramTemplate({
      title: title.trim(),
      subtitle: resolvedSubtitle,
      kind: isCustomForClient ? 'custom' : kind,
      targetAudience: targetAudience.trim() || assignedClientName || 'Private Clients',
      durationWeeks: parsedWeeks,
      summary: resolvedSummary,
      highlights: [
        'Structured week-by-week peptide schedule',
        includesNurseSupport
          ? 'Includes optional home/office mobile nurse visits'
          : 'Simple self-administered daily cadence',
      ],
      includesNurseSupport,
      requiresQualification,
      qualificationFlowId: requiresQualification ? qualificationFlowId || undefined : undefined,
      peptides: finalPeptides,
      products: finalProducts.map(({ name, category, cadence }) => ({
        name,
        category,
        cadence,
      })),
      assignedClientId,
    });

    hapticSuccess();
    onClose();
    onCreated?.(created, { openStudio });
  };

  const hasTitle = title.trim().length > 0;
  const hasCompounds = peptides.length > 0 || newPepName.trim().length > 0;
  const canSubmit = hasTitle;

  const currentStepIndex = STEPS.findIndex((s) => s.key === step);

  const goToStep = (target: EditorStep) => {
    if (isEditing) {
      hapticTap();
      setStep(target === 'compounds' ? 'basics' : target);
      return;
    }
    if (target === 'basics') {
      hapticTap();
      setStep('basics');
      return;
    }
    if (target === 'compounds' && hasTitle) {
      hapticTap();
      setStep('compounds');
      return;
    }
    if (target === 'launch' && hasTitle) {
      hapticTap();
      setStep('launch');
    }
  };

  const renderFooter = () => {
    if (isEditing) {
      return (
        <Button
          label="Save Program Changes"
          fullWidth
          disabled={!canSubmit}
          onPress={() => handleSave(false)}
        />
      );
    }

    if (step === 'basics') {
      return (
        <View className="flex-row items-center gap-2.5">
          {canSubmit ? (
            <Button
              label="Quick Create"
              variant="secondary"
              onPress={() => handleSave(false)}
            />
          ) : null}
          <View className="flex-1">
            <Button
              label="Next: Compounds"
              fullWidth
              disabled={!hasTitle}
              icon={<ArrowRight size={15} color="#FFFFFF" />}
              onPress={() => goToStep('compounds')}
            />
          </View>
        </View>
      );
    }

    if (step === 'compounds') {
      return (
        <View className="flex-row items-center gap-2.5">
          <Button
            label="Back"
            variant="outline"
            icon={<ArrowLeft size={15} color={Palette.ink} />}
            onPress={() => goToStep('basics')}
          />
          <View className="flex-1">
            <Button
              label={
                hasCompounds
                  ? `Next: Kit & Launch (${peptides.length + (newPepName.trim() ? 1 : 0)})`
                  : 'Select at least 1 compound'
              }
              fullWidth
              disabled={!hasCompounds}
              icon={hasCompounds ? <ArrowRight size={15} color="#FFFFFF" /> : undefined}
              onPress={() => goToStep('launch')}
            />
          </View>
        </View>
      );
    }

    return (
      <View className="gap-2">
        <View className="flex-row items-center gap-2.5">
          <Button
            label="Back"
            variant="outline"
            icon={<ArrowLeft size={15} color={Palette.ink} />}
            onPress={() => goToStep('compounds')}
          />
          <View className="flex-1">
            <Button
              label={
                isCustomForClient
                  ? `Create & Assign`
                  : 'Create Program'
              }
              fullWidth
              disabled={!canSubmit}
              icon={<Check size={16} color="#FFFFFF" strokeWidth={2.5} />}
              onPress={() => handleSave(false)}
            />
          </View>
        </View>
        {!isCustomForClient && onCreated ? (
          <Pressable
            onPress={() => handleSave(true)}
            disabled={!canSubmit}
            accessibilityRole="button"
            className="flex-row items-center justify-center gap-1.5 py-1.5 active:opacity-70"
          >
            <Sparkles size={13} color={Palette.brand700} />
            <Text className="font-sans-semibold text-[13px] text-brand-700">
              Create & customize tabs in Program Studio
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <DetailSheet
      visible
      onClose={onClose}
      title={
        isEditing
          ? 'Program Settings'
          : isCustomForClient
            ? `Custom Plan · ${assignedClientName ?? ''}`
            : 'Create Program'
      }
      subtitle={
        isEditing
          ? 'Identity, duration, kit & enrollment rules — manage tabs and blocks in Studio'
          : isCustomForClient
            ? 'Start from a blueprint or build a custom protocol'
            : 'Pick a quick-start blueprint or build in 3 easy steps'
      }
      footer={renderFooter()}
    >
      <View className="gap-4 pb-4 pt-1">
        {/* STEPPER (New) or SECTION TABS (Edit) */}
        {isEditing ? (
          <View className="gap-3">
            <SegmentedControl<'basics' | 'launch'>
              value={step === 'launch' ? 'launch' : 'basics'}
              onChange={(val) => goToStep(val)}
              options={[
                { key: 'basics', label: 'Details' },
                { key: 'launch', label: `Kit & Access (${products.length})` },
              ]}
            />
            {editingProgram && onOpenStudio ? (
              <Pressable
                onPress={() => {
                  onClose();
                  onOpenStudio(editingProgram);
                }}
                className="flex-row items-center justify-between rounded-2xl border border-brand-200 bg-brand-50/70 px-3.5 py-2.5 active:bg-brand-100/70"
              >
                <View className="flex-1 flex-row items-center gap-2 pr-2">
                  <Sparkles size={14} color={Palette.brand700} />
                  <Text className="font-sans-medium text-[12px] text-brand-900">
                    Compounds, tabs & schedules are edited in Program Studio
                  </Text>
                </View>
                <Text className="font-sans-semibold text-[12px] text-brand-800">Open →</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View className="flex-row items-center gap-1.5 rounded-2xl bg-surface p-1.5">
            {STEPS.map((item, idx) => {
              const isActive = item.key === step;
              const isCompleted = idx < currentStepIndex;
              const isReachable =
                idx === 0 ||
                (idx === 1 && hasTitle) ||
                (idx === 2 && hasTitle && hasCompounds);
              return (
                <Pressable
                  key={item.key}
                  onPress={() => goToStep(item.key)}
                  disabled={!isReachable}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2',
                    isActive ? 'bg-white' : 'bg-transparent',
                    !isReachable && 'opacity-45',
                  )}
                  style={
                    isActive
                      ? {
                          shadowColor: '#0F1A14',
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.06,
                          shadowRadius: 3,
                          elevation: 1,
                        }
                      : undefined
                  }
                >
                  <View
                    className={cn(
                      'h-5 w-5 items-center justify-center rounded-full',
                      isActive
                        ? 'bg-forest'
                        : isCompleted
                          ? 'bg-brand-100'
                          : 'bg-border/80',
                    )}
                  >
                    {isCompleted ? (
                      <Check size={11} color={Palette.brand800} strokeWidth={3} />
                    ) : (
                      <Text
                        className={cn(
                          'font-sans-bold text-[11px]',
                          isActive ? 'text-white' : 'text-ink-muted',
                        )}
                      >
                        {item.num}
                      </Text>
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    className={cn(
                      'font-sans-semibold text-[12px]',
                      isActive ? 'text-ink' : 'text-ink-secondary',
                    )}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* ==================== STEP 1: BASICS ==================== */}
        {step === 'basics' ? (
          <View className="gap-4">
            {/* Quick-Start Blueprints (New program only) */}
            {!isEditing ? (
              <View className="gap-2">
                <View className="flex-row items-center justify-between px-0.5">
                  <View className="flex-row items-center gap-1.5">
                    <Sparkles size={13} color={Palette.brand700} />
                    <Text className="font-sans-semibold text-[12px] uppercase tracking-[0.7px] text-brand-700">
                      1-Tap Quick Start
                    </Text>
                  </View>
                  {activeBlueprintId ? (
                    <Pressable onPress={() => applyBlueprint(null)} hitSlop={8}>
                      <Text className="font-sans-semibold text-[12px] text-ink-muted">
                        Reset
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
                >
                  <Pressable
                    onPress={() => applyBlueprint(null)}
                    className={cn(
                      'w-[126px] justify-between rounded-2xl border p-3',
                      activeBlueprintId === null
                        ? 'border-forest bg-forest'
                        : 'border-border bg-surface active:bg-stone/60',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[13px]',
                        activeBlueprintId === null ? 'text-white' : 'text-ink',
                      )}
                    >
                      Blank Slate
                    </Text>
                    <Text
                      className={cn(
                        'mt-1 font-sans text-[11px] leading-[15px]',
                        activeBlueprintId === null ? 'text-white/75' : 'text-ink-muted',
                      )}
                    >
                      Build from scratch
                    </Text>
                  </Pressable>

                  {PROGRAM_BLUEPRINTS.map((bp) => {
                    const selected = activeBlueprintId === bp.id;
                    return (
                      <Pressable
                        key={bp.id}
                        onPress={() => applyBlueprint(bp)}
                        className={cn(
                          'w-[156px] justify-between rounded-2xl border p-3',
                          selected
                            ? 'border-forest bg-forest'
                            : 'border-border bg-white active:bg-surface',
                        )}
                      >
                        <View className="flex-row items-center justify-between gap-1">
                          <Text
                            numberOfLines={1}
                            className={cn(
                              'flex-1 font-sans-semibold text-[13px]',
                              selected ? 'text-white' : 'text-ink',
                            )}
                          >
                            {bp.label}
                          </Text>
                          {selected ? (
                            <Check size={13} color="#C2E3D0" strokeWidth={2.8} />
                          ) : null}
                        </View>
                        <Text
                          numberOfLines={2}
                          className={cn(
                            'mt-1 font-sans text-[11px] leading-[15px]',
                            selected ? 'text-brand-200' : 'text-ink-secondary',
                          )}
                        >
                          {bp.tagline}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {/* Program Kind (Library vs Template) */}
            {!isCustomForClient && kind !== 'custom' ? (
              <View className="gap-1.5">
                <Text className="px-0.5 font-sans-semibold text-[13px] text-ink-secondary">
                  Program Type
                </Text>
                <View className="flex-row gap-2">
                  {(
                    [
                      {
                        key: 'open_lifestyle',
                        label: 'Lifestyle',
                        hint: 'Visible in client library',
                      },
                      {
                        key: 'basic_template',
                        label: 'Template',
                        hint: 'Internal clinical template',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = kind === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          hapticTap();
                          setKind(opt.key);
                        }}
                        className={cn(
                          'flex-1 rounded-2xl border px-3.5 py-2.5',
                          active
                            ? 'border-forest bg-brand-50'
                            : 'border-border bg-white active:bg-surface',
                        )}
                      >
                        <View className="flex-row items-center justify-between">
                          <Text
                            className={cn(
                              'font-sans-semibold text-[14px]',
                              active ? 'text-forest' : 'text-ink',
                            )}
                          >
                            {opt.label}
                          </Text>
                          {active ? (
                            <View className="h-4 w-4 items-center justify-center rounded-full bg-forest">
                              <Check size={10} color="#FFFFFF" strokeWidth={3} />
                            </View>
                          ) : null}
                        </View>
                        <Text className="mt-0.5 font-sans text-[11px] text-ink-muted">
                          {opt.hint}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Program Title */}
            <View className="gap-1.5">
              <Text className="px-0.5 font-sans-semibold text-[13px] text-ink-secondary">
                Program Name *
              </Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Executive Recovery & Focus"
                placeholderTextColor={Palette.inkMuted}
                returnKeyType="done"
                className="rounded-2xl border border-border bg-surface px-4 py-3.5 font-sans text-[15px] text-ink"
              />
            </View>

            {/* Duration 1-tap chips */}
            <View className="gap-1.5">
              <Text className="px-0.5 font-sans-semibold text-[13px] text-ink-secondary">
                Duration
              </Text>
              <View className="flex-row flex-wrap items-center gap-2">
                {DURATION_PRESETS.map((wks) => {
                  const selected = !customWeeksMode && parsedWeeks === wks;
                  return (
                    <Pressable
                      key={wks}
                      onPress={() => {
                        hapticTap();
                        setCustomWeeksMode(false);
                        setDurationWeeks(String(wks));
                      }}
                      className={cn(
                        'rounded-full border px-4 py-2',
                        selected
                          ? 'border-forest bg-forest'
                          : 'border-border bg-white active:bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[13px]',
                          selected ? 'text-white' : 'text-ink',
                        )}
                      >
                        {wks} wks
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => {
                    hapticTap();
                    setCustomWeeksMode(true);
                  }}
                  className={cn(
                    'rounded-full border px-3.5 py-2',
                    customWeeksMode
                      ? 'border-forest bg-brand-50'
                      : 'border-border bg-white active:bg-surface',
                  )}
                >
                  <Text
                    className={cn(
                      'font-sans-semibold text-[13px]',
                      customWeeksMode ? 'text-forest' : 'text-ink-secondary',
                    )}
                  >
                    Custom
                  </Text>
                </Pressable>
              </View>
              {customWeeksMode ? (
                <View className="mt-1 flex-row items-center gap-2">
                  <TextInput
                    value={durationWeeks}
                    onChangeText={setDurationWeeks}
                    keyboardType="number-pad"
                    placeholder="8"
                    placeholderTextColor={Palette.inkMuted}
                    className="w-24 rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                  <Text className="font-sans text-[13px] text-ink-secondary">weeks</Text>
                </View>
              ) : null}
            </View>

            {/* Target Audience chips */}
            {!isCustomForClient ? (
              <View className="gap-1.5">
                <Text className="px-0.5 font-sans-semibold text-[13px] text-ink-secondary">
                  Who is this for?
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {AUDIENCE_PRESETS.map((aud) => {
                    const selected = targetAudience === aud;
                    return (
                      <Pressable
                        key={aud}
                        onPress={() => {
                          hapticTap();
                          setTargetAudience(aud);
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          selected
                            ? 'border-forest bg-forest'
                            : 'border-border bg-white active:bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            selected ? 'text-white' : 'text-ink-secondary',
                          )}
                        >
                          {aud}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Mobile Nurse Support Toggle */}
            <View className="flex-row items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3">
              <View className="flex-1 flex-row items-center gap-3 pr-3">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-100">
                  <Stethoscope size={16} color={Palette.brand800} />
                </View>
                <View className="flex-1">
                  <Text className="font-sans-semibold text-[14px] text-ink">
                    Mobile Nurse Support
                  </Text>
                  <Text className="font-sans text-[12px] text-ink-secondary">
                    Include home/office RN visit option
                  </Text>
                </View>
              </View>
              <Switch
                value={includesNurseSupport}
                onValueChange={(v) => {
                  hapticTap();
                  setIncludesNurseSupport(v);
                }}
                trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Qualification Requirement Toggle */}
            <View className="gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 flex-row items-center gap-3 pr-3">
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-100">
                    <ShieldCheck size={16} color={Palette.brand800} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-sans-semibold text-[14px] text-ink">
                      Require Qualification
                    </Text>
                    <Text className="font-sans text-[12px] text-ink-secondary">
                      Clients must qualify first when joining from Explore
                    </Text>
                  </View>
                </View>
                <Switch
                  value={requiresQualification}
                  onValueChange={(v) => {
                    hapticTap();
                    setRequiresQualification(v);
                  }}
                  trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {requiresQualification && availableFlows.length > 0 ? (
                <View className="gap-1.5 border-t border-border/70 pt-2.5">
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.6px] text-ink-muted">
                    Qualification Flow
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    <Pressable
                      onPress={() => {
                        hapticTap();
                        setQualificationFlowId('');
                      }}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        !qualificationFlowId
                          ? 'border-forest bg-forest'
                          : 'border-border bg-white active:bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          !qualificationFlowId ? 'text-white' : 'text-ink-secondary',
                        )}
                      >
                        Auto-match
                      </Text>
                    </Pressable>
                    {availableFlows.map((flow) => {
                      const active = qualificationFlowId === flow.id;
                      return (
                        <Pressable
                          key={flow.id}
                          onPress={() => {
                            hapticTap();
                            setQualificationFlowId(flow.id);
                          }}
                          className={cn(
                            'rounded-full border px-3 py-1.5',
                            active
                              ? 'border-forest bg-forest'
                              : 'border-border bg-white active:bg-surface',
                          )}
                        >
                          <Text
                            className={cn(
                              'font-sans-semibold text-[12px]',
                              active ? 'text-white' : 'text-ink-secondary',
                            )}
                          >
                            {flow.title}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
            </View>

            {/* Optional Subtitle & Custom Audience Disclosure */}
            <Pressable
              onPress={() => setShowExtraBasics((v) => !v)}
              className="flex-row items-center justify-between rounded-xl px-1 py-1"
            >
              <Text className="font-sans-semibold text-[13px] text-brand-700">
                {showExtraBasics ? 'Hide optional details' : '+ Add custom subtitle or audience'}
              </Text>
              {showExtraBasics ? (
                <ChevronUp size={16} color={Palette.brand700} />
              ) : (
                <ChevronDown size={16} color={Palette.brand700} />
              )}
            </Pressable>

            {showExtraBasics ? (
              <View className="gap-3 rounded-2xl border border-border/80 bg-surface/60 p-3.5">
                <View className="gap-1">
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    Short Subtitle
                  </Text>
                  <TextInput
                    value={subtitle}
                    onChangeText={setSubtitle}
                    placeholder="Auto-filled if left blank"
                    placeholderTextColor={Palette.inkMuted}
                    className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                </View>
                {!isCustomForClient ? (
                  <View className="gap-1">
                    <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                      Custom Audience Label
                    </Text>
                    <TextInput
                      value={targetAudience}
                      onChangeText={setTargetAudience}
                      placeholder="e.g. Post-marathon founders"
                      placeholderTextColor={Palette.inkMuted}
                      className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ==================== STEP 2: COMPOUNDS ==================== */}
        {step === 'compounds' ? (
          <View className="gap-4">
            {/* 1-Tap Popular Compounds */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between px-0.5">
                <Text className="font-sans-semibold text-[12px] uppercase tracking-[0.7px] text-brand-700">
                  Tap to Add Compounds
                </Text>
                <Text className="font-sans text-[12px] text-ink-muted">
                  Pre-filled dosing
                </Text>
              </View>

              <View className="flex-row flex-wrap gap-2">
                {COMPOUND_PRESETS.map((preset) => {
                  const isAdded = peptides.some(
                    (p) => p.name.toLowerCase() === preset.name.toLowerCase(),
                  );
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => toggleCompoundPreset(preset)}
                      className={cn(
                        'flex-row items-center gap-1.5 rounded-full border px-3.5 py-2',
                        isAdded
                          ? 'border-forest bg-forest'
                          : 'border-border bg-white active:bg-surface',
                      )}
                    >
                      {isAdded ? (
                        <Check size={13} color="#C2E3D0" strokeWidth={2.8} />
                      ) : (
                        <Plus size={13} color={Palette.brand700} strokeWidth={2.5} />
                      )}
                      <Text
                        className={cn(
                          'font-sans-semibold text-[13px]',
                          isAdded ? 'text-white' : 'text-ink',
                        )}
                      >
                        {preset.name}
                      </Text>
                      <Text
                        className={cn(
                          'font-sans text-[11px]',
                          isAdded ? 'text-brand-200' : 'text-ink-muted',
                        )}
                      >
                        {preset.dosage}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Selected Compounds List with Inline Quick-Edit */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between px-0.5">
                <Text className="font-sans-semibold text-[13px] text-ink-secondary">
                  In This Program ({peptides.length})
                </Text>
                {peptides.length > 0 ? (
                  <Text className="font-sans text-[11px] text-ink-muted">
                    Tap any item to adjust dose
                  </Text>
                ) : null}
              </View>

              {peptides.length === 0 ? (
                <View className="items-center gap-1.5 rounded-2xl border border-dashed border-border bg-surface/70 px-4 py-5">
                  <Syringe size={18} color={Palette.inkMuted} />
                  <Text className="font-sans-medium text-[13px] text-ink-secondary">
                    Tap any compound above or add a custom one below
                  </Text>
                </View>
              ) : (
                <View className="gap-2">
                  {peptides.map((pep, idx) => {
                    const isExpanded = editingPeptideIndex === idx;
                    return (
                      <View
                        key={`${pep.name}-${idx}`}
                        className={cn(
                          'rounded-2xl border bg-white',
                          isExpanded ? 'border-brand-300' : 'border-border',
                        )}
                      >
                        <Pressable
                          onPress={() => {
                            hapticTap();
                            setEditingPeptideIndex(isExpanded ? null : idx);
                          }}
                          className="flex-row items-center justify-between gap-2 px-3.5 py-3"
                        >
                          <View className="flex-1 flex-row items-center gap-2.5">
                            <View className="h-8 w-8 items-center justify-center rounded-full bg-brand-50">
                              <Syringe size={14} color={Palette.brand700} />
                            </View>
                            <View className="flex-1">
                              <Text className="font-sans-semibold text-[14px] text-ink">
                                {pep.name}
                              </Text>
                              <Text className="font-sans text-[12px] text-ink-secondary">
                                {pep.dosage} · {pep.frequency} ·{' '}
                                {pep.administeredBy === 'nurse' ? 'Nurse Visit' : 'Self'}
                              </Text>
                            </View>
                          </View>

                          <View className="flex-row items-center gap-1.5">
                            <View className="h-8 w-8 items-center justify-center rounded-full bg-surface">
                              <Edit3 size={13} color={Palette.inkSecondary} />
                            </View>
                            <Pressable
                              onPress={() => {
                                hapticTap();
                                setPeptides((prev) => prev.filter((_, i) => i !== idx));
                                if (editingPeptideIndex === idx) setEditingPeptideIndex(null);
                              }}
                              hitSlop={6}
                              className="h-8 w-8 items-center justify-center rounded-full bg-rose-50"
                            >
                              <Trash2 size={13} color={Palette.roseText} />
                            </Pressable>
                          </View>
                        </Pressable>

                        {isExpanded ? (
                          <View className="gap-2.5 border-t border-border/70 bg-surface/60 p-3.5">
                            <View className="flex-row gap-2">
                              <View className="flex-1 gap-1">
                                <Text className="font-sans-semibold text-[11px] text-ink-muted">
                                  Dosage
                                </Text>
                                <TextInput
                                  value={pep.dosage}
                                  onChangeText={(v) => updatePeptideField(idx, 'dosage', v)}
                                  placeholder="250 mcg"
                                  placeholderTextColor={Palette.inkMuted}
                                  className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
                                />
                              </View>
                              <View className="flex-1 gap-1">
                                <Text className="font-sans-semibold text-[11px] text-ink-muted">
                                  Frequency
                                </Text>
                                <TextInput
                                  value={pep.frequency}
                                  onChangeText={(v) => updatePeptideField(idx, 'frequency', v)}
                                  placeholder="Daily"
                                  placeholderTextColor={Palette.inkMuted}
                                  className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
                                />
                              </View>
                            </View>

                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={{ gap: 6 }}
                            >
                              {FREQUENCY_PRESETS.map((freq) => (
                                <Pressable
                                  key={freq}
                                  onPress={() => updatePeptideField(idx, 'frequency', freq)}
                                  className={cn(
                                    'rounded-full border px-2.5 py-1',
                                    pep.frequency === freq
                                      ? 'border-forest bg-forest'
                                      : 'border-border bg-white',
                                  )}
                                >
                                  <Text
                                    className={cn(
                                      'font-sans-semibold text-[11px]',
                                      pep.frequency === freq ? 'text-white' : 'text-ink-secondary',
                                    )}
                                  >
                                    {freq}
                                  </Text>
                                </Pressable>
                              ))}
                            </ScrollView>

                            <SegmentedControl
                              value={pep.administeredBy}
                              onChange={(val) => updatePeptideField(idx, 'administeredBy', val)}
                              options={[
                                { key: 'self', label: 'Self-Administered' },
                                { key: 'nurse', label: 'Nurse Visit' },
                              ]}
                            />

                            <View className="flex-row flex-wrap gap-1.5">
                              {ROUTES.map((r) => (
                                <Pressable
                                  key={r}
                                  onPress={() => updatePeptideField(idx, 'route', r)}
                                  className={cn(
                                    'rounded-full border px-2.5 py-1',
                                    pep.route === r
                                      ? 'border-forest bg-forest'
                                      : 'border-border bg-white',
                                  )}
                                >
                                  <Text
                                    className={cn(
                                      'font-sans-semibold text-[11px]',
                                      pep.route === r ? 'text-white' : 'text-ink-secondary',
                                    )}
                                  >
                                    {r}
                                  </Text>
                                </Pressable>
                              ))}
                            </View>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Custom Compound Toggle & Compact Form */}
            {!addingCustomPeptide ? (
              <Button
                label="Add Custom Compound"
                variant="outline"
                size="sm"
                fullWidth
                icon={<Plus size={14} color={Palette.ink} />}
                onPress={() => {
                  hapticTap();
                  setAddingCustomPeptide(true);
                }}
              />
            ) : (
              <View className="gap-2.5 rounded-2xl border border-brand-200 bg-brand-50/50 p-3.5">
                <View className="flex-row items-center justify-between">
                  <Text className="font-sans-semibold text-[13px] text-forest">
                    Custom Compound
                  </Text>
                  <Pressable onPress={() => setAddingCustomPeptide(false)} hitSlop={8}>
                    <Text className="font-sans-semibold text-[12px] text-ink-muted">Close</Text>
                  </Pressable>
                </View>
                <TextInput
                  value={newPepName}
                  onChangeText={setNewPepName}
                  placeholder="Compound name (e.g. MOTS-c, PT-141)"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
                <View className="flex-row gap-2">
                  <TextInput
                    value={newPepDosage}
                    onChangeText={setNewPepDosage}
                    placeholder="250 mcg"
                    placeholderTextColor={Palette.inkMuted}
                    className="flex-1 rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                  <TextInput
                    value={newPepFreq}
                    onChangeText={setNewPepFreq}
                    placeholder="Daily"
                    placeholderTextColor={Palette.inkMuted}
                    className="flex-1 rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {TIMING_PRESETS.map((t) => (
                    <Pressable
                      key={t}
                      onPress={() => setNewPepTiming(t)}
                      className={cn(
                        'rounded-full border px-2.5 py-1',
                        newPepTiming === t
                          ? 'border-forest bg-forest'
                          : 'border-border bg-white',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[11px]',
                          newPepTiming === t ? 'text-white' : 'text-ink-secondary',
                        )}
                      >
                        {t}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <View className="flex-row flex-wrap gap-1.5">
                  {ROUTES.map((r) => (
                    <Pressable
                      key={r}
                      onPress={() => setNewPepRoute(r)}
                      className={cn(
                        'rounded-full border px-3 py-1',
                        newPepRoute === r ? 'border-forest bg-forest' : 'border-border bg-white',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          newPepRoute === r ? 'text-white' : 'text-ink-secondary',
                        )}
                      >
                        {r}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <SegmentedControl
                  value={newPepAdmin}
                  onChange={setNewPepAdmin}
                  options={[
                    { key: 'self', label: 'Self' },
                    { key: 'nurse', label: 'Nurse Visit' },
                  ]}
                />
                <Button
                  label="Add to Program"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  disabled={!newPepName.trim()}
                  icon={<Plus size={14} color={Palette.ink} />}
                  onPress={handleAddCustomPeptide}
                />
              </View>
            )}
          </View>
        ) : null}

        {/* ==================== STEP 3: KIT & LAUNCH ==================== */}
        {step === 'launch' ? (
          <View className="gap-4">
            {/* 1-Tap Kit & Supplements */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between px-0.5">
                <Text className="font-sans-semibold text-[12px] uppercase tracking-[0.7px] text-brand-700">
                  Optional Kit & Supplements
                </Text>
                <Text className="font-sans text-[12px] text-ink-muted">
                  {products.length} selected
                </Text>
              </View>

              <View className="flex-row flex-wrap gap-2">
                {KIT_ITEM_PRESETS.map((preset) => {
                  const isAdded = products.some(
                    (p) => p.name.toLowerCase() === preset.name.toLowerCase(),
                  );
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => toggleKitPreset(preset)}
                      className={cn(
                        'flex-row items-center gap-1.5 rounded-full border px-3 py-1.5',
                        isAdded
                          ? 'border-forest bg-forest'
                          : 'border-border bg-white active:bg-surface',
                      )}
                    >
                      {isAdded ? (
                        <Check size={12} color="#C2E3D0" strokeWidth={2.8} />
                      ) : (
                        <Plus size={12} color={Palette.inkSecondary} strokeWidth={2.4} />
                      )}
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          isAdded ? 'text-white' : 'text-ink',
                        )}
                      >
                        {preset.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Custom kit items added that aren't in presets */}
              {products
                .filter(
                  (prod) =>
                    !KIT_ITEM_PRESETS.some(
                      (k) => k.name.toLowerCase() === prod.name.toLowerCase(),
                    ),
                )
                .map((prod) => (
                  <View
                    key={prod.id}
                    className="flex-row items-center justify-between gap-2 rounded-2xl border border-border bg-white px-3.5 py-2.5"
                  >
                    <View className="flex-1 flex-row items-center gap-2.5">
                      <Package size={15} color={Palette.inkMuted} />
                      <View className="flex-1">
                        <Text className="font-sans-semibold text-[13px] text-ink">
                          {prod.name}
                        </Text>
                        <Text className="font-sans text-[11px] text-ink-secondary">
                          {prod.category} · {prod.cadence}
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      onPress={() =>
                        setProducts((prev) => prev.filter((item) => item.id !== prod.id))
                      }
                      hitSlop={6}
                      className="h-7 w-7 items-center justify-center rounded-full bg-rose-50"
                    >
                      <Trash2 size={12} color={Palette.roseText} />
                    </Pressable>
                  </View>
                ))}

              {!addingCustomProduct ? (
                <Pressable
                  onPress={() => {
                    hapticTap();
                    setAddingCustomProduct(true);
                  }}
                  className="self-start py-1"
                >
                  <Text className="font-sans-semibold text-[13px] text-brand-700">
                    + Add custom kit item
                  </Text>
                </Pressable>
              ) : (
                <View className="gap-2.5 rounded-2xl border border-border bg-surface p-3.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans-semibold text-[13px] text-ink">
                      Custom Kit Item
                    </Text>
                    <Pressable onPress={() => setAddingCustomProduct(false)} hitSlop={8}>
                      <Text className="font-sans-semibold text-[12px] text-ink-muted">Close</Text>
                    </Pressable>
                  </View>
                  <TextInput
                    value={newProdName}
                    onChangeText={setNewProdName}
                    placeholder="e.g. Concierge Welcome Guide"
                    placeholderTextColor={Palette.inkMuted}
                    className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                  <View className="flex-row flex-wrap gap-1.5">
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <Pressable
                        key={cat}
                        onPress={() => setNewProdCategory(cat)}
                        className={cn(
                          'rounded-full border px-3 py-1',
                          newProdCategory === cat
                            ? 'border-forest bg-forest'
                            : 'border-border bg-white',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            newProdCategory === cat ? 'text-white' : 'text-ink-secondary',
                          )}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    value={newProdCadence}
                    onChangeText={setNewProdCadence}
                    placeholder="Cadence (e.g. Daily with morning meal)"
                    placeholderTextColor={Palette.inkMuted}
                    className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                  <Button
                    label="Add Item"
                    variant="secondary"
                    size="sm"
                    fullWidth
                    disabled={!newProdName.trim()}
                    icon={<Plus size={14} color={Palette.ink} />}
                    onPress={handleAddCustomProduct}
                  />
                </View>
              )}
            </View>

            {/* Optional Clinical Summary */}
            <View className="gap-1.5">
              <Text className="px-0.5 font-sans-semibold text-[13px] text-ink-secondary">
                Clinical Summary (optional)
              </Text>
              <TextInput
                value={summary}
                onChangeText={setSummary}
                multiline
                placeholder="Leave blank to auto-generate a clean summary…"
                placeholderTextColor={Palette.inkMuted}
                className="min-h-[68px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
              />
            </View>

            {/* Live Program Card Preview */}
            {!isEditing ? (
              <View className="gap-1.5">
                <Text className="px-0.5 font-sans-semibold text-[12px] uppercase tracking-[0.7px] text-ink-muted">
                  Ready to Launch
                </Text>
                <View className="gap-3 rounded-[22px] bg-forest p-4">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.8px] text-brand-200">
                      {parsedWeeks} {parsedWeeks === 1 ? 'Week' : 'Weeks'}
                      {includesNurseSupport ? ' · RN Support' : ''}
                      {requiresQualification ? ' · Qualification' : ''}
                      {isCustomForClient ? ' · Custom Plan' : ''}
                    </Text>
                    <View className="rounded-full bg-white/15 px-2.5 py-0.5">
                      <Text className="font-sans-semibold text-[11px] text-brand-100">
                        {peptides.length} {peptides.length === 1 ? 'compound' : 'compounds'}
                        {products.length > 0 ? ` · ${products.length} kit` : ''}
                      </Text>
                    </View>
                  </View>

                  <View className="gap-0.5">
                    <Text className="font-serif-medium text-[19px] leading-[24px] text-white">
                      {title.trim() || 'Untitled Program'}
                    </Text>
                    <Text numberOfLines={2} className="font-sans text-[13px] text-white/80">
                      {subtitle.trim() || targetAudience}
                    </Text>
                  </View>

                  <View className="flex-row flex-wrap gap-1.5">
                    {peptides.map((pep, idx) => (
                      <View
                        key={`${pep.name}-${idx}`}
                        className="flex-row items-center gap-1 rounded-full bg-white/12 px-2.5 py-1"
                      >
                        <Syringe size={10} color="#C2E3D0" />
                        <Text className="font-sans-semibold text-[11px] text-white">
                          {pep.name} · {pep.dosage}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </DetailSheet>
  );
}
