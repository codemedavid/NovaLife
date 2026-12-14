import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { RoleSwitcherModal } from '@/components/ui/RoleSwitcherModal';
import { useApp } from '@/store/AppContext';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
}

function getInitials(label: string): string {
  const clean = label.replace(/,.*$/, '').trim();
  const parts = clean.split(/\s+/);
  if (parts.length === 0) return 'NL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Unboxed warm-linen editorial header shared by Provider & Nurse screens.
 * Eliminates the old boxed white header bar, uppercase brand eyebrow, and Sparkles pill.
 */
export function ScreenHeader({ title, subtitle }: ScreenHeaderProps) {
  const { state, userProfile, activeClient, activeNurse } = useApp();
  const [accountOpen, setAccountOpen] = useState(false);

  const actorName =
    userProfile?.fullName ||
    (state.role === 'provider'
      ? 'Sir Larry Novales'
      : state.role === 'nurse'
        ? activeNurse?.fullName ?? 'Nurse'
        : activeClient?.fullName ?? 'Member');

  const roleLabel =
    state.role === 'provider'
      ? 'CEO · Nutritionist, Dietitian & Trainer'
      : state.role === 'nurse'
        ? 'Nurse Dispatch'
        : 'Client';

  return (
    <>
      <View className="flex-row items-end justify-between bg-surface px-5 pb-3 pt-2">
        <View className="flex-1 pr-3">
          <Text className="font-sans-medium text-[14px] leading-[19px] text-ink-secondary">
            {subtitle ?? roleLabel}
          </Text>
          <Text
            numberOfLines={1}
            className="mt-0.5 font-serif text-[28px] leading-[34px] tracking-[-0.2px] text-ink"
          >
            {title}
          </Text>
        </View>

        <Pressable
          onPress={() => setAccountOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Account (${actorName})`}
          className="h-11 w-11 items-center justify-center rounded-full border border-border bg-white active:bg-stone"
        >
          <Text className="font-sans-bold text-[13px] text-forest">{getInitials(actorName)}</Text>
        </Pressable>
      </View>

      <RoleSwitcherModal visible={accountOpen} onClose={() => setAccountOpen(false)} />
    </>
  );
}
