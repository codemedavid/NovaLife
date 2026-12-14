import { Eye, Minus, Plus } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AgendaBlockRow } from '@/components/program/AgendaBlockRow';
import {
  ProgramBlockDetailSheet,
  type BlockDetailNavigation,
} from '@/components/program/ProgramBlockDetailSheet';
import { Palette } from '@/constants/palette';
import {
  addDaysISO,
  materializeDailyAgenda,
  type MaterializedAgendaItem,
} from '@/engine/programEngine';
import { cn } from '@/lib/cn';
import type { ProgramEnrollment, ProgramTemplate, ProgramVersion } from '@/types/domain';

interface ClientPreviewPaneProps {
  program: ProgramTemplate;
  version: ProgramVersion;
}

const PREVIEW_START_ISO = '2026-12-09';

export function ClientPreviewPane({ program, version }: ClientPreviewPaneProps) {
  const [previewDay, setPreviewDay] = useState(1);
  const [selectedItem, setSelectedItem] = useState<MaterializedAgendaItem | null>(null);

  const clampedDay = Math.max(1, Math.min(version.durationDays, previewDay));
  const previewDateISO = addDaysISO(PREVIEW_START_ISO, clampedDay - 1);

  const agenda = useMemo(() => {
    const mockEnrollment: ProgramEnrollment = {
      id: 'preview-enr',
      clientId: 'preview-client',
      programId: program.id,
      programVersionId: version.id,
      status: 'active',
      startDate: PREVIEW_START_ISO,
      timezone: 'America/Los_Angeles',
      pausedDaysTotal: 0,
      assignedBy: 'provider',
      clinicianNotes: '',
    };
    return materializeDailyAgenda({
      clientId: 'preview-client',
      dateISO: previewDateISO,
      programs: [program],
      versions: [version],
      enrollments: [mockEnrollment],
      overrides: [],
      logs: [],
    });
  }, [program, version, previewDateISO]);

  const quickDays = useMemo(() => {
    const candidates = [1, 7, 15, Math.min(28, version.durationDays), version.durationDays];
    return Array.from(new Set(candidates.filter((d) => d >= 1 && d <= version.durationDays)));
  }, [version.durationDays]);

  const allItems = useMemo(
    () => [...agenda.pinnedBriefings, ...agenda.items],
    [agenda.pinnedBriefings, agenda.items],
  );
  const selectedIndex = selectedItem
    ? allItems.findIndex((i) => i.block.id === selectedItem.block.id)
    : -1;

  const navigation: BlockDetailNavigation | undefined =
    selectedIndex >= 0
      ? {
          contextLabel: `Day ${clampedDay} Preview`,
          currentIndex: selectedIndex,
          total: allItems.length,
          previousTitle: selectedIndex > 0 ? allItems[selectedIndex - 1].block.title : undefined,
          nextTitle:
            selectedIndex < allItems.length - 1 ? allItems[selectedIndex + 1].block.title : undefined,
          onPrevious:
            selectedIndex > 0 ? () => setSelectedItem(allItems[selectedIndex - 1]) : undefined,
          onNext:
            selectedIndex < allItems.length - 1
              ? () => setSelectedItem(allItems[selectedIndex + 1])
              : undefined,
        }
      : undefined;

  return (
    <View className="gap-4">
      <View className="gap-3 rounded-[22px] border border-border/80 bg-white p-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className="h-8 w-8 items-center justify-center rounded-full bg-brand-50">
              <Eye size={15} color={Palette.brand700} />
            </View>
            <View>
              <Text className="font-sans-semibold text-[14px] text-ink">
                Live Client Day Preview
              </Text>
              <Text className="font-sans text-[12px] text-ink-muted">
                Tap any block to inspect the client’s sheet
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-1.5">
            <Pressable
              onPress={() => setPreviewDay((d) => Math.max(1, d - 1))}
              disabled={clampedDay <= 1}
              className={cn(
                'h-8 w-8 items-center justify-center rounded-full border border-border bg-surface',
                clampedDay <= 1 && 'opacity-30',
              )}
            >
              <Minus size={14} color={Palette.ink} />
            </Pressable>
            <View className="min-w-[66px] items-center rounded-full bg-forest px-3 py-1">
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-semibold text-[12px] text-white"
              >
                Day {clampedDay}
              </Text>
            </View>
            <Pressable
              onPress={() => setPreviewDay((d) => Math.min(version.durationDays, d + 1))}
              disabled={clampedDay >= version.durationDays}
              className={cn(
                'h-8 w-8 items-center justify-center rounded-full border border-border bg-surface',
                clampedDay >= version.durationDays && 'opacity-30',
              )}
            >
              <Plus size={14} color={Palette.ink} />
            </Pressable>
          </View>
        </View>

        <View className="flex-row flex-wrap gap-1.5">
          {quickDays.map((day) => {
            const active = clampedDay === day;
            return (
              <Pressable
                key={day}
                onPress={() => setPreviewDay(day)}
                className={cn(
                  'rounded-full border px-3 py-1',
                  active ? 'border-forest bg-forest' : 'border-border bg-surface',
                )}
              >
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className={cn(
                    'font-sans-semibold text-[12px]',
                    active ? 'text-white' : 'text-ink-secondary',
                  )}
                >
                  Day {day}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {allItems.length === 0 ? (
        <View className="items-center gap-2 rounded-[22px] border border-border/70 bg-white px-6 py-10">
          <Text className="font-serif text-[20px] text-ink">Nothing scheduled on Day {clampedDay}</Text>
          <Text className="text-center font-sans text-[13px] leading-[19px] text-ink-secondary">
            Blocks set to “Always available” appear in their tab, while daily, weekday, and cycle
            blocks materialize here on matching days.
          </Text>
        </View>
      ) : (
        <View className="gap-2.5">
          <Text className="px-1 font-sans-semibold text-[12px] uppercase tracking-[0.7px] text-ink-muted">
            {allItems.length} Scheduled {allItems.length === 1 ? 'Block' : 'Blocks'} on Day {clampedDay}
          </Text>
          {allItems.map((item) => (
            <AgendaBlockRow
              key={item.block.id}
              item={item}
              onOpenDetail={() => setSelectedItem(item)}
            />
          ))}
        </View>
      )}

      <ProgramBlockDetailSheet
        visible={Boolean(selectedItem)}
        item={selectedItem}
        readOnly
        onClose={() => setSelectedItem(null)}
        navigation={navigation}
      />
    </View>
  );
}
