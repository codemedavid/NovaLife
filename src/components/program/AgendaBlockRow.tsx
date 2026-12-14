import { Image } from 'expo-image';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  FlaskConical,
  PlayCircle,
  Stethoscope,
  Sun,
  Syringe,
  Utensils,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import { getRitualThumbnail } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import type { MaterializedAgendaItem } from '@/engine/programEngine';
import { cn } from '@/lib/cn';
import type { ProgramBlockType } from '@/types/domain';

interface AgendaBlockRowProps {
  item: MaterializedAgendaItem;
  onOpenDetail: (item: MaterializedAgendaItem) => void;
  onQuickComplete?: (item: MaterializedAgendaItem) => void;
  onQuickEnergyScore?: (item: MaterializedAgendaItem, score: number) => void;
  onQuickMealOption?: (item: MaterializedAgendaItem, option: string) => void;
  compact?: boolean;
  /** Optional concise context note (e.g. linked nurse visit time) */
  metaNote?: string;
  /** Optional live vial remaining percentage synced from the client's Peptides inventory */
  vialRemainingPct?: number;
}

export function BlockTypeIcon({
  blockType,
  color,
  size = 16,
}: {
  blockType: ProgramBlockType;
  color: string;
  size?: number;
}) {
  switch (blockType) {
    case 'medication_protocol':
      return <Syringe size={size} color={color} />;
    case 'peptide_intro':
      return <FlaskConical size={size} color={color} />;
    case 'video_briefing':
      return <PlayCircle size={size} color={color} />;
    case 'resource_guide':
      return <BookOpen size={size} color={color} />;
    case 'meal_prep_nutrition':
      return <Utensils size={size} color={color} />;
    case 'daily_lifestyle_task':
      return <Sun size={size} color={color} />;
    case 'structured_checkin_log':
      return <Activity size={size} color={color} />;
    case 'nurse_or_lab_milestone':
      return <Stethoscope size={size} color={color} />;
  }
}

