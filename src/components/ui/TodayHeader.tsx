import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { RoleSwitcherModal } from '@/components/ui/RoleSwitcherModal';
import {
  getClientPortrait,
  getNursePortrait,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { type ContainerWidthVariant, useResponsive } from '@/hooks/useResponsive';
import { useApp } from '@/store/AppContext';

interface TodayHeaderProps {
  title: string;
  eyebrow: string;
  rightAction?: React.ReactNode;
  containerVariant?: ContainerWidthVariant;
}

/**
 * Unboxed editorial screen header on the warm linen canvas.
 * Pairs a quiet eyebrow with Playfair Display serif typography and a real human portrait switcher.
 * Automatically aligns with ResponsiveContainer across phones, iPad, and Split View.
 */
export function TodayHeader({
  title,
  eyebrow,
  rightAction,
  containerVariant = 'standard',
}: TodayHeaderProps) {
  const { state, userProfile, activeClient, activeNurse } = useApp();
  const { isCompact, isTablet } = useResponsive();
  const [accountOpen, setAccountOpen] = useState(false);

  const actorName =
    userProfile?.fullName ||
    (state.role === 'provider'
      ? 'Sir Larry Novales'
      : state.role === 'nurse'
        ? activeNurse?.fullName ?? 'Nurse'
        : activeClient?.fullName ?? 'NovaLife');

  const avatarSource =
    state.role === 'provider'
      ? getSirLarryPortrait()
      : state.role === 'nurse'
        ? getNursePortrait(activeNurse?.id, activeNurse?.fullName)
        : getClientPortrait(activeClient?.id, activeClient?.fullName);

  return (
    <>
      <ResponsiveContainer variant={containerVariant}>
        <View
          className="flex-row items-end justify-between"
          style={{
            paddingTop: isTablet ? 18 : 10,
            paddingBottom: isTablet ? 18 : 16,
          }}
        >
          <View className="min-w-0 flex-1 pr-3">
            <Text
              numberOfLines={1}
              className="font-sans-semibold text-[11.5px] uppercase tracking-[1.1px] text-ink-muted"
            >
              {eyebrow}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={{
                fontSize: isTablet ? 36 : isCompact ? 27 : 32,
                lineHeight: isTablet ? 42 : isCompact ? 33 : 38,
              }}
              className="mt-0.5 font-serif tracking-[-0.2px] text-ink"
            >
              {title}
            </Text>
          </View>

          <View className="shrink-0 flex-row items-center gap-2">
            {rightAction}
            <Pressable
              onPress={() => setAccountOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Account for ${actorName}`}
              className="h-11 w-11 overflow-hidden rounded-full border-[1.5px] border-border bg-stone active:opacity-80"
              style={{
                shadowColor: '#0F1A14',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 6,
                elevation: 2,
              }}
            >
              <Image
                source={avatarSource}
                contentFit="cover"
                contentPosition="top"
                transition={200}
                style={{ width: '100%', height: '100%' }}
              />
            </Pressable>
          </View>
        </View>
      </ResponsiveContainer>

      <RoleSwitcherModal visible={accountOpen} onClose={() => setAccountOpen(false)} />
    </>
  );
}
