import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { cn } from '@/lib/cn';

interface SectionHeaderProps {
  title: string;
  meta?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  className?: string;
}

/**
 * Calm, sentence-case section label (replaces loud uppercase wide-tracked headers).
 */
export function SectionHeader({
  title,
  meta,
  actionLabel,
  onActionPress,
  className,
}: SectionHeaderProps) {
  return (
    <View className={cn('mb-3 flex-row items-baseline justify-between px-1', className)}>
      <Text className="font-sans-bold text-[16px] leading-[22px] text-ink">
        {title}
      </Text>
      {actionLabel && onActionPress ? (
        <Pressable
          onPress={onActionPress}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text className="font-sans-semibold text-[14px] text-brand-700">{actionLabel}</Text>
        </Pressable>
      ) : meta ? (
        <Text className="font-sans-medium text-[13px] text-ink-secondary">{meta}</Text>
      ) : null}
    </View>
  );
}