export function AgendaBlockRow({
  item,
  onOpenDetail,
  onQuickComplete,
  onQuickEnergyScore,
  onQuickMealOption,
  compact = false,
  metaNote,
  vialRemainingPct,
}: AgendaBlockRowProps) {
  const { block, isCompleted, isFlagged } = item;
  const checkScale = useSharedValue(1);

  const animatedCheckStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const isOneTapToggle =
    block.blockType === 'medication_protocol' || block.blockType === 'daily_lifestyle_task';

  const thumbnailSource = getRitualThumbnail(block);
  const isPortraitThumb = block.blockType === 'nurse_or_lab_milestone';

  const subtitleText = (() => {
    if (metaNote) return metaNote;
    if (block.blockType === 'medication_protocol') {
      const admin =
        block.payload.administeredBy === 'nurse' ? 'With concierge nurse' : block.payload.route;
      const supply =
        typeof vialRemainingPct === 'number' ? ` · ${vialRemainingPct}% vial left` : '';
      return `${block.payload.dosage} · ${admin}${supply}`;
    }
    if (block.blockType === 'peptide_intro') {
      return block.payload.dosageOverview;
    }
    if (block.blockType === 'meal_prep_nutrition') {
      if (item.latestLog?.entry.selectedOption) {
        return `Logged: ${item.latestLog.entry.selectedOption}`;
      }
      const alreadyMentionsProtein = /protein/i.test(block.subtitle);
      return alreadyMentionsProtein
        ? block.subtitle
        : `${block.payload.targetMacros.proteinG}g protein · ${block.subtitle}`;
    }
    if (block.blockType === 'structured_checkin_log') {
      if (item.latestLog?.metricValue !== undefined) {
        const label = block.payload.metrics[0]?.label ?? 'Score';
        return `${label}: ${item.latestLog.metricValue}/5`;
      }
      return 'Quick 10-second check-in';
    }
    if (block.blockType === 'nurse_or_lab_milestone') {
      return isCompleted ? 'Scheduled' : block.subtitle;
    }
    return block.subtitle;
  })();

  const handleTogglePress = () => {
    if (!onQuickComplete) return;
    checkScale.set(
      withSequence(
        withSpring(0.84, { damping: 14, stiffness: 420 }),
        withSpring(1.08, { damping: 12, stiffness: 360 }),
        withSpring(1, { damping: 16, stiffness: 300 }),
      ),
    );
    onQuickComplete(item);
  };

  return (
    <View className={cn('px-4 py-3.5', isCompleted && !isFlagged ? 'opacity-70' : '')}>
      <Pressable
        onPress={() => onOpenDetail(item)}
        className="flex-row items-center gap-3.5 active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel={`Open ${block.title}`}
      >
        {/* Real editorial photo thumbnail instead of generic icon box */}
        <View className="relative h-[52px] w-[52px] overflow-hidden rounded-[14px] border border-border/70 bg-stone">
          <Image
            source={thumbnailSource}
            contentFit="cover"
            contentPosition={isPortraitThumb ? 'top' : 'center'}
            transition={200}
            style={{ width: '100%', height: '100%' }}
          />
          {isFlagged ? (
            <View className="absolute bottom-1 right-1 h-4 w-4 items-center justify-center rounded-full bg-amber-bg">
              <AlertTriangle size={10} color={Palette.amberText} />
            </View>
          ) : null}
        </View>

        {/* Readable, untruncated copy */}
        <View className="flex-1 gap-0.5 pr-1">
          <Text
            numberOfLines={2}
            className={cn(
              'font-sans-semibold text-[15px] leading-[20px]',
              isCompleted && !isFlagged ? 'text-ink-muted line-through' : 'text-ink',
            )}
          >
            {block.title}
          </Text>

          <Text numberOfLines={2} className="font-sans text-[13px] leading-[18px] text-ink-secondary">
            {subtitleText}
          </Text>

          {/* Surface only safety-critical alerts inline; move metadata into detail sheet */}
          {item.conflict ? (
            <View className="mt-1.5 flex-row items-center gap-1 self-start rounded-full bg-rose-bg px-2.5 py-0.5">
              <AlertTriangle size={11} color={Palette.roseText} />
              <Text className="font-sans-semibold text-[11px] text-rose-text">
                Dosage overlap — confirm with care team
              </Text>
            </View>
          ) : null}
        </View>

        {/* Single clear right action */}
        {isOneTapToggle && onQuickComplete ? (
          <Animated.View style={animatedCheckStyle}>
            <Pressable
              onPress={handleTogglePress}
              hitSlop={10}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isCompleted }}
              accessibilityLabel={`${isCompleted ? 'Undo' : 'Complete'} ${block.title}`}
              className={cn(
                'h-8 w-8 items-center justify-center rounded-full border-[1.5px]',
                isCompleted
                  ? 'border-forest bg-forest'
                  : 'border-border bg-white active:bg-brand-50',
              )}
            >
              {isCompleted ? <Check size={15} color="#FFFFFF" strokeWidth={2.8} /> : null}
            </Pressable>
          </Animated.View>
        ) : block.blockType === 'nurse_or_lab_milestone' ? (
          <View className="flex-row items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5">
            <Calendar size={13} color={Palette.brand700} />
            <Text className="font-sans-semibold text-[12px] text-brand-800">
              {isCompleted ? 'Booked' : 'Book'}
            </Text>
          </View>
        ) : (
          <View className="flex-row items-center gap-1 rounded-full bg-surface px-3 py-1.5">
            <Text className="font-sans-semibold text-[12px] text-brand-700">
              {isCompleted || isFlagged ? 'Edit' : 'Log'}
            </Text>
            <ChevronRight size={14} color={Palette.brand700} />
          </View>
        )}
      </Pressable>

      {/* Inline 1-tap telemetry strip for unlogged check-ins */}
      {!compact &&
      block.blockType === 'structured_checkin_log' &&
      !isCompleted &&
      !isFlagged &&
      onQuickEnergyScore ? (
        <View className="mt-3 flex-row items-center gap-1.5 pl-[66px]">
          <Text className="mr-1 font-sans-medium text-[12px] text-ink-muted">Rate 1–5:</Text>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => onQuickEnergyScore(item, n)}
              accessibilityRole="button"
              accessibilityLabel={`Rate ${n} out of 5`}
              className="h-8 w-9 items-center justify-center rounded-xl border border-border bg-surface active:bg-forest"
            >
              <Text className="font-sans-semibold text-[13px] text-ink">{n}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Inline 1-tap meal quick log for unlogged meal cards */}
      {!compact &&
      block.blockType === 'meal_prep_nutrition' &&
      !isCompleted &&
      onQuickMealOption ? (
        <View className="mt-3 flex-row flex-wrap gap-2 pl-[66px]">
          {block.payload.logOptions.slice(0, 2).map((opt) => (
            <Pressable
              key={opt}
              onPress={() => onQuickMealOption(item, opt)}
              className="rounded-full border border-border bg-surface px-3.5 py-1.5 active:bg-brand-100"
            >
              <Text className="font-sans-semibold text-[12px] text-ink-secondary">{opt}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
