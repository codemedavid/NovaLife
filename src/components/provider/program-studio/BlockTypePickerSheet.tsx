import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { BlockTypeIcon } from '@/components/program/AgendaBlockRow';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { Palette } from '@/constants/palette';
import { BLOCK_TYPE_META, type ProgramBlockType } from '@/types/programOs';

const ITEM_GROUPS: { heading: string; types: ProgramBlockType[] }[] = [
  {
    heading: 'Clinical & Peptides',
    types: ['medication_protocol', 'peptide_intro', 'nurse_or_lab_milestone'],
  },
  {
    heading: 'Daily Routine & Tracking',
    types: ['daily_lifestyle_task', 'meal_prep_nutrition', 'structured_checkin_log'],
  },
  {
    heading: 'Education & Guides',
    types: ['video_briefing', 'resource_guide'],
  },
];

interface BlockTypePickerSheetProps {
  visible: boolean;
  sectionTitle?: string;
  onClose: () => void;
  onSelectType: (type: ProgramBlockType) => void;
}

export function BlockTypePickerSheet({
  visible,
  sectionTitle,
  onClose,
  onSelectType,
}: BlockTypePickerSheetProps) {
  return (
    <DetailSheet
      visible={visible}
      onClose={onClose}
      title="Add Item"
      subtitle={sectionTitle ? `Adding to “${sectionTitle}”` : 'Choose what clients will see'}
    >
      <View className="gap-5 pb-4">
        {ITEM_GROUPS.map((group) => (
          <View key={group.heading} className="gap-2">
            <Text className="px-1 font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-ink-muted">
              {group.heading}
            </Text>
            <View className="overflow-hidden rounded-[20px] border border-border/80 bg-white">
              {group.types.map((type, idx) => {
                const meta = BLOCK_TYPE_META[type];
                return (
                  <Pressable
                    key={type}
                    onPress={() => onSelectType(type)}
                    className={`flex-row items-center gap-3 px-4 py-3.5 active:bg-surface ${
                      idx > 0 ? 'border-t border-border/60' : ''
                    }`}
                  >
                    <View className="h-9 w-9 items-center justify-center rounded-2xl bg-brand-50">
                      <BlockTypeIcon blockType={type} color={Palette.brand700} size={17} />
                    </View>
                    <View className="flex-1">
                      <Text className="font-sans-semibold text-[14px] text-ink">
                        {meta.label}
                      </Text>
                      <Text
                        className="font-sans text-[12px] leading-[17px] text-ink-secondary"
                        numberOfLines={1}
                      >
                        {meta.description}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={Palette.inkMuted} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    </DetailSheet>
  );
}
