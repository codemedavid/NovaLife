import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowRight, Clock, ShieldCheck, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QualificationRunner } from '@/components/qualification/QualificationRunner';
import { NovaLifeLogo } from '@/components/ui/NovaLifeLogo';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import {
  getQualificationCover,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { pickRecommendedFlowIdForGoals } from '@/engine/authEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { triggerHaptic } from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import { QUALIFICATION_CATEGORY_META } from '@/types/qualification';

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 16,
  elevation: 3,
} as const;

export default function OnboardingIntakeScreen() {
  const { flowId, goals } = useLocalSearchParams<{ flowId?: string; goals?: string }>();
  const router = useRouter();
  const { state, isAuthenticated, setRole } = useApp();
  const { isTablet } = useResponsive();

  const publishedFlows = useMemo(
    () => state.qualificationFlows.filter((f) => f.status === 'published'),
    [state.qualificationFlows],
  );

  const recommendedFlowId = useMemo(() => {
    if (!goals) return undefined;
    const parsedGoals = goals
      .split('|')
      .map((g) => g.trim())
      .filter(Boolean);
    return pickRecommendedFlowIdForGoals(
      parsedGoals,
      publishedFlows.map((f) => f.id),
    );
  }, [goals, publishedFlows]);

  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(() => {
    if (flowId && state.qualificationFlows.some((f) => f.id === flowId)) {
      return flowId;
    }
    if (publishedFlows.length === 1) {
      return publishedFlows[0].id;
    }
    return null;
  });

  const activeFlow = useMemo(
    () => state.qualificationFlows.find((f) => f.id === selectedFlowId),
    [state.qualificationFlows, selectedFlowId],
  );

  if (activeFlow) {
    return (
      <QualificationRunner
        flow={activeFlow}
        onClose={() => {
          if (!flowId && publishedFlows.length > 1) {
            setSelectedFlowId(null);
          } else if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/');
          }
        }}
        onCompleteNavigate={() => {
          setRole('client');
          router.replace('/(client)');
        }}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
      <ResponsiveContainer
        variant={isTablet ? 'standard' : 'narrow'}
        safeHorizontal={false}
        fill
        style={{ paddingTop: 12, paddingBottom: 16 }}
      >
        {/* Quiet Editorial Top Bar */}
        <View className="flex-row items-center justify-between pb-3">
          <View className="flex-row items-center gap-2.5">
            <NovaLifeLogo size={32} />
            <Text className="font-sans-bold text-[13.5px] tracking-[0.8px] text-forest">
              NOVALIFE
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            {!isAuthenticated ? (
              <Pressable
                onPress={() => router.push('/auth?mode=sign-in')}
                accessibilityRole="button"
                accessibilityLabel="Sign in to existing account"
                className="h-10 items-center justify-center rounded-full border border-border bg-white px-4 active:bg-stone"
              >
                <Text className="font-sans-semibold text-[13px] text-forest">Sign in</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              accessibilityRole="button"
              accessibilityLabel="Close qualification"
              className="h-10 w-10 items-center justify-center rounded-full border border-border bg-white active:bg-stone"
            >
              <X size={18} color={Palette.inkSecondary} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32, gap: 16 }}
        >
          {/* Editorial Headline */}
          <View className="gap-2 pt-1">
            <Text className="font-sans-semibold text-[11px] uppercase tracking-[1.1px] text-brand-700">
              Private Client Qualification
            </Text>
            <Text className="font-serif text-[32px] leading-[38px] tracking-[-0.3px] text-ink">
              What are you looking to optimize?
            </Text>
            <Text className="font-sans text-[15px] leading-[22px] text-ink-secondary">
              Choose a clinical track below. Every submission is reviewed directly by Sir Larry’s
              medical team.
            </Text>
          </View>

          {/* Real Human Clinical Director Assurance Strip */}
          <View className="flex-row items-center gap-3 rounded-[20px] border border-border/80 bg-white px-4 py-3">
            <View className="h-11 w-11 overflow-hidden rounded-full border border-border bg-stone">
              <Image
                source={getSirLarryPortrait()}
                contentFit="cover"
                contentPosition="top"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View className="flex-1">
              <Text className="font-sans-semibold text-[13.5px] text-ink">
                Sir Larry, NP · Clinical Director
              </Text>
              <Text className="font-sans text-[12px] text-ink-secondary">
                100% confidential · Physician-guided eligibility
              </Text>
            </View>
            <ShieldCheck size={17} color={Palette.brand700} />
          </View>

          {/* Editorial Photography Track Cards (Zero Pill Soup) */}
          <ResponsiveGrid columns={2} gap={16}>
            {publishedFlows.map((flow, index) => {
              const categoryLabel =
                QUALIFICATION_CATEGORY_META[flow.category]?.shortLabel ?? 'Concierge';
              const cover = getQualificationCover(flow.category, flow.defaultRecommendedProgramId);
              const isHero = index === 0;

              return (
                <Pressable
                  key={flow.id}
                  onPress={() => {
                    triggerHaptic('selection');
                    setSelectedFlowId(flow.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Start ${flow.title}`}
                  style={[CARD_SHADOW, { height: isTablet ? 248 : isHero ? 252 : 218 }]}
                  className="relative overflow-hidden rounded-[26px] bg-forest active:opacity-95"
                >
                <Image
                  source={cover}
                  contentFit="cover"
                  transition={220}
                  style={StyleSheet.absoluteFill}
                />
                <ScrimOverlay variant="editorial" tint="#0A1D15" />

                <View className="flex-1 justify-between p-5">
                  <View className="flex-row items-center justify-between">
                    <View
                      style={{ backgroundColor: 'rgba(246, 244, 239, 0.9)' }}
                      className="rounded-full px-3 py-1"
                    >
                      <Text className="font-sans-bold text-[10.5px] uppercase tracking-[0.8px] text-forest">
                        {recommendedFlowId === flow.id ? `Recommended · ${categoryLabel}` : categoryLabel}
                      </Text>
                    </View>

                    <View
                      style={{ backgroundColor: 'rgba(7, 20, 15, 0.55)' }}
                      className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                    >
                      <Clock size={11} color="#E2F1E8" />
                      <Text className="font-sans-semibold text-[11px] text-white">
                        ~{flow.estimatedMinutes} min
                      </Text>
                    </View>
                  </View>

                  <View className="gap-2">
                    <View className="gap-1">
                      <Text
                        numberOfLines={2}
                        className="font-serif text-[24px] leading-[29px] text-white"
                      >
                        {flow.title}
                      </Text>
                      <Text
                        numberOfLines={2}
                        className="font-sans text-[13.5px] leading-[19px] text-white/85"
                      >
                        {flow.subtitle}
                      </Text>
                    </View>

                    <View className="flex-row items-center justify-between border-t border-white/15 pt-2.5">
                      <Text numberOfLines={1} className="flex-1 pr-3 font-sans-medium text-[12px] text-brand-200">
                        {flow.linkedMedications.slice(0, 2).join(' · ') ||
                          'Personalized clinical protocol'}
                      </Text>
                      <View className="flex-row items-center gap-1">
                        <Text className="font-sans-semibold text-[12.5px] text-white">Begin</Text>
                        <ArrowRight size={14} color="#FFFFFF" />
                      </View>
                    </View>
                  </View>
                </View>
              </Pressable>
              );
            })}
          </ResponsiveGrid>
        </ScrollView>
      </ResponsiveContainer>
    </SafeAreaView>
  );
}
