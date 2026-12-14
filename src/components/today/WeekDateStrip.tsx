import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { cn } from '@/lib/cn';

export interface WeekDaySummary {
  dateISO: string;
  dayShort: string;
  dayNumber: number;
  isToday: boolean;
  totalRequired: number;
  completedRequired: number;
}

interface WeekDateStripProps {
  days: WeekDaySummary[];
  selectedDateISO: string;
  onSelectDate: (dateISO: string) => void;
}

/**
 * Familiar 7-day horizontal calendar strip (Apple Fitness / Structured pattern).
 * Grounds the client in their week and shows quiet daily completion dots.
 */
export function WeekDateStrip({ days, selectedDateISO, onSelectDate }: WeekDateStripProps) {
  return (
    <View className="flex-row items-center justify-between gap-1.5">
      {days.map((day) => {
        const isSelected = day.dateISO === selectedDateISO;
        const isAllDone = day.totalRequired > 0 && day.completedRequired >= day.totalRequired;
        const isPartial = day.completedRequired > 0 && day.completedRequired < day.totalRequired;

        return (
          <Pressable
            key={day.dateISO}
            onPress={() => {
              if (!isSelected) {
                if (Platform.OS === 'ios' || Platform.OS === 'android') {
                  void Haptics.selectionAsync();
                }
                onSelectDate(day.dateISO);
              }
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${day.dayShort} ${day.dayNumber}${day.isToday ? ', today' : ''}`}
            className={cn(
              'flex-1 items-center rounded-[18px] py-2.5',
              isSelected
                ? 'bg-forest'
                : day.isToday
                  ? 'border border-brand-200 bg-brand-50'
                  : 'bg-transparent active:bg-stone/70',
            )}
          >
            <Text
              className={cn(
                'font-sans-medium text-[11px]',
                isSelected
                  ? 'text-brand-200'
                  : day.isToday
                    ? 'text-brand-700'
                    : 'text-ink-muted',
              )}
            >
              {day.dayShort}
            </Text>

            <Text
              style={{ fontVariant: ['tabular-nums'] }}
              className={cn(
                'mt-1 font-sans-bold text-[15px]',
                isSelected ? 'text-white' : 'text-ink',
              )}
            >
              {day.dayNumber}
            </Text>

            {/* Quiet momentum indicator dot */}
            <View className="mt-1.5 h-1.5 items-center justify-center">
              {isAllDone ? (
                <View
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isSelected ? 'bg-brand-300' : 'bg-brand-600',
                  )}
                />
              ) : isPartial ? (
                <View
                  className={cn(
                    'h-1.5 w-1.5 rounded-full border',
                    isSelected
                      ? 'border-brand-300 bg-brand-300/30'
                      : 'border-brand-600 bg-brand-200',
                  )}
                />
              ) : day.totalRequired > 0 ? (
                <View
                  className={cn(
                    'h-1 w-1 rounded-full',
                    isSelected ? 'bg-white/30' : 'bg-border',
                  )}
                />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
