import { Image, type ImageSource } from 'expo-image';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Droplets,
  Navigation,
  Sparkles,
} from 'lucide-react-native';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { EditorialMedia } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';

export type ProviderFocusKind = 'drift' | 'intake' | 'visit' | 'refill' | 'clear';

export interface ProviderFocusHeroProps {
  kind: ProviderFocusKind;
  eyebrow: string;
  metaLabel?: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  onPrimaryAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  portraitSource?: ImageSource;
  /** Practice-wide adherence or task progress footer (0 to 100) */
  footerLabel: string;
  footerPct: number;
}

/**
 * Human-anchored "One Big Thing" priority hero for Sir Larry's Overview.
 * Shares the exact botanical visual DNA of the client Today UpNextFocusCard,
 * surfacing the single highest-leverage clinical or operational priority right now.
 */
export function ProviderFocusHero({
  kind,
  eyebrow,
  metaLabel,
  title,
  subtitle,
  ctaLabel,
  onPrimaryAction,
  secondaryLabel,
  onSecondaryAction,
  portraitSource,
  footerLabel,
  footerPct,
}: ProviderFocusHeroProps) {
  const clampedRatio = Math.max(0, Math.min(1, footerPct / 100));
  const animatedProgress = useSharedValue(clampedRatio);

  useEffect(() => {
    animatedProgress.set(
      withTiming(clampedRatio, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [clampedRatio, animatedProgress]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(animatedProgress.value * 100)}%`,
  }));

  const isUrgent = kind === 'drift';
  const isClear = kind === 'clear';

  const EyebrowIcon = (() => {
    switch (kind) {
      case 'drift':
        return <AlertTriangle size={13} color={Palette.champagneSoft} />;
      case 'intake':
        return <ClipboardCheck size={13} color="#98D1B3" />;
      case 'visit':
        return <Navigation size={12} color="#98D1B3" />;
      case 'refill':
        return <Droplets size={13} color={Palette.champagneSoft} />;
      case 'clear':
        return <Sparkles size={13} color="#98D1B3" />;
    }
  })();

  const statusDotColor =
    kind === 'drift'
      ? '#E56B6F'
      : kind === 'intake' || kind === 'refill'
        ? Palette.champagne
        : '#5EB689';

  return (
    <Pressable
      onPress={onPrimaryAction}
      disabled={!onPrimaryAction}
      accessibilityRole="button"
      accessibilityLabel={`${eyebrow}: ${title}`}
      className="overflow-hidden rounded-[26px] bg-forest active:opacity-95"
      style={{
        shadowColor: '#0F1A14',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.14,
        shadowRadius: 20,
        elevation: 5,
      }}
    >
      {/* Warm editorial sunlight photography wash + scrim (matches Client UpNextFocusCard) */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={EditorialMedia.programs.executive}
          contentFit="cover"
          contentPosition="top"
          style={[StyleSheet.absoluteFill, { opacity: 0.22 }]}
        />
        <ScrimOverlay variant="hero" tint="#0E241B" />
      </View>

      <View className="p-5">
        {/* Top eyebrow + quiet meta caption */}
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            {EyebrowIcon}
            <Text
              className="font-sans-semibold text-[11px] uppercase tracking-[1px]"
              style={{ color: isUrgent ? Palette.champagneSoft : '#C2E3D0' }}
            >
              {eyebrow}
            </Text>
          </View>

          {metaLabel ? (
            <View
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                borderColor: 'rgba(255, 255, 255, 0.18)',
                borderWidth: 1,
              }}
              className="rounded-full px-2.5 py-0.5"
            >
              <Text className="font-sans-semibold text-[11px] text-white/90">{metaLabel}</Text>
            </View>
          ) : null}
        </View>

        {/* Portrait + serif headline */}
        <View className="mt-3.5 flex-row items-center gap-3.5">
          {portraitSource ? (
            <View className="relative">
              <View className="h-[54px] w-[54px] overflow-hidden rounded-full border-[1.5px] border-white/35 bg-forest-soft">
                <Image
                  source={portraitSource}
                  contentFit="cover"
                  contentPosition="top"
                  transition={200}
                  style={{ width: '100%', height: '100%' }}
                />
              </View>
              <View
                style={{ backgroundColor: statusDotColor }}
                className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-forest"
              />
            </View>
          ) : null}

          <View className="flex-1 gap-0.5">
            <View className="flex-row items-start gap-2">
              {isClear ? (
                <View className="mt-1">
                  <CheckCircle2 size={20} color="#98D1B3" />
                </View>
              ) : null}
              <Text
                numberOfLines={2}
                className="flex-1 font-serif text-[23px] leading-[28px] tracking-[-0.2px] text-white"
              >
                {title}
              </Text>
            </View>
            <Text numberOfLines={2} className="font-sans text-[13.5px] leading-[19px] text-white/75">
              {subtitle}
            </Text>
          </View>
        </View>

        {/* Primary white pill CTA + optional secondary quiet action */}
        {(ctaLabel && onPrimaryAction) || (secondaryLabel && onSecondaryAction) ? (
          <View className="mt-4 flex-row items-center gap-2.5">
            {ctaLabel && onPrimaryAction ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onPrimaryAction();
                }}
                accessibilityRole="button"
                accessibilityLabel={ctaLabel}
                className="min-h-[42px] flex-row items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 active:bg-surface"
              >
                <Text className="font-sans-bold text-[13.5px] text-forest">{ctaLabel}</Text>
                <ArrowRight size={14} color={Palette.forest} strokeWidth={2.4} />
              </Pressable>
            ) : null}

            {secondaryLabel && onSecondaryAction ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  onSecondaryAction();
                }}
                accessibilityRole="button"
                accessibilityLabel={secondaryLabel}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.12)',
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                  borderWidth: 1,
                }}
                className="min-h-[42px] flex-row items-center justify-center rounded-full px-4 py-2.5 active:bg-white/25"
              >
                <Text className="font-sans-semibold text-[13px] text-white">{secondaryLabel}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Calm linear practice progress footer */}
        <View className="mt-4 gap-2 border-t border-white/12 pt-3.5">
          <View className="flex-row items-center justify-between gap-2">
            <Text numberOfLines={1} className="flex-1 font-sans-medium text-[12px] text-white/75">
              {footerLabel}
            </Text>
            <Text
              style={{ fontVariant: ['tabular-nums'] }}
              className="font-sans-semibold text-[12px] text-brand-200"
            >
              {footerPct}%
            </Text>
          </View>
          <View className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <Animated.View
              style={progressFillStyle}
              className="h-full rounded-full bg-brand-300"
            />
          </View>
        </View>
      </View>
    </Pressable>
  );
}
