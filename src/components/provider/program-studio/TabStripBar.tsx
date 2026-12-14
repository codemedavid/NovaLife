import { Edit3, Plus } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import type { ProgramTab } from '@/types/programOs';

interface TabStripBarProps {
  tabs: ProgramTab[];
  activeTab?: ProgramTab;
  blockCountsByTab: Record<string, number>;
  editable: boolean;
  onSelectTab: (tabId: string) => void;
  onAddTab: () => void;
  onEditTab: (tab: ProgramTab) => void;
}

/**
 * Clean, single-row client-mirrored tab strip.
 * Tapping an inactive tab selects it; tapping the edit icon on the active tab opens Tab Settings
 * (rename, layout, reorder, delete) without cluttering the canvas.
 */
export function TabStripBar({
  tabs,
  activeTab,
  blockCountsByTab,
  editable,
  onSelectTab,
  onAddTab,
  onEditTab,
}: TabStripBarProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab?.id;
        const count = blockCountsByTab[tab.id] ?? 0;

        return (
          <View
            key={tab.id}
            className={cn(
              'flex-row items-center rounded-full border',
              isActive
                ? 'border-forest bg-forest'
                : 'border-border bg-white',
            )}
          >
            <Pressable
              onPress={() => onSelectTab(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              className="flex-row items-center gap-2 py-2.5 pl-4 pr-3"
            >
              <Text
                className={cn(
                  'font-sans-semibold text-[13px]',
                  isActive ? 'text-white' : 'text-ink',
                )}
              >
                {tab.title}
              </Text>
              {tab.layout !== 'logs' ? (
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className={cn(
                    'font-sans-medium text-[12px]',
                    isActive ? 'text-white/75' : 'text-ink-muted',
                  )}
                >
                  {count}
                </Text>
              ) : null}
            </Pressable>

            {isActive && editable ? (
              <Pressable
                onPress={() => onEditTab(tab)}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${tab.title} tab`}
                className="mr-1.5 h-7 w-7 items-center justify-center rounded-full bg-white/15 active:bg-white/25"
              >
                <Edit3 size={12} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        );
      })}

      {editable ? (
        <Pressable
          onPress={onAddTab}
          accessibilityRole="button"
          accessibilityLabel="Add new program tab"
          className="flex-row items-center gap-1.5 rounded-full border border-dashed border-brand-400 bg-transparent px-3.5 py-2.5 active:bg-brand-50"
        >
          <Plus size={14} color={Palette.brand800} strokeWidth={2.3} />
          <Text className="font-sans-semibold text-[13px] text-brand-800">Tab</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}
