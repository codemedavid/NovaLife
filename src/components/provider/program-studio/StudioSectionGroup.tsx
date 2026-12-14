import { ChevronRight, GitBranch, MoreHorizontal, Plus } from 'lucide-react-native';
import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { BlockTypeIcon } from '@/components/program/AgendaBlockRow';
import { Palette } from '@/constants/palette';
import { describeScheduleRule } from '@/engine/programEngine';
import { cn } from '@/lib/cn';
import {
  BLOCK_TYPE_META,
  type ProgramBlock,
  type ProgramSection,
  type ProgramTabLayout,
} from '@/types/programOs';

interface StudioSectionGroupProps {
  section: ProgramSection;
  blocks: ProgramBlock[];
  allBlocks: ProgramBlock[];
  tabLayout: ProgramTabLayout;
  stepStartNumber: number;
  editable: boolean;
  onEditSection: (section: ProgramSection) => void;
  onAddItem: (section: ProgramSection) => void;
  onEditBlock: (block: ProgramBlock) => void;
  onMoveBlock: (section: ProgramSection, blockId: string, direction: -1 | 1) => void;
  onDuplicateBlock: (blockId: string) => void;
  onToggleRequired: (blockId: string) => void;
  onDeleteBlock: (block: ProgramBlock) => void;
}

/**
 * Calm, Apple-inset section group:
 * - Clean section header with subtle "⋯" to rename/reorder/remove section
 * - Minimal item rows (tap row to edit, tap "⋯" for move/duplicate/required/delete)
 * - Quiet "+ Add item" row pinned at the bottom of the section
 */
export function StudioSectionGroup({
  section,
  blocks,
  allBlocks,
  tabLayout,
  stepStartNumber,
  editable,
  onEditSection,
  onAddItem,
  onEditBlock,
  onMoveBlock,
  onDuplicateBlock,
  onToggleRequired,
  onDeleteBlock,
}: StudioSectionGroupProps) {
  const openItemActions = (block: ProgramBlock, index: number) => {
    const actions: {
      text: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [
      { text: 'Edit Item', onPress: () => onEditBlock(block) },
    ];

    if (index > 0) {
      actions.push({ text: 'Move Up', onPress: () => onMoveBlock(section, block.id, -1) });
    }
    if (index < blocks.length - 1) {
      actions.push({ text: 'Move Down', onPress: () => onMoveBlock(section, block.id, 1) });
    }
    actions.push({ text: 'Duplicate', onPress: () => onDuplicateBlock(block.id) });
    actions.push({
      text: block.isRequired ? 'Mark as Optional' : 'Mark as Required',
      onPress: () => onToggleRequired(block.id),
    });
    actions.push({
      text: 'Remove Item',
      style: 'destructive',
      onPress: () => onDeleteBlock(block),
    });
    actions.push({ text: 'Cancel', style: 'cancel' });

    Alert.alert(block.title, BLOCK_TYPE_META[block.blockType].label, actions);
  };

  return (
    <View className="gap-2">
      {/* Section Header */}
      <View className="flex-row items-center justify-between px-1">
        <View className="flex-1 pr-2">
          <View className="flex-row items-center gap-2">
            <Text className="font-sans-semibold text-[13px] tracking-[0.2px] text-ink" numberOfLines={1}>
              {section.title}
            </Text>
            <Text
              style={{ fontVariant: ['tabular-nums'] }}
              className="font-sans-medium text-[12px] text-ink-muted"
            >
              {blocks.length}
            </Text>
          </View>
          {section.subtitle ? (
            <Text className="font-sans text-[12px] text-ink-muted" numberOfLines={1}>
              {section.subtitle}
            </Text>
          ) : null}
        </View>

        {editable ? (
          <Pressable
            onPress={() => onEditSection(section)}
            accessibilityRole="button"
            accessibilityLabel={`Edit section ${section.title}`}
            className="h-8 w-8 items-center justify-center rounded-full active:bg-stone/70"
          >
            <MoreHorizontal size={16} color={Palette.inkSecondary} />
          </Pressable>
        ) : null}
      </View>

      {/* Inset Group Card */}
      <View className="overflow-hidden rounded-[22px] border border-border/80 bg-white">
        {blocks.length === 0 ? (
          <View className="px-4 py-5">
            <Text className="font-sans text-[13px] text-ink-muted">
              No items in this section yet.
            </Text>
          </View>
        ) : (
          blocks.map((block, index) => {
            const scheduleLine = describeScheduleRule(block);
            const prerequisite = block.schedule.prerequisiteBlockId
              ? allBlocks.find((b) => b.id === block.schedule.prerequisiteBlockId)
              : undefined;

            return (
              <View
                key={block.id}
                className={cn(index > 0 && 'border-t border-border/60')}
              >
                <Pressable
                  onPress={() => (editable ? onEditBlock(block) : undefined)}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${block.title}`}
                  className="flex-row items-center gap-3 px-4 py-3.5 active:bg-surface"
                >
                  {/* Leading Step Number or Icon */}
                  {tabLayout === 'flow' ? (
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-forest">
                      <Text
                        style={{ fontVariant: ['tabular-nums'] }}
                        className="font-sans-semibold text-[12px] text-white"
                      >
                        {stepStartNumber + index}
                      </Text>
                    </View>
                  ) : (
                    <View className="h-8 w-8 items-center justify-center rounded-xl bg-brand-50">
                      <BlockTypeIcon blockType={block.blockType} color={Palette.brand700} size={15} />
                    </View>
                  )}

                  {/* Minimal Content: Title + 1 Quiet Metadata Line */}
                  <View className="flex-1 gap-0.5">
                    <Text
                      className="font-sans-semibold text-[15px] leading-[20px] text-ink"
                      numberOfLines={1}
                    >
                      {block.title}
                    </Text>

                    <Text
                      className="font-sans text-[12px] leading-[17px] text-ink-secondary"
                      numberOfLines={1}
                    >
                      {BLOCK_TYPE_META[block.blockType].shortLabel} · {scheduleLine}
                      {!block.isRequired ? ' · Optional' : ''}
                    </Text>

                    {prerequisite ? (
                      <View className="mt-0.5 flex-row items-center gap-1">
                        <GitBranch size={10} color={Palette.amberText} />
                        <Text
                          className="font-sans-medium text-[11px] text-amber-text"
                          numberOfLines={1}
                        >
                          Unlocks after {prerequisite.title}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Single Subtle Right Control */}
                  {editable ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation?.();
                        openItemActions(block, index);
                      }}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`More actions for ${block.title}`}
                      className="h-8 w-8 items-center justify-center rounded-full active:bg-stone/70"
                    >
                      <MoreHorizontal size={16} color={Palette.inkMuted} />
                    </Pressable>
                  ) : (
                    <ChevronRight size={15} color={Palette.inkMuted} />
                  )}
                </Pressable>
              </View>
            );
          })
        )}

        {/* Quiet "+ Add item" Footer Row */}
        {editable ? (
          <Pressable
            onPress={() => onAddItem(section)}
            accessibilityRole="button"
            accessibilityLabel={`Add item to ${section.title}`}
            className="flex-row items-center gap-2 border-t border-border/60 bg-surface/50 px-4 py-3 active:bg-brand-50/70"
          >
            <Plus size={14} color={Palette.brand700} strokeWidth={2.5} />
            <Text className="font-sans-semibold text-[13px] text-brand-800">Add item</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
