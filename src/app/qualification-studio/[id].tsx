import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Edit3,
  Eye,
  GitBranch,
  Link2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddClientSheet } from '@/components/provider/AddClientSheet';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Palette } from '@/constants/palette';
import { slugifyFlowTitle } from '@/engine/qualificationEngine';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type {
  ClinicalFlagSeverity,
  ConditionOperator,
  QualificationCategory,
  QualificationFlow,
  QualificationFlowStatus,
  QualificationOption,
  QualificationStep,
  QualificationStepType,
} from '@/types/qualification';
import {
  QUALIFICATION_CATEGORY_META,
  QUALIFICATION_STEP_TYPE_META,
} from '@/types/qualification';

const ALL_STEP_TYPES: QualificationStepType[] = [
  'single_choice',
  'multi_choice',
  'yes_no',
  'biometrics',
  'bmi_projection',
  'interstitial',
  'scale_rating',
  'text_input',
  'contact_capture',
  'consent_review',
];

const CATEGORIES: QualificationCategory[] = [
  'glp1_weight_loss',
  'peptides',
  'longevity',
  'hormone_optimization',
  'sleep_recovery',
  'general',
];

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.04,
  shadowRadius: 8,
  elevation: 1,
} as const;

function makeStepId(): string {
  return `qstep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function makeOptionId(): string {
  return `opt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function createDefaultStep(type: QualificationStepType): QualificationStep {
  const id = makeStepId();
  switch (type) {
    case 'single_choice':
      return {
        id,
        type,
        sectionLabel: 'YOUR PREFERENCES',
        title: 'Choose the option that fits you best',
        required: true,
        autoAdvance: true,
        options: [
          { id: makeOptionId(), label: 'Option 1' },
          { id: makeOptionId(), label: 'Option 2' },
        ],
      };
    case 'multi_choice':
      return {
        id,
        type,
        sectionLabel: 'CLINICAL SCREENING',
        title: 'Select all that apply',
        required: true,
        options: [
          { id: makeOptionId(), label: 'Condition or goal A' },
          { id: makeOptionId(), label: 'Condition or goal B' },
          { id: makeOptionId(), label: 'None of the above', isExclusive: true },
        ],
      };
    case 'yes_no':
      return {
        id,
        type,
        sectionLabel: 'SAFETY CHECK',
        title: 'Do you have a history of this condition?',
        required: true,
        autoAdvance: false,
        yesNoConfig: {
          yesLabel: 'Yes',
          noLabel: 'No',
          yesFlagSeverity: 'review',
          yesFlagReason: 'Answered Yes to clinical safety check',
          askDetailOnYes: true,
        },
      };
    case 'biometrics':
      return {
        id,
        type,
        sectionLabel: 'BODY METRICS',
        title: 'What is your height, current weight, and goal weight?',
        subtitle: 'Used to compute baseline BMI and project your guided timeline.',
        required: true,
      };
    case 'bmi_projection':
      return {
        id,
        type,
        sectionLabel: 'METABOLIC SNAPSHOT',
        title: 'Your baseline BMI & 12-week outlook',
        required: false,
      };
    case 'interstitial':
      return {
        id,
        type,
        sectionLabel: 'WHY NOVALIFE',
        title: 'You’re in great hands.',
        subtitle: 'Every protocol is tailored and monitored directly by Sir Larry’s medical team.',
        required: false,
        interstitial: {
          eyebrow: 'CLINICAL STANDARD',
          statValue: '94%',
          statLabel: 'Client adherence across first 30 days',
          bullets: [
            'Clinician-approved dosing tailored to your biology',
            'Optional home or office mobile nurse visits',
          ],
        },
      };
    case 'scale_rating':
      return {
        id,
        type,
        sectionLabel: 'BASELINE',
        title: 'How would you rate your baseline over the past 2 weeks?',
        required: true,
        scaleConfig: { min: 1, max: 5, lowLabel: 'Low', highLabel: 'Optimal' },
      };
    case 'text_input':
      return {
        id,
        type,
        sectionLabel: 'CLINICAL NOTES',
        title: 'Share any current medications or allergies',
        required: true,
        textConfig: {
          placeholder: 'Type here or tap None…',
          multiline: true,
          quickChips: ['None'],
          fieldRole: 'custom',
        },
      };
    case 'contact_capture':
      return {
        id,
        type,
        sectionLabel: 'YOUR PROFILE',
        title: 'Where should we send your clinical review?',
        required: true,
      };
    case 'consent_review':
      return {
        id,
        type,
        sectionLabel: 'CONFIRMATION',
        title: 'Confirm accuracy & telehealth review',
        subtitle:
          'I confirm my answers are accurate and consent to clinical review by Sir Larry’s team.',
        required: true,
      };
  }
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export default function QualificationFlowEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { state } = useApp();

  const flow = useMemo(
    () => state.qualificationFlows.find((f) => f.id === id),
    [state.qualificationFlows, id],
  );

  if (!flow) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-surface px-6">
        <Text className="font-serif text-[22px] text-ink">Qualification flow not found</Text>
        <View className="mt-4">
          <Button label="Back to Studio" onPress={() => router.replace('/qualification-studio')} />
        </View>
      </SafeAreaView>
    );
  }

  return <QualificationFlowEditorInner key={flow.id} flow={flow} />;
}

