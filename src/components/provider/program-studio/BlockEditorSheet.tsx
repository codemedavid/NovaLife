import {
  ChevronDown,
  ChevronUp,
  Lock,
  SlidersHorizontal,
  Sparkles,
  Unlock,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';

import { BlockTypeIcon } from '@/components/program/AgendaBlockRow';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { Palette } from '@/constants/palette';
import { COMPOUND_PRESETS } from '@/constants/programPresets';
import {
  buildBlockFromDraft,
  createDefaultBlockDraft,
  draftFromBlock,
  generateAutoSubtitle,
  resolveBlockTitle,
  summarizeScheduleAndRules,
  type AuthoringContext,
  type BlockEditorDraft,
} from '@/engine/programAuthoring';
import { cn } from '@/lib/cn';
import {
  BLOCK_TYPE_META,
  TIME_WINDOW_META,
  type ProgramBlock,
  type ProgramBlockType,
  type ProgramPhase,
  type ProgramSection,
  type ProgramTab,
  type RecurrenceKind,
  type TimeWindow,
} from '@/types/programOs';

const ALL_BLOCK_TYPES: ProgramBlockType[] = [
  'medication_protocol',
  'peptide_intro',
  'video_briefing',
  'daily_lifestyle_task',
  'resource_guide',
  'structured_checkin_log',
  'nurse_or_lab_milestone',
  'meal_prep_nutrition',
];

const RECURRENCE_OPTIONS: { key: RecurrenceKind; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'phase_always', label: 'Always Available' },
  { key: 'cycle_on_off', label: 'Cycle On/Off' },
  { key: 'weekly_days', label: 'Weekdays' },
  { key: 'once_on_day', label: 'Specific Day' },
];

const TIME_WINDOWS: TimeWindow[] = [
  'morning_fasted',
  'midday',
  'afternoon',
  'evening',
  'anytime',
];

const WEEKDAYS = [
  { day: 0, label: 'Sun' },
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
];

const ROUTES: ('SubQ Injection' | 'IM Injection' | 'Oral / Sublingual')[] = [
  'SubQ Injection',
  'IM Injection',
  'Oral / Sublingual',
];

const CHECKIN_METRIC_PRESETS = ['Afternoon Energy', 'Sleep Quality', 'Mental Clarity', 'Digestion'];

interface BlockEditorSheetProps {
  visible: boolean;
  initialBlockType: ProgramBlockType;
  editingBlock: ProgramBlock | null;
  context: AuthoringContext;
  tabs: ProgramTab[];
  sections?: ProgramSection[];
  phases: ProgramPhase[];
  allBlocks: ProgramBlock[];
  onClose: () => void;
  onSave: (block: ProgramBlock) => void;
}

export function BlockEditorSheet(props: BlockEditorSheetProps) {
  if (!props.visible) return null;
  const formKey = props.editingBlock?.id ?? `new-${props.initialBlockType}`;
  return <BlockEditorSheetContent key={formKey} {...props} />;
}

