import { Image, type ImageSource } from 'expo-image';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  MessageCircle,
  Phone,
  Play,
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

export type FocusCardKind = 'visit' | 'action' | 'briefing' | 'complete' | 'empty';
export type VisitArrivalStage = 'confirmed' | 'prepping' | 'en_route' | 'arrived';

export interface UpNextFocusProps {
  kind: FocusCardKind;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  onPrimaryAction?: () => void;
  onCardPress?: () => void;
  completedCount: number;
  totalCount: number;
  dayCaption?: string;
  /** Real portrait (e.g. assigned nurse or clinician) */
  portraitSource?: ImageSource;
  /** Optional ritual/program square thumbnail for non-visit focus cards */
  thumbnailSource?: ImageSource;
  /** Live 4-stage arrival progress for home nurse visits */
  visitStage?: VisitArrivalStage;
  /** Real connection actions directly on the hero card */
  onCall?: () => void;
  onMessage?: () => void;
}

const ARRIVAL_STAGES: { key: VisitArrivalStage; label: string }[] = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'prepping', label: 'Prepping' },
  { key: 'en_route', label: 'En Route' },
  { key: 'arrived', label: 'Arrived' },
];

function getStageIndex(stage: VisitArrivalStage): number {
  const idx = ARRIVAL_STAGES.findIndex((s) => s.key === stage);
  return idx >= 0 ? idx : 0;
}

/**
 * Human-anchored "One Big Thing" focus hero.
 * Pairs tactile morning photography wash, real clinician portraits, live nurse arrival tracking,
 * and instant native Call/Message connections.
 */
