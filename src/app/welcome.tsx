import * as Haptics from 'expo-haptics';
import { Image, type ImageSource } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmailVerificationCard } from '@/components/auth/EmailVerificationCard';
import { NovaLifeLogo } from '@/components/ui/NovaLifeLogo';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import {
  type FocusIconKey,
  WELCOME_FOCUS_OPTIONS,
} from '@/components/welcome/welcomeCatalog';
import {
  EditorialMedia,
  getNursePortrait,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import {
  evaluatePasswordStrength,
  pickRecommendedFlowIdForGoals,
} from '@/engine/authEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';

type WelcomeStep = 0 | 1 | 2;

function hapticLight() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

function getFocusThumbnail(icon: FocusIconKey): ImageSource {
  switch (icon) {
    case 'energy':
      return EditorialMedia.programs.executive;
    case 'sleep':
      return EditorialMedia.programs.sleep;
    case 'repair':
      return EditorialMedia.programs.joint;
    case 'metabolic':
      return EditorialMedia.programs.metabolic;
    case 'travel':
      return EditorialMedia.programs.jetlag;
    case 'longevity':
      return EditorialMedia.programs.foundation;
  }
}

/**
 * Editorial photography-led hero preview shown on Welcome Step 0.
 * Pairs a real sunlit architectural backdrop and real clinician portraits
 * with an interactive live Today card so new members experience the real product immediately.
 */
function EditorialWelcomeHero({ heroHeight = 176 }: { heroHeight?: number }) {
  const [doseLogged, setDoseLogged] = useState(false);
  const checkScale = useSharedValue(1);

  const checkAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const handleToggleDose = () => {
    const next = !doseLogged;
    setDoseLogged(next);
    if (next) {
      hapticSuccess();
    } else {
      hapticLight();
    }
    checkScale.set(withSpring(1.16, { damping: 12, stiffness: 320 }));
    setTimeout(() => {
      checkScale.set(withSpring(1, { damping: 14, stiffness: 260 }));
    }, 110);
  };

  return (
    <View className="w-full gap-3">
      {/* Full-bleed editorial atmosphere card with real care team presence */}
      <View
        style={{
          height: heroHeight,
          shadowColor: '#0F1A14',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.1,
          shadowRadius: 20,
          elevation: 4,
        }}
        className="relative overflow-hidden rounded-[26px] bg-forest"
      >
        <Image
          source={EditorialMedia.programs.executive}
          contentFit="cover"
          transition={260}
          style={StyleSheet.absoluteFill}
        />
        <ScrimOverlay variant="editorial" tint="#0A1D15" />

        <View className="flex-1 justify-between p-4">
          <View className="flex-row items-center justify-between">
            <View
              style={{ backgroundColor: 'rgba(246, 244, 239, 0.9)' }}
              className="flex-row items-center gap-1.5 rounded-full px-3 py-1"
            >
              <View className="h-1.5 w-1.5 rounded-full bg-brand-600" />
              <Text className="font-sans-bold text-[10.5px] uppercase tracking-[0.8px] text-forest">
                Private Longevity Concierge
              </Text>
            </View>
          </View>

          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1 flex-row items-center gap-2.5">
              <View className="flex-row items-center">
                <View className="h-9 w-9 overflow-hidden rounded-full border-[1.5px] border-white/80 bg-stone">
                  <Image
                    source={getSirLarryPortrait()}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
                <View className="-ml-2.5 h-9 w-9 overflow-hidden rounded-full border-[1.5px] border-white/80 bg-stone">
                  <Image
                    source={getNursePortrait('nurse-maya')}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
                <View className="-ml-2.5 h-9 w-9 overflow-hidden rounded-full border-[1.5px] border-white/80 bg-stone">
                  <Image
                    source={getNursePortrait('nurse-jordan')}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
              </View>
              <View className="flex-1">
                <Text numberOfLines={1} className="font-sans-semibold text-[13px] text-white">
                  Sir Larry & Mobile RN Team
                </Text>
                <Text numberOfLines={1} className="font-sans text-[11.5px] text-white/80">
                  Physician-led care · Home visits on demand
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Tactile interactive Today preview card with real amber vial & nurse Maya portrait */}
      <View
        style={{
          shadowColor: '#0F1A14',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.06,
          shadowRadius: 18,
          elevation: 2,
        }}
        className="overflow-hidden rounded-[22px] border border-border/80 bg-white"
      >
        <View className="flex-row items-center justify-between border-b border-border/70 px-4 py-2.5">
          <Text className="font-sans-semibold text-[10.5px] uppercase tracking-[0.9px] text-ink-muted">
            Today · Live Preview
          </Text>
          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className="font-sans-semibold text-[11.5px] text-brand-700"
          >
            {doseLogged ? '1 of 2 done' : 'Tap dose to try'}
          </Text>
        </View>

        {/* Interactive Row 1: Peptide Dose with real amber vial photo */}
        <Pressable
          onPress={handleToggleDose}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: doseLogged }}
          accessibilityLabel="Try logging BPC-157 morning dose"
          className="flex-row items-center gap-3 px-4 py-3 active:bg-surface"
        >
          <View className="h-11 w-11 overflow-hidden rounded-xl border border-border/60 bg-stone">
            <Image
              source={EditorialMedia.rituals.amberVial}
              contentFit="cover"
              style={{ width: '100%', height: '100%' }}
            />
          </View>

          <View className="flex-1">
            <Text
              className={`font-sans-semibold text-[14.5px] ${
                doseLogged ? 'text-ink-muted line-through' : 'text-ink'
              }`}
            >
              BPC-157 · 250 mcg
            </Text>
            <Text className="mt-0.5 font-sans text-[12px] text-ink-secondary">
              {doseLogged ? 'Logged · Synced with care team' : '8:00 AM · SubQ · 58% vial left'}
            </Text>
          </View>

          <Animated.View
            style={[
              checkAnimatedStyle,
              {
                backgroundColor: doseLogged ? Palette.forest : '#FFFFFF',
                borderColor: doseLogged ? Palette.forest : '#CFC9BC',
                borderWidth: 1.5,
              },
            ]}
            className="h-7 w-7 items-center justify-center rounded-full"
          >
            {doseLogged ? <Check size={14} color="#FFFFFF" strokeWidth={2.8} /> : null}
          </Animated.View>
        </Pressable>

        <View className="ml-[70px] h-[1px] bg-border/70" />

        {/* Row 2: Mobile Nurse Visit with Maya Santos RN portrait */}
        <View className="flex-row items-center gap-3 px-4 py-3">
          <View className="relative">
            <View className="h-11 w-11 overflow-hidden rounded-full border border-border bg-stone">
              <Image
                source={getNursePortrait('nurse-maya')}
                contentFit="cover"
                contentPosition="top"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-brand-500" />
          </View>

          <View className="flex-1">
            <Text className="font-sans-semibold text-[14.5px] text-ink">
              NAD+ 50 mg Home Visit
            </Text>
            <Text className="mt-0.5 font-sans text-[12px] text-ink-secondary">
              8:00 AM · Maya Santos, RN
            </Text>
          </View>

          <View className="rounded-full bg-brand-50 px-2.5 py-1">
            <Text className="font-sans-semibold text-[11px] text-brand-800">Confirmed</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function WelcomeOnboardingScreen() {
  const router = useRouter();
  const { state, isAuthenticated, completeWelcome, signUpAccount } = useApp();
  const { isTablet, isLandscape, isShortHeight, safeWidth } = useResponsive();
  const useWideSplitWelcome = isTablet && (isLandscape || safeWidth >= 820);
  const welcomeHeroHeight = useWideSplitWelcome ? 210 : isTablet ? 220 : isShortHeight ? 148 : 176;

  const [step, setStep] = useState<WelcomeStep>(0);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([
    'Executive Energy & Focus',
  ]);

  // Step 2: Account creation during onboarding
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailAlreadyExists, setEmailAlreadyExists] = useState(false);
  const [awaitingEmailVerification, setAwaitingEmailVerification] = useState(false);

  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const toggleGoal = (goal: string) => {
    hapticLight();
    setSelectedGoals((prev) => {
      if (prev.includes(goal)) {
        if (prev.length === 1) return prev;
        return prev.filter((g) => g !== goal);
      }
      return [...prev, goal];
    });
  };

  const navigateToQualification = () => {
    completeWelcome();
    const publishedFlowIds = state.qualificationFlows
      .filter((f) => f.status === 'published')
      .map((f) => f.id);
    const recommendedFlowId = pickRecommendedFlowIdForGoals(selectedGoals, publishedFlowIds);
    router.replace({
      pathname: '/onboarding-intake',
      params: {
        goals: selectedGoals.join('|'),
        ...(recommendedFlowId ? { flowId: recommendedFlowId } : {}),
      },
    });
  };

  const handleOpenSignIn = (prefillEmail?: string) => {
    hapticLight();
    router.push({
      pathname: '/auth',
      params: {
        mode: 'sign-in',
        ...(prefillEmail ? { email: prefillEmail } : {}),
      },
    });
  };

  const handleProceedFromGoals = () => {
    hapticLight();
    if (isAuthenticated) {
      navigateToQualification();
      return;
    }
    setAuthError(null);
    setEmailAlreadyExists(false);
    setAwaitingEmailVerification(false);
    setStep(2);
  };

  const handleCreateOnboardingAccount = async () => {
    setAuthError(null);
    setEmailAlreadyExists(false);
    setCreatingAccount(true);
    try {
      const res = await signUpAccount({
        fullName,
        email,
        password,
        onboardingGoals: selectedGoals,
      });

      if (!res.ok) {
        setAuthError(res.error ?? 'Could not create your account.');
        if (res.alreadyExists) {
          setEmailAlreadyExists(true);
        }
        return;
      }

      hapticSuccess();
      if (res.requiresEmailVerification) {
        setAwaitingEmailVerification(true);
        return;
      }

      navigateToQualification();
    } finally {
      setCreatingAccount(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style="dark" />

      {/* STEP 0: EDITORIAL PHOTOGRAPHY-LED WELCOME */}
      {step === 0 ? (
        <Animated.View
          key="welcome-step-0"
          entering={FadeIn.duration(280)}
          exiting={FadeOut.duration(160)}
          className="flex-1"
        >
          <ResponsiveContainer
            variant={useWideSplitWelcome ? 'standard' : 'narrow'}
            safeHorizontal={false}
            fill
            style={{ justifyContent: 'space-between', paddingTop: isTablet ? 18 : 10, paddingBottom: isTablet ? 24 : 20 }}
          >
            {/* Top Bar: Minimal Brand Lockup + Sign In */}
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2.5">
                <NovaLifeLogo size={30} />
                <Text className="font-sans-semibold text-[16px] tracking-[-0.2px] text-ink">
                  NovaLife
                </Text>
              </View>

              <Pressable
                onPress={() => handleOpenSignIn()}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Sign in to an existing account"
                className="py-1.5 pl-3 active:opacity-60"
              >
                <Text className="font-sans-semibold text-[14.5px] text-ink-secondary">Sign in</Text>
              </Pressable>
            </View>

            {useWideSplitWelcome ? (
              /* iPad Landscape / Wide Split Layout: Hero on Left, Editorial Copy & CTAs on Right */
              <ScrollView
                className="flex-1"
                contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 20 }}
                showsVerticalScrollIndicator={false}
              >
                <View className="flex-row items-center gap-10">
                  <Animated.View
                    entering={FadeInDown.delay(60).duration(360).easing(Easing.out(Easing.cubic))}
                    style={{ flex: 1.05 }}
                  >
                    <EditorialWelcomeHero heroHeight={welcomeHeroHeight} />
                  </Animated.View>

                  <Animated.View
                    entering={FadeInDown.delay(130).duration(380).easing(Easing.out(Easing.cubic))}
                    style={{ flex: 0.95 }}
                    className="gap-6"
                  >
                    <View>
                      <Text className="font-serif text-[42px] leading-[48px] tracking-[-0.6px] text-ink">
                        Your daily protocol,{'\n'}personally delivered.
                      </Text>

                      <Text className="mt-3 font-sans text-[16px] leading-[24px] text-ink-secondary">
                        Precision peptides, daily rituals, and mobile registered nurses — guided
                        directly by Sir Larry’s care team.
                      </Text>
                    </View>

                    <View className="gap-3">
                      <Pressable
                        onPress={() => {
                          hapticLight();
                          setStep(1);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Get started"
                        className="h-[54px] w-full items-center justify-center rounded-full bg-forest active:bg-forest-soft"
                      >
                        <Text className="font-sans-semibold text-[16px] text-white">Get started</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleOpenSignIn()}
                        accessibilityRole="button"
                        accessibilityLabel="Sign in to existing account"
                        className="h-[48px] w-full items-center justify-center rounded-full bg-stone active:bg-border"
                      >
                        <Text className="font-sans-semibold text-[15px] text-ink">
                          I already have an account
                        </Text>
                      </Pressable>
                    </View>
                  </Animated.View>
                </View>
              </ScrollView>
            ) : (
              <>
                {/* Middle Section: Editorial Hero + Interactive Product Snippet + Copy */}
                <ScrollView
                  className="flex-1"
                  contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 16 }}
                  showsVerticalScrollIndicator={false}
                >
                  <Animated.View
                    entering={FadeInDown.delay(60).duration(360).easing(Easing.out(Easing.cubic))}
                  >
                    <EditorialWelcomeHero heroHeight={welcomeHeroHeight} />
                  </Animated.View>

                  <Animated.View
                    entering={FadeInDown.delay(130).duration(380).easing(Easing.out(Easing.cubic))}
                    className="mt-6"
                  >
                    <Text className="font-serif text-[34px] leading-[40px] tracking-[-0.6px] text-ink">
                      Your daily protocol,{'\n'}personally delivered.
                    </Text>

                    <Text className="mt-2.5 max-w-[380px] font-sans text-[15px] leading-[22px] text-ink-secondary">
                      Precision peptides, daily rituals, and mobile registered nurses — guided
                      directly by Sir Larry’s care team.
                    </Text>
                  </Animated.View>
                </ScrollView>

                {/* Bottom-Anchored Action Zone */}
                <View className="gap-2.5 pt-2">
                  <Pressable
                    onPress={() => {
                      hapticLight();
                      setStep(1);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Get started"
                    className="h-[54px] w-full items-center justify-center rounded-full bg-forest active:bg-forest-soft"
                  >
                    <Text className="font-sans-semibold text-[16px] text-white">Get started</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleOpenSignIn()}
                    accessibilityRole="button"
                    accessibilityLabel="Sign in to existing account"
                    className="h-[48px] w-full items-center justify-center rounded-full bg-stone active:bg-border"
                  >
                    <Text className="font-sans-semibold text-[15px] text-ink">
                      I already have an account
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </ResponsiveContainer>
        </Animated.View>
      ) : null}

      {/* STEP 1: PHOTO-ANCHORED FOCUS SELECTION */}
      {step === 1 ? (
        <Animated.View
          key="welcome-step-1"
          entering={FadeInDown.duration(300).easing(Easing.out(Easing.cubic))}
          exiting={FadeOut.duration(160)}
          className="flex-1 justify-between"
        >
          {/* Minimal Header Chrome */}
          <ResponsiveContainer variant="reading" safeHorizontal={false}>
            <View className="flex-row items-center justify-between pb-2 pt-3">
              <Pressable
                onPress={() => {
                  hapticLight();
                  setStep(0);
                }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Back"
                className="h-10 w-10 items-center justify-center rounded-full bg-stone active:bg-border"
              >
                <ArrowLeft size={17} color={Palette.ink} />
              </Pressable>

              <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-ink-muted">
                Step 1 of 2
              </Text>

              <Pressable
                onPress={() => handleOpenSignIn()}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Sign in"
                className="py-1.5 pl-3 active:opacity-60"
              >
                <Text className="font-sans-semibold text-[14px] text-brand-700">Sign in</Text>
              </Pressable>
            </View>
          </ResponsiveContainer>

          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 10, paddingBottom: 20 }}
          >
            <ResponsiveContainer variant="reading" safeHorizontal={false}>
              <Text className="font-serif text-[32px] leading-[38px] tracking-[-0.5px] text-ink">
                What are you{'\n'}focusing on?
              </Text>
              <Text className="mt-2 font-sans text-[15px] leading-[21px] text-ink-secondary">
                Select one or more. We’ll personalize your account and clinical assessment with Sir
                Larry.
              </Text>

              <View className="mt-6">
                <ResponsiveGrid columns={2} gap={10}>
                  {WELCOME_FOCUS_OPTIONS.map((option) => {
                    const selected = selectedGoals.includes(option.intakeGoal);
                    return (
                      <Pressable
                        key={option.intakeGoal}
                        onPress={() => toggleGoal(option.intakeGoal)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={option.label}
                        className={`flex-row items-center gap-3.5 rounded-[20px] border p-3 active:opacity-90 ${
                          selected
                            ? 'border-forest bg-brand-50/75'
                            : 'border-border/80 bg-white'
                        }`}
                      >
                        <View className="h-12 w-12 overflow-hidden rounded-[14px] border border-border/60 bg-stone">
                          <Image
                            source={getFocusThumbnail(option.icon)}
                            contentFit="cover"
                            transition={200}
                            style={{ width: '100%', height: '100%' }}
                          />
                        </View>

                        <View className="flex-1 pr-1">
                          <Text className="font-sans-semibold text-[15px] text-ink">
                            {option.label}
                          </Text>
                          <Text className="mt-0.5 font-sans text-[12.5px] text-ink-secondary">
                            {option.caption}
                          </Text>
                        </View>

                        <View
                          style={{
                            backgroundColor: selected ? Palette.forest : '#FFFFFF',
                            borderColor: selected ? Palette.forest : '#CFC9BC',
                            borderWidth: 1.5,
                          }}
                          className="mr-1 h-6 w-6 items-center justify-center rounded-full"
                        >
                          {selected ? <Check size={13} color="#FFFFFF" strokeWidth={2.8} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </ResponsiveGrid>
              </View>
            </ResponsiveContainer>
          </ScrollView>

          {/* Bottom-Anchored Action Zone */}
          <View className="border-t border-border/80 bg-surface pb-5 pt-4">
            <ResponsiveContainer variant="reading" safeHorizontal={false}>
              <Pressable
                onPress={handleProceedFromGoals}
                accessibilityRole="button"
                accessibilityLabel="Continue to account setup"
                className="h-[54px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest active:bg-forest-soft"
              >
                <Text className="font-sans-semibold text-[16px] text-white">
                  {isAuthenticated ? 'Continue to Qualification' : 'Continue'}
                </Text>
                <ArrowRight size={17} color="#FFFFFF" />
              </Pressable>
            </ResponsiveContainer>
          </View>
        </Animated.View>
      ) : null}

      {/* STEP 2: REAL ACCOUNT CREATION DURING ONBOARDING */}
      {step === 2 ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <Animated.View
            key="welcome-step-2"
            entering={FadeInDown.duration(300).easing(Easing.out(Easing.cubic))}
            exiting={FadeOut.duration(160)}
            className="flex-1 justify-between"
          >
            {/* Header */}
            <ResponsiveContainer variant="narrow" safeHorizontal={false}>
              <View className="flex-row items-center justify-between pb-2 pt-3">
                <Pressable
                  onPress={() => {
                    hapticLight();
                    if (awaitingEmailVerification) {
                      setAwaitingEmailVerification(false);
                    } else {
                      setStep(1);
                    }
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  className="h-10 w-10 items-center justify-center rounded-full bg-stone active:bg-border"
                >
                  <ArrowLeft size={17} color={Palette.ink} />
                </Pressable>

                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-ink-muted">
                  Step 2 of 2
                </Text>

                <Pressable
                  onPress={() => handleOpenSignIn(email.trim() || undefined)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in"
                  className="py-1.5 pl-3 active:opacity-60"
                >
                  <Text className="font-sans-semibold text-[14px] text-brand-700">Sign in</Text>
                </Pressable>
              </View>
            </ResponsiveContainer>

            <ScrollView
              className="flex-1"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingTop: 10, paddingBottom: 28 }}
            >
              <ResponsiveContainer variant="narrow" safeHorizontal={false} style={{ gap: 18 }}>
              {awaitingEmailVerification ? (
                <EmailVerificationCard
                  email={email.trim().toLowerCase()}
                  headline="Verify your email"
                  subtitle={`Your NovaLife account has been created for ${email.trim().toLowerCase()}. Confirm via the link in your inbox or enter your 6-digit code below to continue.`}
                  onVerified={navigateToQualification}
                  onSwitchToSignIn={() => handleOpenSignIn(email.trim().toLowerCase())}
                  secondaryActionLabel="Continue to Clinical Assessment Now"
                  onSecondaryAction={navigateToQualification}
                />
              ) : (
                <>
                  <View className="gap-2">
                    <Text className="font-serif text-[31px] leading-[37px] tracking-[-0.5px] text-ink">
                      Create your{'\n'}private account.
                    </Text>
                    <Text className="font-sans text-[15px] leading-[21px] text-ink-secondary">
                      Save your goals securely so Sir Larry’s team can prepare your tailored
                      protocol.
                    </Text>
                  </View>

                  {/* Selected focus goal pills */}
                  <View className="flex-row flex-wrap gap-1.5">
                    {selectedGoals.map((goal) => (
                      <View
                        key={goal}
                        className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1"
                      >
                        <Text className="font-sans-semibold text-[12px] text-brand-800">
                          {goal}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* Account Form Card */}
                  <View className="gap-3.5 rounded-[24px] border border-border/90 bg-white p-5">
                    <View className="gap-1.5">
                      <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                        Full Name *
                      </Text>
                      <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                        <User size={16} color={Palette.inkMuted} />
                        <TextInput
                          value={fullName}
                          onChangeText={(txt) => {
                            setFullName(txt);
                            if (authError) setAuthError(null);
                          }}
                          autoCapitalize="words"
                          textContentType="name"
                          autoComplete="name"
                          placeholder="e.g. Sophia Morales"
                          placeholderTextColor={Palette.inkMuted}
                          className="flex-1 py-3.5 font-sans text-[15px] text-ink"
                        />
                      </View>
                    </View>

                    <View className="gap-1.5">
                      <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                        Email Address *
                      </Text>
                      <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                        <Mail size={16} color={Palette.inkMuted} />
                        <TextInput
                          value={email}
                          onChangeText={(txt) => {
                            setEmail(txt);
                            if (authError) setAuthError(null);
                          }}
                          autoCapitalize="none"
                          autoCorrect={false}
                          keyboardType="email-address"
                          textContentType="emailAddress"
                          autoComplete="email"
                          placeholder="sophia@company.com"
                          placeholderTextColor={Palette.inkMuted}
                          className="flex-1 py-3.5 font-sans text-[15px] text-ink"
                        />
                      </View>
                    </View>

                    <View className="gap-1.5">
                      <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                        Password *
                      </Text>
                      <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                        <Lock size={16} color={Palette.inkMuted} />
                        <TextInput
                          value={password}
                          onChangeText={(txt) => {
                            setPassword(txt);
                            if (authError) setAuthError(null);
                          }}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          textContentType="newPassword"
                          autoComplete="new-password"
                          placeholder="At least 6 characters"
                          placeholderTextColor={Palette.inkMuted}
                          className="flex-1 py-3.5 font-sans text-[15px] text-ink"
                        />
                        <Pressable
                          onPress={() => setShowPassword((prev) => !prev)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? (
                            <EyeOff size={17} color={Palette.inkMuted} />
                          ) : (
                            <Eye size={17} color={Palette.inkMuted} />
                          )}
                        </Pressable>
                      </View>

                      {passwordStrength.level !== 'empty' ? (
                        <View className="mt-1 gap-1 px-1">
                          <View className="flex-row gap-1.5">
                            {[1, 2, 3].map((bar) => {
                              const filled =
                                (passwordStrength.level === 'weak' && bar === 1) ||
                                (passwordStrength.level === 'fair' && bar <= 2) ||
                                passwordStrength.level === 'strong';
                              const barColor =
                                passwordStrength.level === 'weak'
                                  ? 'bg-amber-500'
                                  : passwordStrength.level === 'fair'
                                    ? 'bg-brand-500'
                                    : 'bg-forest';
                              return (
                                <View
                                  key={bar}
                                  className={cn(
                                    'h-1 flex-1 rounded-full',
                                    filled ? barColor : 'bg-border',
                                  )}
                                />
                              );
                            })}
                          </View>
                          <Text className="font-sans text-[11.5px] text-ink-muted">
                            {passwordStrength.label}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {authError ? (
                      <View className="gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                        <Text className="font-sans-medium text-[13px] leading-[18px] text-rose-800">
                          {authError}
                        </Text>
                        {emailAlreadyExists ? (
                          <Pressable
                            onPress={() => handleOpenSignIn(email.trim())}
                            className="self-start rounded-full bg-rose-100 px-3 py-1.5"
                          >
                            <Text className="font-sans-semibold text-[12.5px] text-rose-900">
                              Sign in instead →
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}

                    <View className="flex-row items-center gap-2 pt-0.5">
                      <ShieldCheck size={14} color={Palette.brand700} />
                      <Text className="flex-1 font-sans text-[12px] text-ink-muted">
                        Private & encrypted · Reviewed exclusively by licensed clinicians
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-center gap-1.5">
                    <Text className="font-sans text-[14px] text-ink-secondary">
                      Already have an account?
                    </Text>
                    <Pressable
                      onPress={() => handleOpenSignIn(email.trim() || undefined)}
                      hitSlop={8}
                    >
                      <Text className="font-sans-semibold text-[14px] text-brand-700">
                        Sign in
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
              </ResponsiveContainer>
            </ScrollView>

            {/* Bottom-Anchored Action Zone */}
            {!awaitingEmailVerification ? (
              <View className="border-t border-border/80 bg-surface pb-5 pt-4">
                <ResponsiveContainer variant="narrow" safeHorizontal={false}>
                  <Pressable
                    onPress={handleCreateOnboardingAccount}
                    disabled={
                      creatingAccount ||
                      !fullName.trim() ||
                      !email.trim() ||
                      password.length < 6
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Create account and continue to qualification"
                    className={cn(
                      'h-[54px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest active:bg-forest-soft',
                      (creatingAccount ||
                        !fullName.trim() ||
                        !email.trim() ||
                        password.length < 6) &&
                        'opacity-45',
                    )}
                  >
                    {creatingAccount ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text className="font-sans-semibold text-[16px] text-white">
                          Create Account & Continue
                        </Text>
                        <ArrowRight size={17} color="#FFFFFF" />
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      hapticLight();
                      navigateToQualification();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Complete clinical assessment before creating account"
                    className="mt-2 items-center py-2 active:opacity-65"
                  >
                    <Text className="font-sans-medium text-[13.5px] text-ink-muted">
                      Start assessment first · create account at end
                    </Text>
                  </Pressable>
                </ResponsiveContainer>
              </View>
            ) : null}
          </Animated.View>
        </KeyboardAvoidingView>
      ) : null}
    </SafeAreaView>
  );
}
