import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';

interface ListRowProps {
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  /** Softens row contrast for completed/logged items (Apple Health Medications pattern). */
  dimmed?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  className?: string;
}

/**
 * Standard mobile grouped list row (>= 56pt height) with clear 3-zone anatomy:
 * Leading visual anchor -> Primary + Secondary text -> Trailing control or disclosure chevron.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  showChevron = false,
  dimmed = false,
  onPress,
  accessibilityLabel,
  className,
}: ListRowProps) {
  const content = (
    <View
      className={cn(
        'min-h-[58px] flex-row items-center gap-3 px-4 py-3',
        className,
      )}
    >
      {leading ? <View className="items-center justify-center">{leading}</View> : null}

      <View className="flex-1 pr-2">
        <Text
          numberOfLines={1}
          className={cn(
            'font-sans-semibold text-[16px] leading-[22px]',
            dimmed ? 'text-ink-secondary' : 'text-ink',
          )}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={2}
            className={cn(
              'mt-0.5 font-sans text-[14px] leading-[20px]',
              dimmed ? 'text-ink-muted' : 'text-ink-secondary',
            )}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {trailing ? <View className="items-center justify-center">{trailing}</View> : null}

      {showChevron ? (
        <ChevronRight size={17} color={Palette.inkMuted} strokeWidth={2} />
      ) : null}
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      className="active:bg-black/[0.03]"
    >
      {content}
    </Pressable>
  );
}