export function UpNextFocusCard({
  kind,
  eyebrow,
  title,
  subtitle,
  ctaLabel,
  onPrimaryAction,
  onCardPress,
  completedCount,
  totalCount,
  dayCaption,
  portraitSource,
  thumbnailSource,
  visitStage,
  onCall,
  onMessage,
}: UpNextFocusProps) {
  const ratio = totalCount > 0 ? Math.min(1, Math.max(0, completedCount / totalCount)) : 0;
  const animatedProgress = useSharedValue(ratio);

  useEffect(() => {
    animatedProgress.set(
      withTiming(ratio, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [ratio, animatedProgress]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(animatedProgress.value * 100)}%`,
  }));

  const isComplete = kind === 'complete';
  const isVisit = kind === 'visit';
  const activeStageIndex = visitStage ? getStageIndex(visitStage) : 1;

  const CtaIcon = (() => {
    switch (kind) {
      case 'visit':
        return null;
      case 'briefing':
        return <Play size={13} color={Palette.forest} fill={Palette.forest} />;
      case 'action':
        return <Check size={15} color={Palette.forest} strokeWidth={2.6} />;
      case 'empty':
        return <ArrowRight size={15} color={Palette.forest} />;
      default:
        return null;
    }
  })();

  return (
    <Pressable
      onPress={onCardPress ?? onPrimaryAction}
      disabled={!onCardPress && !onPrimaryAction}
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
      {/* Subtle warm editorial sunlight texture wash so the card feels dimensional, not flat */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={EditorialMedia.programs.executive}
          contentFit="cover"
          contentPosition="top"
          style={[StyleSheet.absoluteFill, { opacity: 0.24 }]}
        />
        <ScrimOverlay variant="hero" tint="#0E241B" />
      </View>

      <View className="p-5">
        {/* Top eyebrow + quiet day caption */}
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            {isVisit ? (
              <View className="h-2 w-2 rounded-full bg-brand-300" />
            ) : isComplete ? (
              <Sparkles size={13} color="#98D1B3" />
            ) : (
              <Calendar size={12} color="#98D1B3" />
            )}
            <Text className="font-sans-semibold text-[11px] uppercase tracking-[1px] text-brand-200">
              {eyebrow}
            </Text>
          </View>

          {dayCaption ? (
            <Text className="font-sans-medium text-[12px] text-white/65">{dayCaption}</Text>
          ) : null}
        </View>

        {/* Human portrait / ritual photo + clear serif headline */}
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
              <View className="absolute -bottom-0.5 -right-0.5 h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-forest bg-brand-400">
                <Check size={9} color="#07140F" strokeWidth={3.2} />
              </View>
            </View>
          ) : thumbnailSource ? (
            <View className="h-[54px] w-[54px] overflow-hidden rounded-2xl border border-white/20 bg-forest-soft">
              <Image
                source={thumbnailSource}
                contentFit="cover"
                transition={200}
                style={{ width: '100%', height: '100%' }}
              />
            </View>
          ) : null}

          <View className="flex-1 gap-0.5">
            <View className="flex-row items-start gap-2">
              {isComplete ? (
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

        {/* Live 4-stage arrival stepper for imminent home nurse visits */}
        {isVisit && visitStage ? (
          <View className="mt-4 pt-1">
            <View className="relative flex-row items-center justify-between px-1">
              {/* Background track line */}
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 14,
                  right: 14,
                  top: 6,
                  height: 1.5,
                  backgroundColor: 'rgba(255,255,255,0.18)',
                }}
              />
              {/* Completed champagne progress track */}
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 14,
                  width: `${Math.round((activeStageIndex / (ARRIVAL_STAGES.length - 1)) * 90)}%`,
                  top: 6,
                  height: 1.5,
                  backgroundColor: Palette.champagne,
                }}
              />

              {ARRIVAL_STAGES.map((stage, idx) => {
                const isReached = idx <= activeStageIndex;
                const isCurrent = idx === activeStageIndex;
                return (
                  <View key={stage.key} className="items-center gap-1.5">
                    <View
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: 7,
                        backgroundColor: isCurrent
                          ? Palette.forest
                          : isReached
                            ? Palette.champagne
                            : 'rgba(255,255,255,0.2)',
                        borderWidth: isCurrent ? 2 : 0,
                        borderColor: isCurrent ? Palette.champagneSoft : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {isCurrent ? (
                        <View
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: Palette.champagneSoft,
                          }}
                        />
                      ) : null}
                    </View>
                    <Text
                      className={
                        isCurrent
                          ? 'font-sans-semibold text-[11px] text-white'
                          : isReached
                            ? 'font-sans-medium text-[11px] text-white/75'
                            : 'font-sans text-[11px] text-white/45'
                      }
                    >
                      {stage.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Action row: high-contrast cream primary pill + direct Call/Message glass controls */}
        {(ctaLabel && onPrimaryAction) || onCall || onMessage ? (
          <View className="mt-4 flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-2.5">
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
                  {CtaIcon}
                  <Text className="font-sans-bold text-[13.5px] text-forest">{ctaLabel}</Text>
                </Pressable>
              ) : null}

              {onCardPress && onCardPress !== onPrimaryAction && !isVisit ? (
                <Pressable
                  onPress={onCardPress}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="View details"
                  className="px-2 py-2"
                >
                  <Text className="font-sans-semibold text-[13px] text-white/75">Details</Text>
                </Pressable>
              ) : null}
            </View>

            {onCall || onMessage ? (
              <View className="flex-row items-center gap-2">
                {onCall ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      onCall();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Call concierge nurse"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.12)',
                      borderColor: 'rgba(255,255,255,0.2)',
                      borderWidth: 1,
                    }}
                    className="h-11 w-11 items-center justify-center rounded-full active:bg-white/25"
                  >
                    <Phone size={16} color="#FFFFFF" />
                  </Pressable>
                ) : null}
                {onMessage ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      onMessage();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Message concierge nurse"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.12)',
                      borderColor: 'rgba(255,255,255,0.2)',
                      borderWidth: 1,
                    }}
                    className="h-11 w-11 items-center justify-center rounded-full active:bg-white/25"
                  >
                    <MessageCircle size={16} color="#FFFFFF" />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Minimal, calm daily progress footer */}
        {totalCount > 0 ? (
          <View className="mt-4 gap-2 border-t border-white/12 pt-3.5">
            <View className="flex-row items-center justify-between">
              <Text className="font-sans-medium text-[12px] text-white/70">
                {completedCount === totalCount
                  ? 'All daily steps complete'
                  : `${completedCount} of ${totalCount} done today`}
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-semibold text-[12px] text-brand-200"
              >
                {Math.round(ratio * 100)}%
              </Text>
            </View>
            <View className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <Animated.View
                style={progressFillStyle}
                className="h-full rounded-full bg-brand-300"
              />
            </View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
