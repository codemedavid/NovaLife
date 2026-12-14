import React from 'react';
import { Text, View } from 'react-native';

export type BadgeTone = 'green' | 'amber' | 'blue' | 'rose' | 'neutral' | 'dark';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, { bg: string; text: string }> = {
  green: { bg: 'bg-brand-100', text: 'text-brand-800' },
  amber: { bg: 'bg-amber-50 border border-amber-200', text: 'text-amber-800' },
  blue: { bg: 'bg-sky-50 border border-sky-200', text: 'text-sky-800' },
  rose: { bg: 'bg-rose-50 border border-rose-200', text: 'text-rose-700' },
  neutral: { bg: 'bg-surface border border-border', text: 'text-ink-secondary' },
  dark: { bg: 'bg-brand-900', text: 'text-white' },
};

export function Badge({ label, tone = 'green' }: BadgeProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <View className={`self-start rounded-full px-3 py-1 ${styles.bg}`}>
      <Text className={`font-sans-semibold text-[13px] leading-[17px] ${styles.text}`}>
        {label}
      </Text>
    </View>
  );
}