function BlockEditorSheetContent({
  visible,
  initialBlockType,
  editingBlock,
  context,
  tabs,
  sections = [],
  phases,
  allBlocks,
  onClose,
  onSave,
}: BlockEditorSheetProps) {
  const [draft, setDraft] = useState<BlockEditorDraft>(() =>
    editingBlock
      ? draftFromBlock(editingBlock, context)
      : createDefaultBlockDraft(initialBlockType, context),
  );
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const nonLogTabs = useMemo(() => tabs.filter((t) => t.layout !== 'logs'), [tabs]);
  const medicationBlocks = useMemo(
    () =>
      allBlocks.filter(
        (b): b is Extract<ProgramBlock, { blockType: 'medication_protocol' }> =>
          b.blockType === 'medication_protocol' && b.id !== editingBlock?.id,
      ),
    [allBlocks, editingBlock?.id],
  );
  const prerequisiteCandidates = useMemo(
    () => allBlocks.filter((b) => b.id !== editingBlock?.id),
    [allBlocks, editingBlock?.id],
  );

  const patch = <K extends keyof BlockEditorDraft>(key: K, value: BlockEditorDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const switchBlockType = (nextType: ProgramBlockType) => {
    const fresh = createDefaultBlockDraft(nextType, context);
    setDraft((prev) => ({
      ...fresh,
      title: prev.title,
      tabId: prev.tabId,
      phaseId: prev.phaseId,
    }));
  };

  const toggleWeekday = (day: number) => {
    setDraft((prev) => {
      const exists = prev.weekdays.includes(day);
      const next = exists ? prev.weekdays.filter((d) => d !== day) : [...prev.weekdays, day];
      return { ...prev, weekdays: next.length > 0 ? next : [day] };
    });
  };

  const previewTitle = resolveBlockTitle(draft) || `Untitled ${BLOCK_TYPE_META[draft.blockType].shortLabel}`;
  const previewSubtitle = draft.subtitle.trim() || generateAutoSubtitle(draft);
  const rulesSummary = summarizeScheduleAndRules(draft, { tabs, phases, blocks: allBlocks });
  const canSave = Boolean(resolveBlockTitle(draft));

  const handleSave = () => {
    const sortOrder = editingBlock ? editingBlock.sortOrder : allBlocks.length + 1;
    const result = buildBlockFromDraft(draft, { ...context, sortOrder });
    if (!result.ok) {
      Alert.alert('Check block details', result.errors.join('\n'));
      return;
    }
    onSave(result.block);
  };

  const meta = BLOCK_TYPE_META[draft.blockType];

  return (
    <DetailSheet
      visible={visible}
      onClose={onClose}
      title={editingBlock ? `Edit ${meta.shortLabel}` : `Add ${meta.shortLabel}`}
      subtitle={meta.description}
      footer={
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <Button label="Cancel" variant="outline" fullWidth onPress={onClose} />
          </View>
          <View className="flex-[1.7]">
            <Button
              label={editingBlock ? 'Save Changes' : 'Add Block'}
              fullWidth
              disabled={!canSave}
              onPress={handleSave}
            />
          </View>
        </View>
      }
    >
      <View className="gap-5 pb-4">
        {/* Live Client Card Mini-Preview */}
        <View className="flex-row items-center gap-3 rounded-[20px] border border-brand-200/80 bg-brand-50/50 px-3.5 py-3">
          <View className="h-9 w-9 items-center justify-center rounded-2xl bg-white">
            <BlockTypeIcon blockType={draft.blockType} color={Palette.brand700} size={17} />
          </View>
          <View className="flex-1">
            <Text className="font-sans-semibold text-[10px] uppercase tracking-[0.6px] text-brand-700">
              Client Card Preview
            </Text>
            <Text className="font-sans-semibold text-[14px] text-ink" numberOfLines={1}>
              {previewTitle}
            </Text>
            <Text className="font-sans text-[12px] text-ink-secondary" numberOfLines={1}>
              {previewSubtitle}
            </Text>
          </View>
        </View>

        {/* Block Type Picker (only when creating new) */}
        {!editingBlock ? (
          <View className="gap-1.5">
            <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-ink-muted">
              Block Type
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6 }}
            >
              {ALL_BLOCK_TYPES.map((t) => {
                const active = draft.blockType === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => switchBlockType(t)}
                    className={cn(
                      'flex-row items-center gap-1.5 rounded-full border px-3 py-1.5',
                      active ? 'border-forest bg-forest' : 'border-border bg-surface',
                    )}
                  >
                    <BlockTypeIcon
                      blockType={t}
                      color={active ? '#FFFFFF' : Palette.brand700}
                      size={12}
                    />
                    <Text
                      className={cn(
                        'font-sans-semibold text-[12px]',
                        active ? 'text-white' : 'text-ink',
                      )}
                    >
                      {BLOCK_TYPE_META[t].shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* ─── TIER 1: ESSENTIAL FIELDS (2-4 fields per block type) ─── */}
        <View className="gap-4">
          {draft.blockType === 'medication_protocol' ? (
            <>
              <View className="gap-2">
                <Text className="font-sans-semibold text-[12px] text-ink">
                  Compound Preset <Text className="font-sans text-ink-muted">(1-tap fill)</Text>
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {COMPOUND_PRESETS.map((preset) => {
                    const active =
                      draft.compoundName.toLowerCase() === preset.name.toLowerCase();
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => {
                          setDraft((prev) => ({
                            ...prev,
                            compoundName: preset.name,
                            title: prev.title.trim() ? prev.title : preset.name,
                            dosage: preset.dosage,
                            route: preset.route,
                            administeredBy: preset.administeredBy,
                            instructions: preset.instructions,
                          }));
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          active ? 'border-forest bg-forest' : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            active ? 'text-white' : 'text-ink',
                          )}
                        >
                          {preset.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Compound Name</Text>
                <TextInput
                  value={draft.compoundName}
                  onChangeText={(val) => {
                    setDraft((prev) => ({
                      ...prev,
                      compoundName: val,
                      title:
                        !prev.title || prev.title === prev.compoundName ? val : prev.title,
                    }));
                  }}
                  placeholder="e.g. NAD+ SubQ, BPC-157, Tirzepatide"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Dosage</Text>
                  <TextInput
                    value={draft.dosage}
                    onChangeText={(val) => patch('dosage', val)}
                    placeholder="e.g. 50 mg"
                    placeholderTextColor="#9CA3AF"
                    className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                  />
                </View>
                <View className="flex-1 gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Administered By</Text>
                  <View className="flex-row gap-1.5">
                    {(['self', 'nurse'] as const).map((who) => (
                      <Pressable
                        key={who}
                        onPress={() => patch('administeredBy', who)}
                        className={cn(
                          'flex-1 items-center rounded-2xl border py-3',
                          draft.administeredBy === who
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[13px]',
                            draft.administeredBy === who ? 'text-white' : 'text-ink',
                          )}
                        >
                          {who === 'self' ? 'Self' : 'Nurse'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Route</Text>
                <View className="flex-row flex-wrap gap-2">
                  {ROUTES.map((r) => (
                    <Pressable
                      key={r}
                      onPress={() => patch('route', r)}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        draft.route === r
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          draft.route === r ? 'text-white' : 'text-ink',
                        )}
                      >
                        {r}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Client Instructions</Text>
                <TextInput
                  value={draft.instructions}
                  onChangeText={(val) => patch('instructions', val)}
                  placeholder="How and when to administer..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                  className="min-h-[72px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </>
          ) : null}

          {draft.blockType === 'peptide_intro' ? (
            <>
              <View className="gap-2">
                <Text className="font-sans-semibold text-[12px] text-ink">
                  Peptide Preset <Text className="font-sans text-ink-muted">(1-tap fill)</Text>
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {COMPOUND_PRESETS.map((preset) => {
                    const active =
                      draft.compoundName.toLowerCase() === preset.name.toLowerCase();
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => {
                          setDraft((prev) => ({
                            ...prev,
                            compoundName: preset.name,
                            title: `Meet ${preset.name}`,
                            dosage: `${preset.dosage} · ${preset.frequency}`,
                            route: preset.route,
                            administeredBy: preset.administeredBy,
                          }));
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          active ? 'border-forest bg-forest' : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            active ? 'text-white' : 'text-ink',
                          )}
                        >
                          {preset.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Peptide Name</Text>
                <TextInput
                  value={draft.compoundName}
                  onChangeText={(val) => {
                    setDraft((prev) => ({
                      ...prev,
                      compoundName: val,
                      title:
                        !prev.title || prev.title === `Meet ${prev.compoundName}`
                          ? val
                            ? `Meet ${val}`
                            : ''
                          : prev.title,
                    }));
                  }}
                  placeholder="e.g. BPC-157"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Why Introduce This Now?</Text>
                <TextInput
                  value={draft.whyNow}
                  onChangeText={(val) => patch('whyNow', val)}
                  placeholder="Short clinical rationale shown to the client..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                  className="min-h-[70px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Dosage Overview</Text>
                <TextInput
                  value={draft.dosage}
                  onChangeText={(val) => patch('dosage', val)}
                  placeholder="e.g. 250 mcg SubQ · 5 days on / 2 off"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Client Unlock Mode</Text>
                <View className="flex-row gap-2">
                  {(
                    [
                      { key: 'self_unlock', label: 'Self-Unlock Protocol' },
                      { key: 'provider_consult', label: 'Require Consult' },
                    ] as const
                  ).map((mode) => (
                    <Pressable
                      key={mode.key}
                      onPress={() => patch('activationMode', mode.key)}
                      className={cn(
                        'flex-1 items-center rounded-2xl border py-2.5',
                        draft.activationMode === mode.key
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          draft.activationMode === mode.key ? 'text-white' : 'text-ink',
                        )}
                      >
                        {mode.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </>
          ) : null}

          {draft.blockType === 'video_briefing' ? (
            <>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Video Title</Text>
                <TextInput
                  value={draft.title}
                  onChangeText={(val) => patch('title', val)}
                  placeholder="e.g. Welcome to Week 1 & Injection Prep"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Speaker</Text>
                  <TextInput
                    value={draft.speaker}
                    onChangeText={(val) => patch('speaker', val)}
                    placeholder="Sir Larry, NP"
                    placeholderTextColor="#9CA3AF"
                    className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                  />
                </View>
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Length</Text>
                  <View className="flex-row gap-1">
                    {[60, 120, 180, 300].map((sec) => (
                      <Pressable
                        key={sec}
                        onPress={() => patch('durationSec', sec)}
                        className={cn(
                          'rounded-xl border px-2.5 py-3',
                          draft.durationSec === sec
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            draft.durationSec === sec ? 'text-white' : 'text-ink',
                          )}
                        >
                          {sec / 60}m
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Key Summary</Text>
                <TextInput
                  value={draft.transcriptSummary}
                  onChangeText={(val) => patch('transcriptSummary', val)}
                  placeholder="What will the client learn in this briefing?"
                  placeholderTextColor="#9CA3AF"
                  multiline
                  className="min-h-[72px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </>
          ) : null}

          {draft.blockType === 'resource_guide' ? (
            <>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Guide Title</Text>
                <TextInput
                  value={draft.title}
                  onChangeText={(val) => patch('title', val)}
                  placeholder="e.g. Cold-Chain Travel Checklist"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Format</Text>
                <View className="flex-row flex-wrap gap-2">
                  {(
                    [
                      { key: 'playbook', label: 'Playbook' },
                      { key: 'checklist', label: 'Checklist' },
                      { key: 'travel_card', label: 'Travel Card' },
                      { key: 'pdf_link', label: 'PDF Link' },
                    ] as const
                  ).map((f) => (
                    <Pressable
                      key={f.key}
                      onPress={() => patch('resourceFormat', f.key)}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        draft.resourceFormat === f.key
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          draft.resourceFormat === f.key ? 'text-white' : 'text-ink',
                        )}
                      >
                        {f.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">
                  Key Points <Text className="font-sans text-ink-muted">(one per line)</Text>
                </Text>
                <TextInput
                  value={draft.resourceBulletsText}
                  onChangeText={(val) => patch('resourceBulletsText', val)}
                  placeholder={'Pack insulated case with gel pack\nKeep vials in carry-on luggage'}
                  placeholderTextColor="#9CA3AF"
                  multiline
                  className="min-h-[84px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </>
          ) : null}

          {draft.blockType === 'meal_prep_nutrition' ? (
            <>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Nutrition Block Title</Text>
                <TextInput
                  value={draft.title}
                  onChangeText={(val) => patch('title', val)}
                  placeholder="e.g. High-Protein Executive Lunch"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Mode</Text>
                  <View className="flex-row gap-1.5">
                    {(
                      [
                        { key: 'daily_meal', label: 'Daily Meal' },
                        { key: 'weekly_prep', label: 'Weekly Prep' },
                      ] as const
                    ).map((m) => (
                      <Pressable
                        key={m.key}
                        onPress={() => patch('mealMode', m.key)}
                        className={cn(
                          'flex-1 items-center rounded-2xl border py-3',
                          draft.mealMode === m.key
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            draft.mealMode === m.key ? 'text-white' : 'text-ink',
                          )}
                        >
                          {m.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View className="w-28 gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Protein (g)</Text>
                  <TextInput
                    value={String(draft.proteinG)}
                    onChangeText={(val) => patch('proteinG', Number.parseInt(val, 10) || 0)}
                    keyboardType="number-pad"
                    className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                  />
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Meal / Prep Summary</Text>
                <TextInput
                  value={draft.prepSummary}
                  onChangeText={(val) => patch('prepSummary', val)}
                  placeholder="High-protein, low-glycemic blueprint..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                  className="min-h-[72px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </>
          ) : null}

          {draft.blockType === 'daily_lifestyle_task' ? (
            <>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Habit Title</Text>
                <TextInput
                  value={draft.title}
                  onChangeText={(val) => patch('title', val)}
                  placeholder="e.g. Morning Sunlight & Electrolytes"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Category</Text>
                <View className="flex-row flex-wrap gap-2">
                  {(['circadian', 'movement', 'recovery', 'focus', 'hydration'] as const).map(
                    (cat) => (
                      <Pressable
                        key={cat}
                        onPress={() => patch('habitCategory', cat)}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          draft.habitCategory === cat
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px] capitalize',
                            draft.habitCategory === cat ? 'text-white' : 'text-ink',
                          )}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    ),
                  )}
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Daily Cue</Text>
                <TextInput
                  value={draft.cue}
                  onChangeText={(val) => patch('cue', val)}
                  placeholder="e.g. Within 20 min of waking"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </>
          ) : null}

          {draft.blockType === 'structured_checkin_log' ? (
            <>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Check-In Title</Text>
                <TextInput
                  value={draft.title}
                  onChangeText={(val) => patch('title', val)}
                  placeholder="e.g. Afternoon Energy Check-In"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Primary Metric (1–5 Scale)</Text>
                <View className="flex-row flex-wrap gap-1.5 pb-1">
                  {CHECKIN_METRIC_PRESETS.map((preset) => (
                    <Pressable
                      key={preset}
                      onPress={() => patch('metricLabel', preset)}
                      className={cn(
                        'rounded-full border px-3 py-1',
                        draft.metricLabel === preset
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          draft.metricLabel === preset ? 'text-white' : 'text-ink',
                        )}
                      >
                        {preset}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={draft.metricLabel}
                  onChangeText={(val) => patch('metricLabel', val)}
                  placeholder="Custom metric name..."
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Question Prompt</Text>
                <TextInput
                  value={draft.checkinPrompt}
                  onChangeText={(val) => patch('checkinPrompt', val)}
                  placeholder="Rate your energy and clarity today"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </>
          ) : null}

          {draft.blockType === 'nurse_or_lab_milestone' ? (
            <>
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Milestone Title</Text>
                <TextInput
                  value={draft.title}
                  onChangeText={(val) => patch('title', val)}
                  placeholder="e.g. Week 4 Baseline Lab Panel"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Milestone Type</Text>
                <View className="flex-row flex-wrap gap-2">
                  {(
                    [
                      { key: 'home_nurse_visit', label: 'Home Nurse Visit' },
                      { key: 'telehealth_consult', label: 'Telehealth Consult' },
                      { key: 'lab_panel', label: 'Lab Panel' },
                    ] as const
                  ).map((m) => (
                    <Pressable
                      key={m.key}
                      onPress={() => patch('milestoneType', m.key)}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        draft.milestoneType === m.key
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          draft.milestoneType === m.key ? 'text-white' : 'text-ink',
                        )}
                      >
                        {m.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Recommended Action</Text>
                <TextInput
                  value={draft.recommendedAction}
                  onChangeText={(val) => patch('recommendedAction', val)}
                  placeholder="e.g. Book 30-min RN concierge visit for first SubQ dose"
                  placeholderTextColor="#9CA3AF"
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </>
          ) : null}
        </View>

        {/* ─── TIER 2: SCHEDULE, PLACEMENT & ADVANCED RULES (COLLAPSED BY DEFAULT) ─── */}
        <View className="overflow-hidden rounded-[22px] border border-border/90 bg-surface">
          <Pressable
            onPress={() => setAdvancedOpen((prev) => !prev)}
            accessibilityRole="button"
            className="flex-row items-center justify-between gap-3 px-4 py-3.5 active:bg-stone/50"
          >
            <View className="flex-1 flex-row items-center gap-2.5">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-white">
                <SlidersHorizontal size={14} color={Palette.forest} />
              </View>
              <View className="flex-1">
                <Text className="font-sans-semibold text-[13px] text-ink">
                  Schedule, Placement & Rules
                </Text>
                <Text className="font-sans text-[12px] text-ink-secondary" numberOfLines={2}>
                  {rulesSummary}
                </Text>
              </View>
            </View>
            {advancedOpen ? (
              <ChevronUp size={18} color={Palette.inkSecondary} />
            ) : (
              <ChevronDown size={18} color={Palette.inkSecondary} />
            )}
          </Pressable>

          {advancedOpen ? (
            <View className="gap-4 border-t border-border/80 bg-white px-4 py-4">
              {/* Recurrence */}
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Cadence</Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => patch('recurrence', opt.key)}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        draft.recurrence === opt.key
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          draft.recurrence === opt.key ? 'text-white' : 'text-ink',
                        )}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Conditional Recurrence Details */}
              {draft.recurrence === 'weekly_days' ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Active Weekdays</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {WEEKDAYS.map((w) => {
                      const active = draft.weekdays.includes(w.day);
                      return (
                        <Pressable
                          key={w.day}
                          onPress={() => toggleWeekday(w.day)}
                          className={cn(
                            'rounded-full border px-3 py-1.5',
                            active ? 'border-forest bg-forest' : 'border-border bg-surface',
                          )}
                        >
                          <Text
                            className={cn(
                              'font-sans-semibold text-[12px]',
                              active ? 'text-white' : 'text-ink',
                            )}
                          >
                            {w.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {draft.recurrence === 'cycle_on_off' ? (
                <View className="flex-row gap-3">
                  <View className="flex-1 gap-1">
                    <Text className="font-sans-semibold text-[12px] text-ink">Days On</Text>
                    <TextInput
                      value={String(draft.cycleOnDays)}
                      onChangeText={(v) => patch('cycleOnDays', Number.parseInt(v, 10) || 1)}
                      keyboardType="number-pad"
                      className="rounded-xl border border-border bg-surface px-3 py-2 font-sans text-[14px] text-ink"
                    />
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="font-sans-semibold text-[12px] text-ink">Days Off</Text>
                    <TextInput
                      value={String(draft.cycleOffDays)}
                      onChangeText={(v) => patch('cycleOffDays', Number.parseInt(v, 10) || 1)}
                      keyboardType="number-pad"
                      className="rounded-xl border border-border bg-surface px-3 py-2 font-sans text-[14px] text-ink"
                    />
                  </View>
                </View>
              ) : null}

              {/* Start / End Day */}
              <View className="flex-row gap-3">
                <View className="flex-1 gap-1">
                  <Text className="font-sans-semibold text-[12px] text-ink">
                    {draft.recurrence === 'once_on_day' ? 'Program Day' : 'Start Day'}
                  </Text>
                  <TextInput
                    value={String(draft.startDay)}
                    onChangeText={(v) => patch('startDay', Number.parseInt(v, 10) || 1)}
                    keyboardType="number-pad"
                    className="rounded-xl border border-border bg-surface px-3 py-2 font-sans text-[14px] text-ink"
                  />
                </View>
                {draft.recurrence !== 'once_on_day' ? (
                  <View className="flex-1 gap-1">
                    <Text className="font-sans-semibold text-[12px] text-ink">End Day</Text>
                    <TextInput
                      value={String(draft.endDay)}
                      onChangeText={(v) =>
                        patch('endDay', Number.parseInt(v, 10) || context.durationDays)
                      }
                      keyboardType="number-pad"
                      className="rounded-xl border border-border bg-surface px-3 py-2 font-sans text-[14px] text-ink"
                    />
                  </View>
                ) : null}
              </View>

              {/* Time Window */}
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">Time of Day</Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {TIME_WINDOWS.map((win) => (
                    <Pressable
                      key={win}
                      onPress={() => patch('timeWindow', win)}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        draft.timeWindow === win
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          draft.timeWindow === win ? 'text-white' : 'text-ink',
                        )}
                      >
                        {TIME_WINDOW_META[win].shortLabel}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Tab, Section & Phase Placement */}
              {nonLogTabs.length > 1 ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Assigned Tab</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {nonLogTabs.map((t) => (
                      <Pressable
                        key={t.id}
                        onPress={() => {
                          setDraft((prev) => ({ ...prev, tabId: t.id, sectionId: '' }));
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          draft.tabId === t.id
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            draft.tabId === t.id ? 'text-white' : 'text-ink',
                          )}
                        >
                          {t.title}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {sections.filter((s) => s.tabId === draft.tabId).length > 1 ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Section</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {sections
                      .filter((s) => s.tabId === draft.tabId)
                      .map((sec) => (
                        <Pressable
                          key={sec.id}
                          onPress={() => patch('sectionId', sec.id)}
                          className={cn(
                            'rounded-full border px-3 py-1.5',
                            draft.sectionId === sec.id
                              ? 'border-forest bg-forest'
                              : 'border-border bg-surface',
                          )}
                        >
                          <Text
                            className={cn(
                              'font-sans-semibold text-[12px]',
                              draft.sectionId === sec.id ? 'text-white' : 'text-ink',
                            )}
                          >
                            {sec.title}
                          </Text>
                        </Pressable>
                      ))}
                  </View>
                </View>
              ) : null}

              {phases.length > 1 ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Phase</Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {phases.map((p) => (
                      <Pressable
                        key={p.id}
                        onPress={() => {
                          setDraft((prev) => ({
                            ...prev,
                            phaseId: p.id,
                            startDay: p.startDay,
                            endDay: p.endDay,
                          }));
                        }}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          draft.phaseId === p.id
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            draft.phaseId === p.id ? 'text-white' : 'text-ink',
                          )}
                        >
                          Phase {p.phaseIndex} (D{p.startDay}–{p.endDay})
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Prerequisite Unlock */}
              {prerequisiteCandidates.length > 0 ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">
                    Unlock After Completing
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    <Pressable
                      onPress={() => patch('prerequisiteBlockId', '')}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        !draft.prerequisiteBlockId
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          !draft.prerequisiteBlockId ? 'text-white' : 'text-ink',
                        )}
                      >
                        No Prerequisite
                      </Text>
                    </Pressable>
                    {prerequisiteCandidates.map((cand) => (
                      <Pressable
                        key={cand.id}
                        onPress={() => patch('prerequisiteBlockId', cand.id)}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          draft.prerequisiteBlockId === cand.id
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            draft.prerequisiteBlockId === cand.id ? 'text-white' : 'text-ink',
                          )}
                        >
                          {cand.title}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {/* Authority & Required */}
              <View className="flex-row items-center justify-between rounded-2xl border border-border/80 bg-surface px-3.5 py-2.5">
                <View className="flex-1 pr-3">
                  <Text className="font-sans-semibold text-[13px] text-ink">
                    Required for Progress
                  </Text>
                  <Text className="font-sans text-[11px] text-ink-muted">
                    Counts toward daily adherence score
                  </Text>
                </View>
                <Switch
                  value={draft.isRequired}
                  onValueChange={(v) => patch('isRequired', v)}
                  trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View className="flex-row gap-2">
                {(
                  [
                    { key: 'clinician_locked', label: 'Clinician-Locked', icon: Lock },
                    { key: 'client_flexible', label: 'Client-Flexible', icon: Unlock },
                  ] as const
                ).map((auth) => {
                  const Icon = auth.icon;
                  const active = draft.authority === auth.key;
                  return (
                    <Pressable
                      key={auth.key}
                      onPress={() => patch('authority', auth.key)}
                      className={cn(
                        'flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border py-2.5',
                        active ? 'border-forest bg-forest' : 'border-border bg-surface',
                      )}
                    >
                      <Icon size={13} color={active ? '#FFFFFF' : Palette.inkSecondary} />
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          active ? 'text-white' : 'text-ink',
                        )}
                      >
                        {auth.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Optional Custom Title / Subtitle Override */}
              <View className="gap-1.5">
                <Text className="font-sans-semibold text-[12px] text-ink">
                  Custom Card Subtitle{' '}
                  <Text className="font-sans text-ink-muted">(blank = auto-generated)</Text>
                </Text>
                <TextInput
                  value={draft.subtitle}
                  onChangeText={(val) => patch('subtitle', val)}
                  placeholder={generateAutoSubtitle(draft)}
                  placeholderTextColor="#9CA3AF"
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                />
              </View>

              {/* Block-type specific optional extras */}
              {draft.blockType === 'peptide_intro' && medicationBlocks.length > 0 ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">
                    Linked Protocol Block to Unlock
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    <Pressable
                      onPress={() => patch('linkedProtocolBlockId', '')}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        !draft.linkedProtocolBlockId
                          ? 'border-forest bg-forest'
                          : 'border-border bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          !draft.linkedProtocolBlockId ? 'text-white' : 'text-ink',
                        )}
                      >
                        None
                      </Text>
                    </Pressable>
                    {medicationBlocks.map((mb) => (
                      <Pressable
                        key={mb.id}
                        onPress={() => patch('linkedProtocolBlockId', mb.id)}
                        className={cn(
                          'rounded-full border px-3 py-1.5',
                          draft.linkedProtocolBlockId === mb.id
                            ? 'border-forest bg-forest'
                            : 'border-border bg-surface',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            draft.linkedProtocolBlockId === mb.id ? 'text-white' : 'text-ink',
                          )}
                        >
                          {mb.title}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {draft.blockType === 'peptide_intro' ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Safety Note</Text>
                  <TextInput
                    value={draft.safetyNote}
                    onChangeText={(val) => patch('safetyNote', val)}
                    className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                  />
                </View>
              ) : null}

              {draft.blockType === 'meal_prep_nutrition' ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Travel Swap</Text>
                  <TextInput
                    value={draft.travelSwap}
                    onChangeText={(val) => patch('travelSwap', val)}
                    className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                  />
                </View>
              ) : null}

              {draft.blockType === 'structured_checkin_log' ? (
                <View className="flex-row gap-3">
                  <View className="w-28 gap-1">
                    <Text className="font-sans-semibold text-[12px] text-ink">Alert Below</Text>
                    <TextInput
                      value={String(draft.alertBelow)}
                      onChangeText={(v) => patch('alertBelow', Number.parseInt(v, 10) || 2)}
                      keyboardType="number-pad"
                      className="rounded-xl border border-border bg-surface px-3 py-2 font-sans text-[13px] text-ink"
                    />
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="font-sans-semibold text-[12px] text-ink">
                      Symptom Tags (comma-separated)
                    </Text>
                    <TextInput
                      value={draft.symptomTagsText}
                      onChangeText={(v) => patch('symptomTagsText', v)}
                      className="rounded-xl border border-border bg-surface px-3 py-2 font-sans text-[13px] text-ink"
                    />
                  </View>
                </View>
              ) : null}

              {draft.blockType === 'video_briefing' ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Video URL</Text>
                  <TextInput
                    value={draft.videoUrl}
                    onChangeText={(v) => patch('videoUrl', v)}
                    autoCapitalize="none"
                    className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                  />
                </View>
              ) : null}

              {draft.blockType === 'resource_guide' ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">External PDF / Link URL</Text>
                  <TextInput
                    value={draft.resourceUrl}
                    onChangeText={(v) => patch('resourceUrl', v)}
                    placeholder="https://..."
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                  />
                </View>
              ) : null}

              {draft.blockType === 'nurse_or_lab_milestone' ? (
                <View className="gap-1.5">
                  <Text className="font-sans-semibold text-[12px] text-ink">Prep Instructions</Text>
                  <TextInput
                    value={draft.prepInstructions}
                    onChangeText={(v) => patch('prepInstructions', v)}
                    className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[13px] text-ink"
                  />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {!advancedOpen ? (
          <View className="flex-row items-center gap-1.5 px-1">
            <Sparkles size={12} color={Palette.brand700} />
            <Text className="font-sans text-[11px] text-ink-muted">
              Tab, phase, pillar, and schedule defaults are already set for you.
            </Text>
          </View>
        ) : null}
      </View>
    </DetailSheet>
  );
}
