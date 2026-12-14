import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import type { ProgramSection } from '@/types/programOs';

const SECTION_PRESETS = [
  'Onboarding',
  'Daily Protocol',
  'Peptide Pathway',
  'Lifestyle & Habits',
  'Nutrition & Prep',
  'Guides & Videos',
  'Check-Ins & Labs',
];

interface SectionEditorSheetProps {
  visible: boolean;
  editingSection: ProgramSection | null;
  sectionIndex: number;
  totalSections: number;
  canDelete: boolean;
  onClose: () => void;
  onSave: (input: { id?: string; title: string; subtitle?: string }) => void;
  onReorder?: (direction: -1 | 1) => void;
  onDelete?: () => void;
}

export function SectionEditorSheet(props: SectionEditorSheetProps) {
  if (!props.visible) return null;
  const formKey = props.editingSection?.id ?? 'new-section';
  return <SectionEditorSheetContent key={formKey} {...props} />;
}

function SectionEditorSheetContent({
  visible,
  editingSection,
  sectionIndex,
  totalSections,
  canDelete,
  onClose,
  onSave,
  onReorder,
  onDelete,
}: SectionEditorSheetProps) {
  const [title, setTitle] = useState(editingSection?.title ?? '');
  const [subtitle, setSubtitle] = useState(editingSection?.subtitle ?? '');

  const canSave = title.trim().length > 0;
  const isVirtualDefault = Boolean(editingSection?.id.endsWith(':sec-default'));

  return (
    <DetailSheet
      visible={visible}
      onClose={onClose}
      title={editingSection ? 'Edit Section' : 'New Section'}
      subtitle="Sections group related items cleanly inside this tab."
      footer={
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <Button label="Cancel" variant="outline" fullWidth onPress={onClose} />
          </View>
          <View className="flex-[1.6]">
            <Button
              label={editingSection ? 'Save Section' : 'Add Section'}
              fullWidth
              disabled={!canSave}
              onPress={() => {
                if (!canSave) return;
                onSave({
                  id: editingSection?.id,
                  title: title.trim(),
                  subtitle: subtitle.trim() || undefined,
                });
              }}
            />
          </View>
        </View>
      }
    >
      <View className="gap-5 pb-4">
        {!editingSection ? (
          <View className="gap-2">
            <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-ink-muted">
              Quick Presets
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {SECTION_PRESETS.map((preset) => {
                const active = title === preset;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => setTitle(preset)}
                    className={cn(
                      'rounded-full border px-3 py-1.5',
                      active
                        ? 'border-forest bg-forest'
                        : 'border-border bg-surface active:bg-stone',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[12px]',
                        active ? 'text-white' : 'text-ink',
                      )}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[12px] text-ink">Section Title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Week 1 · Onboarding, Daily Protocol"
            placeholderTextColor="#9CA3AF"
            className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
          />
        </View>

        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[12px] text-ink">
            Helper Note <Text className="font-sans text-ink-muted">(Optional)</Text>
          </Text>
          <TextInput
            value={subtitle}
            onChangeText={setSubtitle}
            placeholder="Short guidance shown under the section heading"
            placeholderTextColor="#9CA3AF"
            className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
          />
        </View>

        {editingSection && !isVirtualDefault ? (
          <View className="gap-2.5 border-t border-border/70 pt-3">
            {totalSections > 1 && onReorder ? (
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => onReorder(-1)}
                  disabled={sectionIndex <= 0}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface py-2.5',
                    sectionIndex <= 0 && 'opacity-35',
                  )}
                >
                  <ArrowUp size={14} color={Palette.ink} />
                  <Text className="font-sans-semibold text-[13px] text-ink">Move Up</Text>
                </Pressable>
                <Pressable
                  onPress={() => onReorder(1)}
                  disabled={sectionIndex >= totalSections - 1}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-border bg-surface py-2.5',
                    sectionIndex >= totalSections - 1 && 'opacity-35',
                  )}
                >
                  <ArrowDown size={14} color={Palette.ink} />
                  <Text className="font-sans-semibold text-[13px] text-ink">Move Down</Text>
                </Pressable>
              </View>
            ) : null}

            {canDelete && onDelete ? (
              <Button
                label="Remove Section"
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
