import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { RoleSwitcherModal } from '@/components/ui/RoleSwitcherModal';
import { type ContainerWidthVariant, useResponsive } from '@/hooks/useResponsive';
import { useApp } from '@/store/AppContext';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  containerVariant?: ContainerWidthVariant;
}

function getInitials(label: string): string {
  const clean = label.replace(/,.*$/, '').trim();
  const parts = clean.split(/\s+/);
  if (parts.length === 0) return 'NL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Unboxed warm-linen editorial header shared across inbox and portal views.
 */
export function ScreenHeader({
  title,
  subtitle,
  containerVariant = 'standard',
}: ScreenHeaderProps) {
  const { state, userProfile, activeClient, activeNurse } = useApp();
  const { isCompact, isTablet } = useResponsive();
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
      <ResponsiveContainer variant={containerVariant} className="bg-surface">
        <View
          className="flex-row items-end justify-between"
          style={{
            paddingTop: isTablet ? 16 : 8,
            paddingBottom: isTablet ? 16 : 12,
          }}
        >
          <View className="min-w-0 flex-1 pr-3">
            <Text
              numberOfLines={1}
              className="font-sans-medium text-[14px] leading-[19px] text-ink-secondary"
            >
              {subtitle ?? roleLabel}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={{
                fontSize: isTablet ? 34 : isCompact ? 26 : 28,
                lineHeight: isTablet ? 40 : isCompact ? 32 : 34,
              }}
              className="mt-0.5 font-serif tracking-[-0.2px] text-ink"
            >
              {title}
            </Text>
          </View>

          <Pressable
            onPress={() => setAccountOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Account (${actorName})`}
            className="h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-white active:bg-stone"
          >
            <Text className="font-sans-bold text-[13px] text-forest">{getInitials(actorName)}</Text>
          </Pressable>
        </View>
      </ResponsiveContainer>

      <RoleSwitcherModal visible={accountOpen} onClose={() => setAccountOpen(false)} />
    </>
  );
}