function QualificationFlowEditorInner({ flow }: { flow: QualificationFlow }) {
  const router = useRouter();
  const { state, updateQualificationFlow } = useApp();

  const [tab, setTab] = useState<'steps' | 'settings'>('steps');
  const [addStepOpen, setAddStepOpen] = useState(false);
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [sendLinkOpen, setSendLinkOpen] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  // Settings form state
  const [title, setTitle] = useState(flow.title);
  const [subtitle, setSubtitle] = useState(flow.subtitle);
  const [slug, setSlug] = useState(flow.slug);
  const [category, setCategory] = useState<QualificationCategory>(flow.category);
  const [status, setStatus] = useState<QualificationFlowStatus>(flow.status);
  const [estimatedMinutes, setEstimatedMinutes] = useState(String(flow.estimatedMinutes));
  const [heroEyebrow, setHeroEyebrow] = useState(flow.heroEyebrow);
  const [heroHeadline, setHeroHeadline] = useState(flow.heroHeadline);
  const [heroBody, setHeroBody] = useState(flow.heroBody);
  const [heroBadgesText, setHeroBadgesText] = useState(flow.heroBadges.join('\n'));
  const [medsText, setMedsText] = useState(flow.linkedMedications.join(', '));
  const [linkedProgramIds, setLinkedProgramIds] = useState<string[]>(flow.linkedProgramIds);
  const [defaultRecommendedProgramId, setDefaultRecommendedProgramId] = useState<string | undefined>(
    flow.defaultRecommendedProgramId,
  );
  const [completionHeadline, setCompletionHeadline] = useState(flow.completionHeadline);
  const [completionBody, setCompletionBody] = useState(flow.completionBody);
  const [disqualificationHeadline, setDisqualificationHeadline] = useState(
    flow.disqualificationHeadline,
  );
  const [disqualificationMessage, setDisqualificationMessage] = useState(
    flow.disqualificationMessage,
  );

  const editingStep = useMemo(
    () => flow.steps.find((s) => s.id === editingStepId) ?? null,
    [flow.steps, editingStepId],
  );

  const persistSteps = (nextSteps: QualificationStep[]) => {
    updateQualificationFlow(flow.id, { steps: nextSteps });
  };

  const handleAddStep = (type: QualificationStepType) => {
    const newStep = createDefaultStep(type);
    // Insert right before contact_capture or consent_review when possible so flow stays Hims/Hers-ordered!
    const contactIdx = flow.steps.findIndex(
      (s) => s.type === 'contact_capture' || s.type === 'consent_review',
    );
    const nextSteps = [...flow.steps];
    if (contactIdx >= 0 && type !== 'contact_capture' && type !== 'consent_review') {
      nextSteps.splice(contactIdx, 0, newStep);
    } else {
      nextSteps.push(newStep);
    }
    persistSteps(nextSteps);
    setAddStepOpen(false);
    setEditingStepId(newStep.id);
    hapticSuccess();
  };

  const handleMoveStep = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= flow.steps.length) return;
    const next = [...flow.steps];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    persistSteps(next);
  };

  const handleDuplicateStep = (step: QualificationStep, index: number) => {
    const copy: QualificationStep = {
      ...step,
      id: makeStepId(),
      title: `${step.title} (Copy)`,
      options: step.options ? step.options.map((o) => ({ ...o, id: makeOptionId() })) : undefined,
    };
    const next = [...flow.steps];
    next.splice(index + 1, 0, copy);
    persistSteps(next);
    hapticSuccess();
  };

  const handleDeleteStep = (step: QualificationStep) => {
    Alert.alert('Remove Step', `Delete "${step.title}" from this qualification flow?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          persistSteps(flow.steps.filter((s) => s.id !== step.id));
          if (editingStepId === step.id) setEditingStepId(null);
        },
      },
    ]);
  };

  const handleSaveSettings = () => {
    updateQualificationFlow(flow.id, {
      title: title.trim() || flow.title,
      subtitle: subtitle.trim(),
      slug: slugifyFlowTitle(slug || title),
      category,
      status,
      estimatedMinutes: Math.max(1, Number(estimatedMinutes) || 3),
      heroEyebrow: heroEyebrow.trim() || 'PRIVATE CLINICAL QUALIFICATION',
      heroHeadline: heroHeadline.trim() || title.trim(),
      heroBody: heroBody.trim(),
      heroBadges: heroBadgesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      linkedMedications: medsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      linkedProgramIds,
      defaultRecommendedProgramId,
      completionHeadline: completionHeadline.trim() || flow.completionHeadline,
      completionBody: completionBody.trim() || flow.completionBody,
      disqualificationHeadline: disqualificationHeadline.trim() || flow.disqualificationHeadline,
      disqualificationMessage: disqualificationMessage.trim() || flow.disqualificationMessage,
    });
    hapticSuccess();
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2000);
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      {/* Studio Top Bar */}
      <View className="border-b border-border/70 bg-surface py-3">
        <ResponsiveContainer variant="wide">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/qualification-studio')
              }
              className="h-10 w-10 items-center justify-center rounded-full border border-border/80 bg-white active:bg-stone"
            >
              <ArrowLeft size={18} color={Palette.ink} />
            </Pressable>

            <View className="mx-3 flex-1 items-center">
              <Text numberOfLines={1} className="font-serif text-[19px] text-ink">
                {flow.title}
              </Text>
              <Text className="font-sans text-[11px] text-ink-muted">
                {flow.steps.length} steps · /qualify/{flow.slug}
              </Text>
            </View>

            <View className="flex-row items-center gap-1.5">
              <Pressable
                onPress={() => router.push(`/qualify/${flow.slug}?preview=1`)}
                className="h-10 w-10 items-center justify-center rounded-full border border-border bg-white active:bg-stone"
                accessibilityLabel="Preview flow"
              >
                <Eye size={17} color={Palette.forest} />
              </Pressable>
              <Pressable
                onPress={() => setSendLinkOpen(true)}
                className="h-10 flex-row items-center gap-1 rounded-full bg-forest px-3.5 active:bg-forest-soft"
              >
                <Link2 size={14} color="#FFFFFF" />
                <Text className="font-sans-semibold text-[12px] text-white">Send</Text>
              </Pressable>
            </View>
          </View>
        </ResponsiveContainer>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 56 }}
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer variant="reading" style={{ gap: 16 }}>
        <SegmentedControl<'steps' | 'settings'>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'steps', label: `Steps & Logic (${flow.steps.length})` },
            { key: 'settings', label: 'Branding & Programs' },
          ]}
        />

        {tab === 'steps' ? (
          <View className="gap-3">
            {/* Welcome Splash Summary Pill */}
            <Pressable
              onPress={() => setTab('settings')}
              className="flex-row items-center justify-between rounded-2xl bg-forest px-4 py-3.5"
            >
              <View className="flex-1 pr-3">
                <Text className="font-sans-semibold text-[10px] uppercase tracking-[0.9px] text-brand-200">
                  WELCOME SCREEN · ~{flow.estimatedMinutes} MIN
                </Text>
                <Text numberOfLines={1} className="mt-0.5 font-serif text-[17px] text-white">
                  {flow.heroHeadline}
                </Text>
              </View>
              <Edit3 size={15} color="#C2E3D0" />
            </Pressable>

            {/* Ordered Step Cards */}
            {flow.steps.map((step, index) => {
              const meta = QUALIFICATION_STEP_TYPE_META[step.type];
              const flagCount =
                (step.options?.filter((o) => o.flagSeverity && o.flagSeverity !== 'none').length ??
                  0) +
                (step.yesNoConfig?.yesFlagSeverity && step.yesNoConfig.yesFlagSeverity !== 'none'
                  ? 1
                  : 0);
              const conditionSource = step.showIf
                ? flow.steps.find((s) => s.id === step.showIf?.stepId)
                : undefined;

              return (
                <View
                  key={step.id}
                  style={CARD_SHADOW}
                  className="gap-2.5 rounded-[20px] border border-border/80 bg-white p-4"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <View className="h-6 w-6 items-center justify-center rounded-full bg-stone">
                        <Text className="font-sans-bold text-[11px] text-forest">
                          {index + 1}
                        </Text>
                      </View>
                      <Badge label={meta.shortLabel} tone="green" />
                      {step.sectionLabel ? (
                        <Text className="font-sans-semibold text-[10px] uppercase tracking-[0.6px] text-ink-muted">
                          {step.sectionLabel}
                        </Text>
                      ) : null}
                    </View>

                    <View className="flex-row items-center gap-1">
                      <Pressable
                        onPress={() => handleMoveStep(index, -1)}
                        disabled={index === 0}
                        className={cn(
                          'h-8 w-8 items-center justify-center rounded-full bg-surface',
                          index === 0 && 'opacity-35',
                        )}
                      >
                        <ArrowUp size={14} color={Palette.inkSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleMoveStep(index, 1)}
                        disabled={index === flow.steps.length - 1}
                        className={cn(
                          'h-8 w-8 items-center justify-center rounded-full bg-surface',
                          index === flow.steps.length - 1 && 'opacity-35',
                        )}
                      >
                        <ArrowDown size={14} color={Palette.inkSecondary} />
                      </Pressable>
                    </View>
                  </View>

                  <Pressable onPress={() => setEditingStepId(step.id)} className="gap-1">
                    <Text className="font-sans-bold text-[15px] leading-[21px] text-ink">
                      {step.title}
                    </Text>
                    {step.options && step.options.length > 0 ? (
                      <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
                        {step.options.length} choices: {step.options.map((o) => o.label).join(' · ')}
                      </Text>
                    ) : step.subtitle ? (
                      <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
                        {step.subtitle}
                      </Text>
                    ) : null}
                  </Pressable>

                  {/* Logic & clinical safety indicators */}
                  {step.showIf || flagCount > 0 || step.autoAdvance ? (
                    <View className="flex-row flex-wrap gap-1.5">
                      {step.showIf ? (
                        <View className="flex-row items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1">
                          <GitBranch size={11} color={Palette.blueText} />
                          <Text className="font-sans-semibold text-[11px] text-sky-800">
                            Show if {conditionSource ? `"${conditionSource.title.slice(0, 22)}…"` : 'prior'}{' '}
                            {step.showIf.operator} {String(step.showIf.value)}
                          </Text>
                        </View>
                      ) : null}
                      {flagCount > 0 ? (
                        <View className="flex-row items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1">
                          <AlertTriangle size={11} color={Palette.amberText} />
                          <Text className="font-sans-semibold text-[11px] text-amber-900">
                            {flagCount} safety {flagCount === 1 ? 'rule' : 'rules'}
                          </Text>
                        </View>
                      ) : null}
                      {step.autoAdvance ? (
                        <View className="rounded-full bg-surface px-2.5 py-1">
                          <Text className="font-sans-medium text-[11px] text-ink-muted">
                            Auto-advance
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Step action footer */}
                  <View className="flex-row items-center gap-2 border-t border-border/60 pt-2.5">
                    <Pressable
                      onPress={() => setEditingStepId(step.id)}
                      className="flex-row items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5"
                    >
                      <Edit3 size={12} color={Palette.brand800} />
                      <Text className="font-sans-semibold text-[12px] text-brand-800">
                        Edit Step
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDuplicateStep(step, index)}
                      className="flex-row items-center gap-1 rounded-full bg-surface px-3 py-1.5"
                    >
                      <Copy size={12} color={Palette.inkSecondary} />
                      <Text className="font-sans-medium text-[12px] text-ink-secondary">
                        Duplicate
                      </Text>
                    </Pressable>
                    <View className="flex-1" />
                    <Pressable
                      onPress={() => handleDeleteStep(step)}
                      className="h-8 w-8 items-center justify-center rounded-full bg-rose-50"
                    >
                      <Trash2 size={13} color={Palette.roseText} />
                    </Pressable>
                  </View>
                </View>
              );
            })}

            <Button
              label="Add Qualification Step"
              fullWidth
              icon={<Plus size={16} color="#FFFFFF" />}
              onPress={() => setAddStepOpen(true)}
            />
          </View>
        ) : (
          /* BRANDING, LINKED PROGRAMS & OUTCOME SETTINGS TAB */
          <View className="gap-4">
            {savedBanner ? (
              <View className="flex-row items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
                <Check size={16} color={Palette.brand700} />
                <Text className="font-sans-semibold text-[13px] text-brand-900">
                  Flow settings saved & live on share links
                </Text>
              </View>
            ) : null}

            <View style={CARD_SHADOW} className="gap-3.5 rounded-[22px] border border-border bg-white p-4">
              <SectionHeader title="General & Publish Status" className="mb-0" />
              <SegmentedControl<QualificationFlowStatus>
                value={status}
                onChange={setStatus}
                options={[
                  { key: 'published', label: 'Published' },
                  { key: 'draft', label: 'Draft' },
                  { key: 'archived', label: 'Archived' },
                ]}
              />

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">Title</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">Subtitle</Text>
                <TextInput
                  value={subtitle}
                  onChangeText={setSubtitle}
                  multiline
                  className="min-h-[60px] rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>

              <View className="flex-row gap-2.5">
                <View className="flex-1 gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    Link Slug (/qualify/…)
                  </Text>
                  <TextInput
                    value={slug}
                    onChangeText={setSlug}
                    autoCapitalize="none"
                    className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                </View>
                <View className="w-28 gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    Est. Minutes
                  </Text>
                  <TextInput
                    value={estimatedMinutes}
                    onChangeText={setEstimatedMinutes}
                    keyboardType="numeric"
                    className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">Category</Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setCategory(cat)}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          active ? 'border-forest bg-forest' : 'border-border bg-white',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            active ? 'text-white' : 'text-ink-secondary',
                          )}
                        >
                          {QUALIFICATION_CATEGORY_META[cat].shortLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Welcome Hero Copy */}
            <View style={CARD_SHADOW} className="gap-3.5 rounded-[22px] border border-border bg-white p-4">
              <SectionHeader title="Welcome Screen (Hims/Hers Hero)" className="mb-0" />
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">Eyebrow</Text>
                <TextInput
                  value={heroEyebrow}
                  onChangeText={setHeroEyebrow}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                />
              </View>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Editorial Serif Headline
                </Text>
                <TextInput
                  value={heroHeadline}
                  onChangeText={setHeroHeadline}
                  multiline
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">Body Copy</Text>
                <TextInput
                  value={heroBody}
                  onChangeText={setHeroBody}
                  multiline
                  className="min-h-[72px] rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Trust Badges (one per line)
                </Text>
                <TextInput
                  value={heroBadgesText}
                  onChangeText={setHeroBadgesText}
                  multiline
                  className="min-h-[72px] rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                />
              </View>
            </View>

            {/* Linked Programs & Medications */}
            <View style={CARD_SHADOW} className="gap-3.5 rounded-[22px] border border-border bg-white p-4">
              <SectionHeader title="Programs & Medications" className="mb-0" />
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Covered Medications / Peptides (comma-separated)
                </Text>
                <TextInput
                  value={medsText}
                  onChangeText={setMedsText}
                  placeholder="Semaglutide, Tirzepatide, BPC-157"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Linked Programs
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {state.programs.filter((p) => p.kind !== 'custom').map((prog) => {
                    const active = linkedProgramIds.includes(prog.id);
                    return (
                      <Pressable
                        key={prog.id}
                        onPress={() =>
                          setLinkedProgramIds((prev) =>
                            prev.includes(prog.id)
                              ? prev.filter((pid) => pid !== prog.id)
                              : [...prev, prog.id],
                          )
                        }
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          active ? 'border-forest bg-forest' : 'border-border bg-white',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            active ? 'text-white' : 'text-ink-secondary',
                          )}
                        >
                          {prog.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Default Recommended Program
                </Text>
                <View className="gap-1.5">
                  {state.programs.filter((p) => p.kind !== 'custom').map((prog) => {
                    const active = defaultRecommendedProgramId === prog.id;
                    return (
                      <Pressable
                        key={prog.id}
                        onPress={() =>
                          setDefaultRecommendedProgramId(active ? undefined : prog.id)
                        }
                        className={cn(
                          'flex-row items-center justify-between rounded-xl border px-3.5 py-2.5',
                          active ? 'border-forest bg-brand-50' : 'border-border bg-surface',
                        )}
                      >
                        <Text className="font-sans-semibold text-[13px] text-ink">
                          {prog.title}
                        </Text>
                        {active ? <Check size={15} color={Palette.forest} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Outcome Copy */}
            <View style={CARD_SHADOW} className="gap-3.5 rounded-[22px] border border-border bg-white p-4">
              <SectionHeader title="Outcome & Safety Messages" className="mb-0" />
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Pre-Qualified Headline
                </Text>
                <TextInput
                  value={completionHeadline}
                  onChangeText={setCompletionHeadline}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Pre-Qualified Message
                </Text>
                <TextInput
                  value={completionBody}
                  onChangeText={setCompletionBody}
                  multiline
                  className="min-h-[64px] rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                />
              </View>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Contraindication / Live Consult Headline
                </Text>
                <TextInput
                  value={disqualificationHeadline}
                  onChangeText={setDisqualificationHeadline}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                  Contraindication Message
                </Text>
                <TextInput
                  value={disqualificationMessage}
                  onChangeText={setDisqualificationMessage}
                  multiline
                  className="min-h-[64px] rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                />
              </View>
            </View>

            <Button
              label="Save Flow Settings"
              fullWidth
              icon={<Save size={16} color="#FFFFFF" />}
              onPress={handleSaveSettings}
            />
          </View>
        )}
        </ResponsiveContainer>
      </ScrollView>

      {/* ADD STEP PICKER SHEET */}
      <DetailSheet
        visible={addStepOpen}
        onClose={() => setAddStepOpen(false)}
        title="Add Qualification Step"
        subtitle="Choose any Hims/Hers or &you style building block"
      >
        <View className="gap-2.5 pb-4 pt-1">
          {ALL_STEP_TYPES.map((type) => {
            const meta = QUALIFICATION_STEP_TYPE_META[type];
            return (
              <Pressable
                key={type}
                onPress={() => handleAddStep(type)}
                className="gap-1 rounded-2xl border border-border bg-white p-4 active:bg-brand-50"
              >
                <Text className="font-sans-bold text-[14px] text-ink">{meta.label}</Text>
                <Text className="font-sans text-[12px] leading-[18px] text-ink-secondary">
                  {meta.description}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </DetailSheet>

      {/* STEP EDITOR SHEET */}
      {editingStep ? (
        <StepEditorSheet
          key={editingStep.id}
          step={editingStep}
          priorSteps={flow.steps.slice(
            0,
            Math.max(0, flow.steps.findIndex((s) => s.id === editingStep.id)),
          )}
          programs={state.programs.filter((p) => p.kind !== 'custom')}
          onClose={() => setEditingStepId(null)}
          onSave={(updated) => {
            persistSteps(flow.steps.map((s) => (s.id === updated.id ? updated : s)));
            setEditingStepId(null);
            hapticSuccess();
          }}
        />
      ) : null}

      <AddClientSheet
        visible={sendLinkOpen}
        onClose={() => setSendLinkOpen(false)}
        initialMode="invite_link"
        initialFlowId={flow.id}
      />
    </SafeAreaView>
  );
}

// =========================================================================
// MODULAR STEP EDITOR SHEET
// =========================================================================

function StepEditorSheet({
  step,
  priorSteps,
  programs,
  onClose,
  onSave,
}: {
  step: QualificationStep;
  priorSteps: QualificationStep[];
  programs: { id: string; title: string }[];
  onClose: () => void;
  onSave: (updated: QualificationStep) => void;
}) {
  const [sectionLabel, setSectionLabel] = useState(step.sectionLabel ?? '');
  const [title, setTitle] = useState(step.title);
  const [subtitle, setSubtitle] = useState(step.subtitle ?? '');
  const [whyWeAsk, setWhyWeAsk] = useState(step.whyWeAsk ?? '');
  const [reassuranceNote, setReassuranceNote] = useState(step.reassuranceNote ?? '');
  const [required, setRequired] = useState(step.required);
  const [autoAdvance, setAutoAdvance] = useState(Boolean(step.autoAdvance));

  // Choice options
  const [options, setOptions] = useState<QualificationOption[]>(step.options ?? []);

  // Yes/No config
  const [yesLabel, setYesLabel] = useState(step.yesNoConfig?.yesLabel ?? 'Yes');
  const [noLabel, setNoLabel] = useState(step.yesNoConfig?.noLabel ?? 'No');
  const [yesFlagSeverity, setYesFlagSeverity] = useState<ClinicalFlagSeverity>(
    step.yesNoConfig?.yesFlagSeverity ?? 'none',
  );
  const [yesFlagReason, setYesFlagReason] = useState(step.yesNoConfig?.yesFlagReason ?? '');
  const [askDetailOnYes, setAskDetailOnYes] = useState(Boolean(step.yesNoConfig?.askDetailOnYes));

  // Interstitial config
  const [intEyebrow, setIntEyebrow] = useState(step.interstitial?.eyebrow ?? '');
  const [intStatValue, setIntStatValue] = useState(step.interstitial?.statValue ?? '');
  const [intStatLabel, setIntStatLabel] = useState(step.interstitial?.statLabel ?? '');
  const [intBullets, setIntBullets] = useState((step.interstitial?.bullets ?? []).join('\n'));
  const [intTrustNote, setIntTrustNote] = useState(step.interstitial?.trustNote ?? '');

  // Scale config
  const [scaleMin, setScaleMin] = useState(String(step.scaleConfig?.min ?? 1));
  const [scaleMax, setScaleMax] = useState(String(step.scaleConfig?.max ?? 5));
  const [scaleLow, setScaleLow] = useState(step.scaleConfig?.lowLabel ?? 'Low');
  const [scaleHigh, setScaleHigh] = useState(step.scaleConfig?.highLabel ?? 'High');

  // Text config
  const [textPlaceholder, setTextPlaceholder] = useState(step.textConfig?.placeholder ?? '');
  const [textChips, setTextChips] = useState((step.textConfig?.quickChips ?? []).join(', '));
  const [textMultiline, setTextMultiline] = useState(step.textConfig?.multiline ?? true);

  // Conditional branching
  const [hasCondition, setHasCondition] = useState(Boolean(step.showIf));
  const [condStepId, setCondStepId] = useState(
    step.showIf?.stepId ?? priorSteps[0]?.id ?? '',
  );
  const [condOp, setCondOp] = useState<ConditionOperator>(step.showIf?.operator ?? 'equals');
  const [condVal, setCondVal] = useState(String(step.showIf?.value ?? 'yes'));

  const updateOption = (optId: string, patch: Partial<QualificationOption>) => {
    setOptions((prev) => prev.map((o) => (o.id === optId ? { ...o, ...patch } : o)));
  };

  const handleSave = () => {
    const next: QualificationStep = {
      ...step,
      sectionLabel: sectionLabel.trim() || undefined,
      title: title.trim() || step.title,
      subtitle: subtitle.trim() || undefined,
      whyWeAsk: whyWeAsk.trim() || undefined,
      reassuranceNote: reassuranceNote.trim() || undefined,
      required,
      autoAdvance,
      showIf:
        hasCondition && condStepId
          ? {
              stepId: condStepId,
              operator: condOp,
              value: condOp === 'bmi_gte' || condOp === 'bmi_lt' ? Number(condVal) || 25 : condVal,
            }
          : undefined,
    };

    if (step.type === 'single_choice' || step.type === 'multi_choice') {
      next.options = options.filter((o) => o.label.trim().length > 0);
    }
    if (step.type === 'yes_no') {
      next.yesNoConfig = {
        yesLabel: yesLabel.trim() || 'Yes',
        noLabel: noLabel.trim() || 'No',
        yesFlagSeverity,
        yesFlagReason: yesFlagReason.trim() || undefined,
        askDetailOnYes,
      };
    }
    if (step.type === 'interstitial') {
      next.interstitial = {
        eyebrow: intEyebrow.trim() || undefined,
        statValue: intStatValue.trim() || undefined,
        statLabel: intStatLabel.trim() || undefined,
        bullets: intBullets
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        trustNote: intTrustNote.trim() || undefined,
      };
    }
    if (step.type === 'scale_rating') {
      next.scaleConfig = {
        min: Math.max(1, Number(scaleMin) || 1),
        max: Math.min(10, Math.max(2, Number(scaleMax) || 5)),
        lowLabel: scaleLow.trim() || 'Low',
        highLabel: scaleHigh.trim() || 'High',
      };
    }
    if (step.type === 'text_input') {
      next.textConfig = {
        ...step.textConfig,
        placeholder: textPlaceholder.trim() || undefined,
        multiline: textMultiline,
        quickChips: textChips
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
    }

    onSave(next);
  };

  return (
    <DetailSheet
      visible
      onClose={onClose}
      title={`Edit ${QUALIFICATION_STEP_TYPE_META[step.type].shortLabel}`}
      subtitle="Customize question copy, safety rules, and conditional logic"
    >
      <View className="gap-4 pb-4 pt-1">
        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[12px] text-ink-secondary">
            Section Label (Eyebrow)
          </Text>
          <TextInput
            value={sectionLabel}
            onChangeText={setSectionLabel}
            placeholder="e.g. CLINICAL SAFETY"
            placeholderTextColor={Palette.inkMuted}
            className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
          />
        </View>

        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[12px] text-ink-secondary">
            Question / Headline *
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            multiline
            className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[15px] text-ink"
          />
        </View>

        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[12px] text-ink-secondary">
            Subtitle / Guidance
          </Text>
          <TextInput
            value={subtitle}
            onChangeText={setSubtitle}
            multiline
            placeholder="Optional supporting sentence…"
            placeholderTextColor={Palette.inkMuted}
            className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
          />
        </View>

        {/* CHOICE OPTIONS EDITOR */}
        {step.type === 'single_choice' || step.type === 'multi_choice' ? (
          <View className="gap-2.5">
            <SectionHeader
              title="Choices & Clinical Rules"
              actionLabel="+ Add Option"
              onActionPress={() =>
                setOptions((prev) => [
                  ...prev,
                  { id: makeOptionId(), label: `Option ${prev.length + 1}` },
                ])
              }
              className="mb-0"
            />
            {options.map((opt) => (
              <View
                key={opt.id}
                className="gap-2 rounded-2xl border border-border bg-surface p-3"
              >
                <View className="flex-row items-center gap-2">
                  <TextInput
                    value={opt.label}
                    onChangeText={(label) => updateOption(opt.id, { label })}
                    placeholder="Option label"
                    className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans-semibold text-[13px] text-ink"
                  />
                  <Pressable
                    onPress={() => setOptions((prev) => prev.filter((o) => o.id !== opt.id))}
                    className="h-9 w-9 items-center justify-center rounded-xl bg-rose-50"
                  >
                    <Trash2 size={14} color={Palette.roseText} />
                  </Pressable>
                </View>

                <TextInput
                  value={opt.subtitle ?? ''}
                  onChangeText={(sub) => updateOption(opt.id, { subtitle: sub || undefined })}
                  placeholder="Optional helper subtitle"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[12px] text-ink"
                />

                {/* Safety flag selector per option */}
                <View className="flex-row flex-wrap items-center gap-1.5">
                  {(['none', 'review', 'disqualify'] as const).map((sev) => {
                    const active = (opt.flagSeverity ?? 'none') === sev;
                    return (
                      <Pressable
                        key={sev}
                        onPress={() => updateOption(opt.id, { flagSeverity: sev })}
                        className={cn(
                          'rounded-full border px-2.5 py-1',
                          active
                            ? sev === 'disqualify'
                              ? 'border-rose-700 bg-rose-700'
                              : sev === 'review'
                                ? 'border-amber-700 bg-amber-600'
                                : 'border-forest bg-forest'
                            : 'border-border bg-white',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[11px]',
                            active ? 'text-white' : 'text-ink-secondary',
                          )}
                        >
                          {sev === 'none'
                            ? 'Safe'
                            : sev === 'review'
                              ? 'Flag Review'
                              : 'Contraindication'}
                        </Text>
                      </Pressable>
                    );
                  })}

                  {step.type === 'multi_choice' ? (
                    <Pressable
                      onPress={() => updateOption(opt.id, { isExclusive: !opt.isExclusive })}
                      className={cn(
                        'rounded-full border px-2.5 py-1',
                        opt.isExclusive ? 'border-sky-700 bg-sky-700' : 'border-border bg-white',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[11px]',
                          opt.isExclusive ? 'text-white' : 'text-ink-secondary',
                        )}
                      >
                        Exclusive (None)
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                {opt.flagSeverity && opt.flagSeverity !== 'none' ? (
                  <TextInput
                    value={opt.flagReason ?? ''}
                    onChangeText={(flagReason) => updateOption(opt.id, { flagReason })}
                    placeholder="Clinical flag note shown to Sir Larry…"
                    placeholderTextColor={Palette.inkMuted}
                    className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-sans text-[12px] text-amber-900"
                  />
                ) : null}

                {/* Optional program recommendation per option */}
                {programs.length > 0 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View className="flex-row gap-1.5 pt-0.5">
                      <Pressable
                        onPress={() => updateOption(opt.id, { recommendProgramId: undefined })}
                        className={cn(
                          'rounded-full border px-2.5 py-1',
                          !opt.recommendProgramId
                            ? 'border-brand-700 bg-brand-50'
                            : 'border-border bg-white',
                        )}
                      >
                        <Text className="font-sans text-[10px] text-ink-secondary">
                          No program override
                        </Text>
                      </Pressable>
                      {programs.map((p) => {
                        const sel = opt.recommendProgramId === p.id;
                        return (
                          <Pressable
                            key={p.id}
                            onPress={() => updateOption(opt.id, { recommendProgramId: p.id })}
                            className={cn(
                              'rounded-full border px-2.5 py-1',
                              sel ? 'border-forest bg-forest' : 'border-border bg-white',
                            )}
                          >
                            <Text
                              className={cn(
                                'font-sans-medium text-[10px]',
                                sel ? 'text-white' : 'text-ink-secondary',
                              )}
                            >
                              → {p.title}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </ScrollView>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* YES/NO EDITOR */}
        {step.type === 'yes_no' ? (
          <View className="gap-3 rounded-2xl border border-border bg-surface p-3.5">
            <View className="flex-row gap-2">
              <TextInput
                value={yesLabel}
                onChangeText={setYesLabel}
                placeholder="Yes label"
                className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
              />
              <TextInput
                value={noLabel}
                onChangeText={setNoLabel}
                placeholder="No label"
                className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
              />
            </View>
            <View className="flex-row gap-1.5">
              {(['none', 'review', 'disqualify'] as const).map((sev) => (
                <Pressable
                  key={sev}
                  onPress={() => setYesFlagSeverity(sev)}
                  className={cn(
                    'flex-1 items-center rounded-full border py-1.5',
                    yesFlagSeverity === sev ? 'border-forest bg-forest' : 'border-border bg-white',
                  )}
                >
                  <Text
                    className={cn(
                      'font-sans-semibold text-[11px]',
                      yesFlagSeverity === sev ? 'text-white' : 'text-ink-secondary',
                    )}
                  >
                    Yes = {sev === 'none' ? 'Safe' : sev === 'review' ? 'Review' : 'Disqualify'}
                  </Text>
                </Pressable>
              ))}
            </View>
            {yesFlagSeverity !== 'none' ? (
              <TextInput
                value={yesFlagReason}
                onChangeText={setYesFlagReason}
                placeholder="Reason shown in clinical review…"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-sans text-[12px] text-amber-900"
              />
            ) : null}
            <View className="flex-row items-center justify-between">
              <Text className="font-sans-semibold text-[13px] text-ink">
                Ask for follow-up details if Yes
              </Text>
              <Switch
                value={askDetailOnYes}
                onValueChange={setAskDetailOnYes}
                trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        ) : null}

        {/* INTERSTITIAL EDITOR */}
        {step.type === 'interstitial' ? (
          <View className="gap-2.5 rounded-2xl border border-border bg-surface p-3.5">
            <TextInput
              value={intEyebrow}
              onChangeText={setIntEyebrow}
              placeholder="Eyebrow (e.g. CLINICAL STANDARD)"
              className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
            />
            <View className="flex-row gap-2">
              <TextInput
                value={intStatValue}
                onChangeText={setIntStatValue}
                placeholder="Stat (e.g. 94%)"
                className="w-28 rounded-xl border border-border bg-white px-3 py-2 font-sans-bold text-[13px] text-ink"
              />
              <TextInput
                value={intStatLabel}
                onChangeText={setIntStatLabel}
                placeholder="Stat explanation"
                className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
              />
            </View>
            <TextInput
              value={intBullets}
              onChangeText={setIntBullets}
              multiline
              placeholder="Bullets (one per line)"
              className="min-h-[72px] rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
            />
            <TextInput
              value={intTrustNote}
              onChangeText={setIntTrustNote}
              placeholder="Clinical disclaimer note"
              className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[12px] text-ink"
            />
          </View>
        ) : null}

        {/* SCALE EDITOR */}
        {step.type === 'scale_rating' ? (
          <View className="gap-2 rounded-2xl border border-border bg-surface p-3.5">
            <View className="flex-row gap-2">
              <TextInput
                value={scaleMin}
                onChangeText={setScaleMin}
                keyboardType="numeric"
                placeholder="Min"
                className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
              />
              <TextInput
                value={scaleMax}
                onChangeText={setScaleMax}
                keyboardType="numeric"
                placeholder="Max (up to 10)"
                className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
              />
            </View>
            <View className="flex-row gap-2">
              <TextInput
                value={scaleLow}
                onChangeText={setScaleLow}
                placeholder="Low label"
                className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
              />
              <TextInput
                value={scaleHigh}
                onChangeText={setScaleHigh}
                placeholder="High label"
                className="flex-1 rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
              />
            </View>
          </View>
        ) : null}

        {/* TEXT INPUT EDITOR */}
        {step.type === 'text_input' ? (
          <View className="gap-2.5 rounded-2xl border border-border bg-surface p-3.5">
            <TextInput
              value={textPlaceholder}
              onChangeText={setTextPlaceholder}
              placeholder="Placeholder text"
              className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
            />
            <TextInput
              value={textChips}
              onChangeText={setTextChips}
              placeholder="Quick-fill chips (comma-separated, e.g. None, Metformin)"
              className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
            />
            <View className="flex-row items-center justify-between">
              <Text className="font-sans-semibold text-[13px] text-ink">Multiline text box</Text>
              <Switch
                value={textMultiline}
                onValueChange={setTextMultiline}
                trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        ) : null}

        {/* TRUST MICROCOPY & WHY WE ASK */}
        <View className="gap-2">
          <Text className="font-sans-semibold text-[12px] text-ink-secondary">
            “Why do we ask this?” Clinical Tooltip (Optional)
          </Text>
          <TextInput
            value={whyWeAsk}
            onChangeText={setWhyWeAsk}
            multiline
            placeholder="Builds trust on sensitive medical questions…"
            placeholderTextColor={Palette.inkMuted}
            className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
          />
          <Text className="font-sans-semibold text-[12px] text-ink-secondary">
            Privacy Reassurance Footer (Optional)
          </Text>
          <TextInput
            value={reassuranceNote}
            onChangeText={setReassuranceNote}
            placeholder="e.g. Encrypted & reviewed only by Sir Larry’s medical team"
            placeholderTextColor={Palette.inkMuted}
            className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
          />
        </View>

        {/* BEHAVIOR TOGGLES */}
        <View className="gap-2 rounded-2xl border border-border bg-surface p-3.5">
          <View className="flex-row items-center justify-between">
            <Text className="font-sans-semibold text-[13px] text-ink">Required Step</Text>
            <Switch
              value={required}
              onValueChange={setRequired}
              trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
              thumbColor="#FFFFFF"
            />
          </View>
          {step.type === 'single_choice' || step.type === 'yes_no' ? (
            <View className="flex-row items-center justify-between border-t border-border/60 pt-2">
              <Text className="font-sans-semibold text-[13px] text-ink">
                Auto-Advance on Tap (Hims/Hers style)
              </Text>
              <Switch
                value={autoAdvance}
                onValueChange={setAutoAdvance}
                trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                thumbColor="#FFFFFF"
              />
            </View>
          ) : null}
        </View>

        {/* CONDITIONAL BRANCHING LOGIC */}
        {priorSteps.length > 0 ? (
          <View className="gap-2.5 rounded-2xl border border-border bg-surface p-3.5">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <GitBranch size={14} color={Palette.brand700} />
                <Text className="font-sans-semibold text-[13px] text-ink">
                  Conditional Branching
                </Text>
              </View>
              <Switch
                value={hasCondition}
                onValueChange={setHasCondition}
                trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                thumbColor="#FFFFFF"
              />
            </View>

            {hasCondition ? (
              <View className="gap-2 border-t border-border/60 pt-2">
                <Text className="font-sans text-[12px] text-ink-secondary">
                  Only show this step when answer to:
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-1.5">
                    {priorSteps.map((ps) => {
                      const active = condStepId === ps.id;
                      return (
                        <Pressable
                          key={ps.id}
                          onPress={() => setCondStepId(ps.id)}
                          className={cn(
                            'rounded-full border px-3 py-1.5',
                            active ? 'border-forest bg-forest' : 'border-border bg-white',
                          )}
                        >
                          <Text
                            numberOfLines={1}
                            className={cn(
                              'font-sans-semibold text-[11px]',
                              active ? 'text-white' : 'text-ink-secondary',
                            )}
                          >
                            {ps.title.slice(0, 26)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>

                <View className="flex-row gap-1.5">
                  {(['equals', 'includes', 'not_equals', 'bmi_gte'] as const).map((op) => (
                    <Pressable
                      key={op}
                      onPress={() => setCondOp(op)}
                      className={cn(
                        'rounded-full border px-2.5 py-1',
                        condOp === op ? 'border-forest bg-forest' : 'border-border bg-white',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[11px]',
                          condOp === op ? 'text-white' : 'text-ink-secondary',
                        )}
                      >
                        {op}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <TextInput
                  value={condVal}
                  onChangeText={setCondVal}
                  placeholder="Expected option id, 'yes', or BMI number"
                  className="rounded-xl border border-border bg-white px-3 py-2 font-sans text-[13px] text-ink"
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <Button label="Save Step Changes" fullWidth onPress={handleSave} />
      </View>
    </DetailSheet>
  );
}
