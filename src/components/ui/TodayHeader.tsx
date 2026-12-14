import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { RoleSwitcherModal } from '@/components/ui/RoleSwitcherModal';
import {
  getClientPortrait,
  getNursePortrait,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { useApp } from '@/store/AppContext';

interface TodayHeaderProps {
  title: string;
  eyebrow: string;
  rightAction?: React.ReactNode;
}

/**
 * Unboxed editorial screen header on the warm linen canvas.
 * Pairs a quiet eyebrow with Playfair Display serif typography and a real human portrait switcher.
 */
export function TodayHeader({ title, eyebrow, rightAction }: TodayHeaderProps) {
  const { state, userProfile, activeClient, activeNurse } = useApp();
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
      <View className="flex-row items-end justify-between px-5 pb-4 pt-2.5">
        <View className="flex-1 pr-3">
          <Text className="font-sans-semibold text-[11.5px] uppercase tracking-[1.1px] text-ink-muted">
            {eyebrow}
          </Text>
          <Text className="mt-0.5 font-serif text-[32px] leading-[38px] tracking-[-0.2px] text-ink">
            {title}
          </Text>
        </View>

        <View className="flex-row items-center gap-2.5">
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

      <RoleSwitcherModal visible={accountOpen} onClose={() => setAccountOpen(false)} />
    </>
  );
}
