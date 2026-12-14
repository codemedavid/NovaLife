import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import type { ProgramTab, ProgramTabLayout } from '@/types/programOs';

const TAB_PRESETS: { title: string; layout: ProgramTabLayout; subtitle: string }[] = [
  { title: 'Course Flow', layout: 'flow', subtitle: 'Step-by-step daily actions & unlocks' },
  { title: 'Peptide Pathway', layout: 'flow', subtitle: 'Guided peptide intros & dosing' },
  { title: 'Protocols', layout: 'collection', subtitle: 'Active compounds & instructions' },
  { title: 'Resources', layout: 'collection', subtitle: 'Videos, playbooks & travel guides' },
  { title: 'Nutrition', layout: 'collection', subtitle: 'Meal prep blueprints & swaps' },
  { title: 'Progress', layout: 'logs', subtitle: 'Adherence & check-in trends' },
];

const LAYOUT_OPTIONS: { key: ProgramTabLayout; label: string; hint: string }[] = [
  {
    key: 'flow',
    label: 'Step-by-Step Flow',
    hint: 'Numbered cards with progress bar and optional prerequisite unlocks.',
  },
  {
    key: 'collection',
    label: 'Library / Group',
    hint: 'Open collection of cards clients can browse anytime (guides, videos, meals).',
  },
  {
    key: 'logs',
    label: 'Progress & Logs',
    hint: 'Automatically displays adherence split, outcome trend, and check-in history.',
  },
];

interface TabEditorSheetProps {
  visible: boolean;
  editingTab: ProgramTab | null;
  tabIndex?: number;
  totalTabs?: number;
  onClose: () => void;
  onSave: (input: { id?: string; title: string; subtitle?: string; layout: ProgramTabLayout }) => void;
  onReorder?: (direction: -1 | 1) => void;
  onDelete?: () => void;
}

export function TabEditorSheet(props: TabEditorSheetProps) {
  if (!props.visible) return null;
  const formKey = props.editingTab?.id ?? 'new-tab';
  return <TabEditorSheetContent key={formKey} {...props} />;
}

function TabEditorSheetContent({
  visible,
  editingTab,
  tabIndex = 0,
  totalTabs = 1,
  onClose,
  onSave,
  onReorder,
  onDelete,
}: TabEditorSheetProps) {
  const [title, setTitle] = useState(editingTab?.title ?? '');
  const [subtitle, setSubtitle] = useState(editingTab?.subtitle ?? '');
  const [layout, setLayout] = useState<ProgramTabLayout>(editingTab?.layout ?? 'flow');

  const canSave = title.trim().length > 0;

  return (
    <DetailSheet
      visible={visible}
      onClose={onClose}
      title={editingTab ? `Edit “${editingTab.title}”` : 'New Program Tab'}
      subtitle="Tabs become the top navigation pills inside the client’s program workspace."
      footer={
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <Button label="Cancel" variant="outline" fullWidth onPress={onClose} />
          </View>
          <View className="flex-[1.6]">
            <Button
              label={editingTab ? 'Save Tab' : 'Add Tab'}
              fullWidth
              disabled={!canSave}
              onPress={() => {
                if (!canSave) return;
                onSave({
                  id: editingTab?.id,
                  title: title.trim(),
                  subtitle: subtitle.trim() || undefined,
                  layout,
                });
              }}
            />
          </View>
        </View>
      }
    >
      <View className="gap-5 pb-4">
        {!editingTab ? (
          <View className="gap-2">
            <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-ink-muted">
              Quick Presets
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {TAB_PRESETS.map((preset) => {
                const selected = title === preset.title && layout === preset.layout;
                return (
                  <Pressable
                    key={preset.title}
                    onPress={() => {
                      setTitle(preset.title);
                      setSubtitle(preset.subtitle);
                      setLayout(preset.layout);
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1.5',
                      selected
                        ? 'border-forest bg-forest'
                        : 'border-border bg-surface active:bg-stone',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[12px]',
                        selected ? 'text-white' : 'text-ink',
                      )}
                    >
                      {preset.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[12px] text-ink">Tab Name</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Course Flow, Resources, Protocols"
            placeholderTextColor="#9CA3AF"
            className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
          />
        </View>

        <View className="gap-2">
          <Text className="font-sans-semibold text-[12px] text-ink">How should clients see this tab?</Text>
          <View className="gap-2">
            {LAYOUT_OPTIONS.map((opt) => {
              const active = layout === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setLayout(opt.key)}
                  className={cn(
                    'rounded-2xl border px-4 py-3',
                    active ? 'border-forest bg-brand-50/70' : 'border-border bg-white',
                  )}
                >
                  <Text
                    className={cn(
                      'font-sans-semibold text-[14px]',
                      active ? 'text-forest' : 'text-ink',
                    )}
                  >
                    {opt.label}
                  </Text>
                  <Text className="mt-0.5 font-sans text-[12px] leading-[17px] text-ink-secondary">
                    {opt.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[12px] text-ink">
            Short Description <Text className="font-sans text-ink-muted">(Optional)</Text>
          </Text>
          <TextInput
            value={subtitle}
            onChangeText={setSubtitle}
            placeholder="Shown below the tab heading"
            placeholderTextColor="#9CA3AF"
            className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
          />
        </View>

        {editingTab ? (
          <View className="gap-2.5 border-t border-border/70 pt-3">
            {totalTabs > 1 && onReorder ? (
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => onReorder(-1)}
                  disabled={tabIndex <= 0}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface py-2.5',
                    tabIndex <= 0 && 'opacity-35',
                  )}
                >
                  <ArrowLeft size={14} color={Palette.ink} />
                  <Text className="font-sans-semibold text-[13px] text-ink">Move Left</Text>
                </Pressable>
                <Pressable
                  onPress={() => onReorder(1)}
                  disabled={tabIndex >= totalTabs - 1}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface py-2.5',
                    tabIndex >= totalTabs - 1 && 'opacity-35',
                  )}
                >
                  <ArrowRight size={14} color={Palette.ink} />
                  <Text className="font-sans-semibold text-[13px] text-ink">Move Right</Text>
                </Pressable>
              </View>
            ) : null}

            {totalTabs > 1 && onDelete ? (
              <Button
                label="Delete Tab"
                variant="danger"
                size="sm"
                fullWidth
                icon={<Trash2 size={14} color={Palette.roseText} />}
                onPress={onDelete}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </DetailSheet>
  );
}
