import * as Haptics from 'expo-haptics';
import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { useResponsive } from '@/hooks/useResponsive';
import { cn } from '@/lib/cn';

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}

/**
 * Tactile iOS-style segmented control on a warm stone track.
 * Scales smoothly from compact 320pt Slide Over panes up to full iPad layouts.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const { isCompact, isTablet } = useResponsive();

  return (
    <View className={cn('flex-row rounded-[14px] bg-stone p-1', className)}>
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            onPress={() => {
              if (!active) {
                if (Platform.OS === 'ios' || Platform.OS === 'android') {
                  void Haptics.selectionAsync();
                }
                onChange(opt.key);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={cn(
              'flex-1 items-center justify-center rounded-[10px]',
              isTablet ? 'min-h-[42px] px-4' : isCompact ? 'min-h-[36px] px-1.5' : 'min-h-[38px] px-2.5',
              active ? 'bg-white' : 'bg-transparent',
            )}
            style={
              active
                ? {
                    shadowColor: '#121C17',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.06,
                    shadowRadius: 3,
                    elevation: 1,
                  }
                : undefined
            }
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
              className={cn(
                isCompact ? 'text-[12.5px]' : 'text-[14px]',
                active ? 'font-sans-semibold text-ink' : 'font-sans-medium text-ink-secondary',
              )}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
