import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Check, ChevronRight, ShieldCheck } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TodayHeader } from '@/components/ui/TodayHeader';
import { getProgramCover, getSirLarryPortrait } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { getEnrollmentProgress, toISODate } from '@/engine/programEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { triggerHaptic } from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { ProgramTemplate } from '@/types/domain';

type ProgramTab = 'active' | 'explore';

const EXPLORE_CARD_WIDTH = 216;
const EXPLORE_CARD_GAP = 12;

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 16,
  elevation: 3,
} as const;

export default function ClientProgramsScreen() {
  const router = useRouter();
  const { state, activeClient } = useApp();
  const { isTablet, isDesktop, horizontalPadding, tabBarBottomClearance } = useResponsive();
  const todayISO = useMemo(() => toISODate(), []);

  const activeEnrollments = useMemo(
    () =>
      state.enrollments.filter(
        (e) => e.clientId === activeClient.id && e.status === 'active',
      ),
    [state.enrollments, activeClient.id],
  );

  const activeProgramIds = useMemo(
    () =>
      new Set([
        ...activeClient.assignedProgramIds,
        ...activeEnrollments.map((e) => e.programId),
      ]),
    [activeClient.assignedProgramIds, activeEnrollments],
  );

  const [segment, setSegment] = useState<ProgramTab>(
    activeProgramIds.size > 0 ? 'active' : 'explore',
  );

  const assignedPrograms = useMemo(
    () => state.programs.filter((p) => activeProgramIds.has(p.id)),
    [state.programs, activeProgramIds],
  );

  const explorePrograms = useMemo(
    () =>
      state.programs.filter(
        (p) => p.kind === 'open_lifestyle' && !activeProgramIds.has(p.id),
      ),
    [state.programs, activeProgramIds],
  );

  // All catalog protocols for the clean editorial directory below the Explore shelf
  const directoryPrograms = useMemo(() => {
    const rest = state.programs.filter((p) => !explorePrograms.slice(0, 2).some((e) => e.id === p.id));
    return rest.length > 0 ? rest : state.programs;
  }, [state.programs, explorePrograms]);

  const getVersionForProgram = (program: ProgramTemplate) => {
    const enrollment = activeEnrollments.find((e) => e.programId === program.id);
    if (enrollment) {
      const pinned = state.programVersions.find((v) => v.id === enrollment.programVersionId);
      if (pinned) return { version: pinned, enrollment };
    }
    const latest =
      state.programVersions.find((v) => v.id === program.latestVersionId) ??
      state.programVersions.find((v) => v.programId === program.id && v.status === 'published') ??
      state.programVersions.find((v) => v.programId === program.id);
    return { version: latest, enrollment };
  };

  const openProgram = (programId: string) => {
    triggerHaptic('selection');
    router.push(`/program/${programId}`);
  };

  /**
   * Full-bleed Equinox+ / Aesop Journal editorial poster cover for the primary active plan.
   */
  const renderFeaturedPosterCard = (program: ProgramTemplate) => {
    const { version, enrollment } = getVersionForProgram(program);
    const progress =
      enrollment && version ? getEnrollmentProgress(enrollment, version, todayISO) : null;
    const coverSource = getProgramCover(program.id, program.category);

    const topBadgeText = progress
      ? `DAY ${progress.programDay} OF ${progress.durationDays}${
          progress.activePhase ? ` · PHASE ${progress.activePhase.phaseIndex}` : ''
        }`
      : 'ACTIVE PROTOCOL';

    const subtitleCopy = progress?.activePhase
      ? `${progress.activePhase.title.replace(/^Phase \d+:\s*/i, '')} · ${
          program.includesNurseSupport ? 'Mobile RN & daily rhythm' : 'Guided daily rhythm'
        }`
      : program.subtitle;

    return (
      <Pressable
        key={program.id}
        onPress={() => openProgram(program.id)}
        accessibilityRole="button"
        accessibilityLabel={`Open workspace for ${program.title}`}
        style={[CARD_SHADOW, { height: 344 }]}
        className="relative overflow-hidden rounded-[28px] bg-forest active:opacity-95"
      >
        <Image
          source={coverSource}
          contentFit="cover"
          transition={250}
          style={StyleSheet.absoluteFill}
        />
        <ScrimOverlay variant="editorial" tint="#0A1D15" />

        <View className="flex-1 justify-between p-5">
          {/* Top-left frosted day & phase tag */}
          <View className="flex-row items-center justify-between">
            <View
              style={{
                backgroundColor: 'rgba(246, 244, 239, 0.86)',
              }}
              className="rounded-full px-3 py-1.5"
            >
              <Text className="font-sans-bold text-[10.5px] uppercase tracking-[0.9px] text-forest">
                {topBadgeText}
              </Text>
            </View>
          </View>

          {/* Bottom editorial stack */}
          <View className="gap-3">
            <View className="gap-1">
              <Text className="font-sans-semibold text-[11px] uppercase tracking-[1px] text-brand-200">
                {program.category} · {program.durationWeeks}{' '}
                {program.durationWeeks === 1 ? 'Week' : 'Weeks'}
              </Text>
              <Text
                numberOfLines={2}
                className="font-serif text-[26px] leading-[31px] tracking-[-0.2px] text-white"
              >
                {program.title}
              </Text>
              <Text numberOfLines={1} className="font-sans text-[13.5px] text-white/80">
                {subtitleCopy}
              </Text>
            </View>

            {/* Ultra-thin calm progress line */}
            {progress ? (
              <View className="h-[3px] w-full overflow-hidden rounded-full bg-white/22">
                <View
                  className="h-full rounded-full bg-brand-300"
                  style={{ width: `${Math.max(5, progress.progressPct)}%` }}
                />
              </View>
            ) : null}

            {/* Clean human attribution footer */}
            <View className="flex-row items-center justify-between pt-0.5">
              <View className="flex-row items-center gap-2">
                <View className="h-6 w-6 overflow-hidden rounded-full border border-white/40 bg-forest-soft">
                  <Image
                    source={getSirLarryPortrait()}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
                <Text className="font-sans-medium text-[12.5px] text-white/85">
                  Curated by Sir Larry, NP
                </Text>
              </View>
              <ChevronRight size={17} color="rgba(255,255,255,0.8)" />
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  /**
   * Compact horizontal split editorial card for secondary active plans.
   */
  const renderSecondaryActiveCard = (program: ProgramTemplate) => {
    const { version, enrollment } = getVersionForProgram(program);
    const progress =
      enrollment && version ? getEnrollmentProgress(enrollment, version, todayISO) : null;
    const coverSource = getProgramCover(program.id, program.category);

    return (
      <Pressable
        key={program.id}
        onPress={() => openProgram(program.id)}
        accessibilityRole="button"
        accessibilityLabel={`Open ${program.title}`}
        style={CARD_SHADOW}
        className="flex-row items-center gap-3.5 rounded-[22px] border border-border/80 bg-white p-3.5 active:bg-stone/50"
      >
        <View className="h-[78px] w-[78px] overflow-hidden rounded-[16px] bg-stone">
          <Image
            source={coverSource}
            contentFit="cover"
            transition={220}
            style={{ width: '100%', height: '100%' }}
          />
        </View>

        <View className="flex-1 gap-1.5 pr-1">
          <Text numberOfLines={2} className="font-serif text-[18px] leading-[22px] text-ink">
            {program.title}
          </Text>
          <Text numberOfLines={1} className="font-sans text-[12.5px] text-ink-secondary">
            {progress
              ? `Day ${progress.programDay} of ${progress.durationDays} · ${program.category}`
              : `${program.durationWeeks} weeks · ${program.category}`}
          </Text>
          {progress ? (
            <View className="mt-1 h-1 w-full overflow-hidden rounded-full bg-stone">
              <View
                className="h-full rounded-full bg-forest"
                style={{ width: `${Math.max(6, progress.progressPct)}%` }}
              />
            </View>
          ) : null}
        </View>

        <ChevronRight size={17} color={Palette.inkMuted} />
      </Pressable>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
      >
        <TodayHeader eyebrow="Clinical Concierge" title="Programs" />

        <View className="gap-6 pt-1">
          <ResponsiveContainer>
            <SegmentedControl
              value={segment}
              onChange={(next) => {
                triggerHaptic('selection');
                setSegment(next);
              }}
              options={[
                { key: 'active', label: `My Plans (${assignedPrograms.length})` },
                { key: 'explore', label: `Explore (${explorePrograms.length})` },
              ]}
            />
          </ResponsiveContainer>

          {segment === 'active' ? (
            assignedPrograms.length === 0 ? (
              <ResponsiveContainer>
                <View className="items-center gap-3 rounded-[26px] border border-border bg-white px-6 py-10">
                  <Text className="font-serif text-[22px] text-ink">No active plans yet</Text>
                  <Text className="text-center font-sans text-[14.5px] leading-[21px] text-ink-secondary">
                    Explore guided clinical & lifestyle protocols curated by Sir Larry’s care team.
                  </Text>
                  <View className="pt-1">
                    <Button
                      label="Explore Programs"
                      size="sm"
                      onPress={() => setSegment('explore')}
                    />
                  </View>
                </View>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer style={{ gap: 16 }}>
                {renderFeaturedPosterCard(assignedPrograms[0])}

                {assignedPrograms.length > 1 ? (
                  <ResponsiveGrid columns={2} gap={14}>
                    {assignedPrograms.slice(1).map((prog) => renderSecondaryActiveCard(prog))}
                  </ResponsiveGrid>
                ) : null}

                {/* Quiet bridge into Explore catalog */}
                {explorePrograms.length > 0 ? (
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setSegment('explore');
                    }}
                    className="mt-1 flex-row items-center justify-between rounded-[20px] border border-border/70 bg-white/80 px-4 py-3.5 active:bg-white"
                  >
                    <View className="gap-0.5">
                      <Text className="font-sans-semibold text-[14px] text-ink">
                        Explore {explorePrograms.length} more clinical programs
                      </Text>
                      <Text className="font-sans text-[12px] text-ink-secondary">
                        Metabolic reset, joint longevity & travel protocols
                      </Text>
                    </View>
                    <ChevronRight size={16} color={Palette.brand700} />
                  </Pressable>
                ) : null}
              </ResponsiveContainer>
            )
          ) : (
            <View className="gap-6">
              {/* EDITORIAL DISCOVERY SHELF (Grid on iPad, Swipe Rail on Phone) */}
              {explorePrograms.length > 0 ? (
                <View>
                  <ResponsiveContainer>
                    <SectionHeader
                      title="Recommended for Your Goals"
                      meta={`${explorePrograms.length} available`}
                    />
                  </ResponsiveContainer>

                  {isTablet ? (
                    <ResponsiveContainer>
                      <ResponsiveGrid columns={isDesktop ? 3 : 2} gap={16}>
                        {explorePrograms.map((program) => {
                          const qualSub = activeClient.intake.programQualifications?.[program.id];
                          const isPendingReview =
                            program.requiresQualification &&
                            qualSub &&
                            qualSub.eligibilityResult !== 'qualified';

                          return (
                            <Pressable
                              key={program.id}
                              onPress={() => openProgram(program.id)}
                              accessibilityRole="button"
                              accessibilityLabel={`Preview ${program.title}`}
                              style={[CARD_SHADOW, { height: 274 }]}
                              className="relative overflow-hidden rounded-[24px] bg-forest active:opacity-95"
                            >
                              <Image
                                source={getProgramCover(program.id, program.category)}
                                contentFit="cover"
                                transition={220}
                                style={StyleSheet.absoluteFill}
                              />
                              <ScrimOverlay variant="editorial" tint="#0A1D15" />

                              <View className="flex-1 justify-between p-4">
                                <View className="flex-row">
                                  {program.requiresQualification ? (
                                    <View
                                      style={{
                                        backgroundColor: isPendingReview
                                          ? 'rgba(254, 243, 199, 0.92)'
                                          : 'rgba(246, 244, 239, 0.88)',
                                      }}
                                      className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                                    >
                                      <ShieldCheck
                                        size={11}
                                        color={isPendingReview ? Palette.amberText : Palette.forest}
                                      />
                                      <Text
                                        className="font-sans-bold text-[10px] uppercase tracking-[0.6px]"
                                        style={{
                                          color: isPendingReview ? Palette.amberText : Palette.forest,
                                        }}
                                      >
                                        {isPendingReview ? 'Under Review' : 'Qualification'}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>

                                <View>
                                  <Text
                                    numberOfLines={2}
                                    className="font-serif text-[20px] leading-[24px] text-white"
                                  >
                                    {program.title}
                                  </Text>
                                  <Text className="mt-1.5 font-sans-medium text-[12px] text-white/80">
                                    {program.durationWeeks}{' '}
                                    {program.durationWeeks === 1 ? 'Week' : 'Weeks'} ·{' '}
                                    {program.category}
                                  </Text>
                                </View>
                              </View>
                            </Pressable>
                          );
                        })}
                      </ResponsiveGrid>
                    </ResponsiveContainer>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      decelerationRate="fast"
                      snapToInterval={EXPLORE_CARD_WIDTH + EXPLORE_CARD_GAP}
                      snapToAlignment="start"
                      contentContainerStyle={{
                        paddingHorizontal: horizontalPadding,
                        paddingVertical: 4,
                        gap: EXPLORE_CARD_GAP,
                      }}
                    >
                      {explorePrograms.map((program) => {
                        const qualSub = activeClient.intake.programQualifications?.[program.id];
                        const isPendingReview =
                          program.requiresQualification &&
                          qualSub &&
                          qualSub.eligibilityResult !== 'qualified';

                        return (
                          <Pressable
                            key={program.id}
                            onPress={() => openProgram(program.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Preview ${program.title}`}
                            style={[CARD_SHADOW, { width: EXPLORE_CARD_WIDTH, height: 274 }]}
                            className="relative overflow-hidden rounded-[24px] bg-forest active:opacity-95"
                          >
                            <Image
                              source={getProgramCover(program.id, program.category)}
                              contentFit="cover"
                              transition={220}
                              style={StyleSheet.absoluteFill}
                            />
                            <ScrimOverlay variant="editorial" tint="#0A1D15" />

                            <View className="flex-1 justify-between p-4">
                              <View className="flex-row">
                                {program.requiresQualification ? (
                                  <View
                                    style={{
                                      backgroundColor: isPendingReview
                                        ? 'rgba(254, 243, 199, 0.92)'
                                        : 'rgba(246, 244, 239, 0.88)',
                                    }}
                                    className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                                  >
                                    <ShieldCheck
                                      size={11}
                                      color={isPendingReview ? Palette.amberText : Palette.forest}
                                    />
                                    <Text
                                      className="font-sans-bold text-[10px] uppercase tracking-[0.6px]"
                                      style={{
                                        color: isPendingReview ? Palette.amberText : Palette.forest,
                                      }}
                                    >
                                      {isPendingReview ? 'Under Review' : 'Qualification'}
                                    </Text>
                                  </View>
                                ) : null}
                              </View>

                              <View>
                                <Text
                                  numberOfLines={2}
                                  className="font-serif text-[20px] leading-[24px] text-white"
                                >
                                  {program.title}
                                </Text>
                                <Text className="mt-1.5 font-sans-medium text-[12px] text-white/80">
                                  {program.durationWeeks}{' '}
                                  {program.durationWeeks === 1 ? 'Week' : 'Weeks'} ·{' '}
                                  {program.category}
                                </Text>
                              </View>
                            </View>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  )}
                </View>
              ) : null}

              {/* ALL PROTOCOLS CLEAN EDITORIAL DIRECTORY */}
              <ResponsiveContainer>
                <SectionHeader title="All Protocols" meta={`${state.programs.length} total`} />
                <InsetGroup dividerInset={92}>
                  {directoryPrograms.map((program) => {
                    const isAssigned = activeProgramIds.has(program.id);
                    return (
                      <Pressable
                        key={program.id}
                        onPress={() => openProgram(program.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${program.title}`}
                        className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-surface/60"
                      >
                        <View className="h-[60px] w-[60px] overflow-hidden rounded-[15px] border border-border/70 bg-stone">
                          <Image
                            source={getProgramCover(program.id, program.category)}
                            contentFit="cover"
                            transition={200}
                            style={{ width: '100%', height: '100%' }}
                          />
                        </View>

                        <View className="flex-1 gap-0.5 pr-1">
                          <Text
                            numberOfLines={2}
                            className="font-serif text-[16.5px] leading-[21px] text-ink"
                          >
                            {program.title}
                          </Text>
                          <View className="flex-row items-center gap-2">
                            <Text className="font-sans text-[12.5px] text-ink-secondary">
                              {program.durationWeeks}{' '}
                              {program.durationWeeks === 1 ? 'Week' : 'Weeks'} · {program.category}
                            </Text>
                            {isAssigned ? (
                              <View className="flex-row items-center gap-0.5 rounded-full bg-brand-100 px-2 py-0.5">
                                <Check size={10} color={Palette.brand800} strokeWidth={2.8} />
                                <Text className="font-sans-semibold text-[10.5px] text-brand-800">
                                  Active
                                </Text>
                              </View>
                            ) : program.requiresQualification ? (
                              (() => {
                                const qualSub =
                                  activeClient.intake.programQualifications?.[program.id];
                                const pending =
                                  qualSub && qualSub.eligibilityResult !== 'qualified';
                                return (
                                  <View
                                    className={
                                      pending
                                        ? 'flex-row items-center gap-0.5 rounded-full bg-amber-bg px-2 py-0.5'
                                        : 'flex-row items-center gap-0.5 rounded-full bg-stone px-2 py-0.5'
                                    }
                                  >
                                    <ShieldCheck
                                      size={10}
                                      color={pending ? Palette.amberText : Palette.forest}
                                    />
                                    <Text
                                      className={
                                        pending
                                          ? 'font-sans-semibold text-[10.5px] text-amber-text'
                                          : 'font-sans-semibold text-[10.5px] text-forest'
                                      }
                                    >
                                      {pending ? 'Under Review' : 'Qualify First'}
                                    </Text>
                                  </View>
                                );
                              })()
                            ) : null}
                          </View>
                        </View>

                        <ChevronRight size={16} color={Palette.inkMuted} />
                      </Pressable>
                    );
                  })}
                </InsetGroup>
              </ResponsiveContainer>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
