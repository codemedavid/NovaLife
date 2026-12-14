import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthModalSheet } from '@/components/auth/AuthModalSheet';
import { EmailVerificationCard } from '@/components/auth/EmailVerificationCard';
import { BmiProjectionVisual } from '@/components/qualification/BmiProjectionVisual';
import { Badge } from '@/components/ui/Badge';
import { NovaLifeLogo } from '@/components/ui/NovaLifeLogo';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import {
  EditorialMedia,
  getNursePortrait,
  getProgramCover,
  getQualificationCover,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import {
  evaluatePasswordStrength,
  isValidEmail,
  resolveClientForAuthUser,
} from '@/engine/authEngine';
import {
  computeBmi,
  evaluateQualificationSubmission,
  extractBiometrics,
  getVisibleSteps,
  isBiometricsAnswer,
  isContactAnswer,
  isStepAnswered,
  isYesNoAnswer,
} from '@/engine/qualificationEngine';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { ClientProfile, ProgramTemplate } from '@/types/domain';
import type {
  BiometricsAnswer,
  ContactCaptureAnswer,
  QualificationAnswerValue,
  QualificationFlow,
  QualificationInvite,
  QualificationOption,
  QualificationStep,
  StructuredQualificationResult,
  YesNoAnswer,
} from '@/types/qualification';

interface QualificationRunnerProps {
  flow: QualificationFlow;
  invite?: QualificationInvite;
  previewMode?: boolean;
  /** When an already-registered client qualifies to join a program from Explore */
  existingClient?: ClientProfile;
  targetProgram?: ProgramTemplate;
  onClose: () => void;
  onCompleteNavigate: (clientId?: string) => void;
}

type RunnerStage = 'welcome' | 'questions' | 'analyzing' | 'result';

function hapticTap() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.04,
  shadowRadius: 8,
  elevation: 1,
} as const;

export function QualificationRunner({
  flow,
  invite,
  previewMode = false,
  existingClient,
  targetProgram,
  onClose,
  onCompleteNavigate,
}: QualificationRunnerProps) {
  const {
    state,
    isAuthenticated,
    authUser,
    userProfile,
    signUpAccount,
    submitStructuredQualification,
    submitProgramQualification,
  } = useApp();

  const authenticatedClient = useMemo(
    () =>
      isAuthenticated
        ? resolveClientForAuthUser(state.clients, {
            userId: authUser?.id,
            email: authUser?.email,
            profile: userProfile,
          })
        : undefined,
    [isAuthenticated, state.clients, authUser?.id, authUser?.email, userProfile],
  );

  const prefillClient = existingClient ?? authenticatedClient;
  const needsAccountCreation = !previewMode && !existingClient && !isAuthenticated;

  const [stage, setStage] = useState<RunnerStage>('welcome');
  const [stepIndex, setStepIndex] = useState(0);
  const [whyOpen, setWhyOpen] = useState(false);
  const [analyzeTick, setAnalyzeTick] = useState(0);
  const [createdClientId, setCreatedClientId] = useState<string | undefined>(undefined);
  const [programEnrolled, setProgramEnrolled] = useState(false);
  const [evaluatedResult, setEvaluatedResult] = useState<StructuredQualificationResult | null>(null);

  // Account creation password kept strictly outside `answers` so it never persists to DB or AsyncStorage
  const [accountPassword, setAccountPassword] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountAlreadyExists, setAccountAlreadyExists] = useState(false);
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [emailVerifiedInFlow, setEmailVerifiedInFlow] = useState(false);

  // Pre-fill contact step from existing client, signed-in user profile, or admin invite
  const initialAnswers = useMemo<Record<string, QualificationAnswerValue>>(() => {
    const map: Record<string, QualificationAnswerValue> = {};
    const contactStep = flow.steps.find((s) => s.type === 'contact_capture');
    if (contactStep) {
      map[contactStep.id] = {
        fullName: prefillClient?.fullName ?? userProfile?.fullName ?? invite?.recipientName ?? '',
        email: prefillClient?.email ?? authUser?.email ?? invite?.recipientEmail ?? '',
        phone: prefillClient?.phone ?? invite?.recipientPhone ?? '',
        location: prefillClient?.location ?? '',
        occupation: prefillClient?.occupation ?? '',
        preferHomeNurse: prefillClient?.intake.preferHomeNurse ?? true,
      };
    }
    const bioStep = flow.steps.find((s) => s.type === 'biometrics');
    if (bioStep) {
      map[bioStep.id] = {
        unitSystem: 'metric',
        heightCm: 170,
        weightKg: 82,
        targetWeightKg: 70,
      };
    }
    return map;
  }, [flow.steps, invite, prefillClient, userProfile?.fullName, authUser?.email]);

  const [answers, setAnswers] = useState<Record<string, QualificationAnswerValue>>(initialAnswers);
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSignedInMidFlow = (info: {
    clientId?: string | null;
    email?: string;
    fullName?: string;
  }) => {
    const contactStep = flow.steps.find((s) => s.type === 'contact_capture');
    if (contactStep) {
      const matched = info.clientId
        ? state.clients.find((c) => c.id === info.clientId)
        : undefined;
      setAnswers((prev) => {
        const existing = isContactAnswer(prev[contactStep.id])
          ? (prev[contactStep.id] as ContactCaptureAnswer)
          : undefined;
        return {
          ...prev,
          [contactStep.id]: {
            fullName: existing?.fullName || matched?.fullName || info.fullName || '',
            email: matched?.email || info.email || existing?.email || '',
            phone: existing?.phone || matched?.phone || '',
            location: existing?.location || matched?.location || '',
            occupation: existing?.occupation || matched?.occupation || '',
            preferHomeNurse: existing?.preferHomeNurse ?? matched?.intake.preferHomeNurse ?? true,
          },
        };
      });
    }
    setAccountError(null);
    setAccountAlreadyExists(false);
  };

  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    };
  }, []);

  const visibleSteps = useMemo(() => getVisibleSteps(flow, answers), [flow, answers]);
  const safeIndex = Math.min(stepIndex, Math.max(0, visibleSteps.length - 1));
  const currentStep: QualificationStep | undefined = visibleSteps[safeIndex];
  const currentAnswer = currentStep ? answers[currentStep.id] : undefined;
  const computedBiometrics = useMemo(() => extractBiometrics(flow, answers), [flow, answers]);

  const progressPct =
    visibleSteps.length > 0 ? Math.round(((safeIndex + 1) / visibleSteps.length) * 100) : 0;

  const canProceed = useMemo(() => {
    if (!currentStep) return false;
    if (!isStepAnswered(currentStep, currentAnswer)) return false;
    if (currentStep.type === 'contact_capture' && isContactAnswer(currentAnswer)) {
      if (!isValidEmail(currentAnswer.email)) return false;
      if (needsAccountCreation && accountPassword.length < 6) return false;
    }
    return true;
  }, [currentStep, currentAnswer, needsAccountCreation, accountPassword]);

  const setAnswer = (stepId: string, value: QualificationAnswerValue) => {
    setAnswers((prev) => ({ ...prev, [stepId]: value }));
  };

  const finalizeAndSubmit = (latestAnswers: Record<string, QualificationAnswerValue>) => {
    setAccountError(null);
    setAccountAlreadyExists(false);
    setStage('analyzing');
    setAnalyzeTick(0);

    const t1 = setTimeout(() => setAnalyzeTick(1), 420);
    const t2 = setTimeout(() => setAnalyzeTick(2), 860);

    void (async () => {
      const evaluated = evaluateQualificationSubmission({
        flow,
        answers: latestAnswers,
        inviteToken: invite?.token,
        programOverrideId: targetProgram?.id ?? invite?.programId,
      });

      let signedUpClientId: string | undefined =
        authenticatedClient?.id ?? userProfile?.clientId ?? undefined;
      let signedUpAuthUserId: string | undefined = authUser?.id;

      // Create the real Supabase account before finalizing submission for new unauthenticated users
      if (!previewMode && !existingClient && !isAuthenticated) {
        const signUpRes = await signUpAccount({
          fullName: evaluated.contact.fullName.trim() || 'NovaLife Member',
          email: evaluated.contact.email.trim(),
          password: accountPassword,
          phone: evaluated.contact.phone.trim() || undefined,
          location: evaluated.contact.location.trim() || undefined,
          occupation: evaluated.contact.occupation.trim() || undefined,
          onboardingGoals: evaluated.legacyBridge.primaryGoals,
        });

        if (!signUpRes.ok) {
          clearTimeout(t1);
          clearTimeout(t2);
          setAccountError(signUpRes.error ?? 'Could not create your account. Please try again.');
          setAccountAlreadyExists(Boolean(signUpRes.alreadyExists));
          const contactIdx = getVisibleSteps(flow, latestAnswers).findIndex(
            (s) => s.type === 'contact_capture',
          );
          if (contactIdx >= 0) {
            setStepIndex(contactIdx);
          }
          setStage('questions');
          return;
        }

        signedUpClientId = signUpRes.clientId ?? undefined;
        signedUpAuthUserId = signUpRes.user?.id;
        if (signUpRes.requiresEmailVerification) {
          setPendingVerificationEmail(evaluated.contact.email.trim().toLowerCase());
        }
      }

      // Give the brief clinical summary animation a natural beat
      await new Promise((resolve) => setTimeout(resolve, 900));
      clearTimeout(t1);
      clearTimeout(t2);
      setAnalyzeTick(2);
      setEvaluatedResult(evaluated.structured);

      if (!previewMode) {
        if (existingClient && targetProgram) {
          const res = submitProgramQualification({
            clientId: existingClient.id,
            programId: targetProgram.id,
            flowId: flow.id,
            answers: latestAnswers,
          });
          setProgramEnrolled(Boolean(res?.enrolled));
          setCreatedClientId(existingClient.id);
        } else {
          const client = submitStructuredQualification({
            flowId: flow.id,
            inviteId: invite?.id,
            inviteToken: invite?.token,
            programOverrideId: invite?.programId,
            existingClientId: signedUpClientId,
            authUserId: signedUpAuthUserId,
            answers: latestAnswers,
          });
          setCreatedClientId(client?.id);
        }
      }

      hapticSuccess();
      setStage('result');
    })();
  };

  const goNext = (overrideAnswers?: Record<string, QualificationAnswerValue>) => {
    if (autoAdvanceTimer.current) {
      clearTimeout(autoAdvanceTimer.current);
      autoAdvanceTimer.current = null;
    }
    setWhyOpen(false);
    const activeAnswers = overrideAnswers ?? answers;
    const nextVisible = getVisibleSteps(flow, activeAnswers);
    if (safeIndex + 1 >= nextVisible.length) {
      finalizeAndSubmit(activeAnswers);
    } else {
      setStepIndex(safeIndex + 1);
    }
  };

  const goBack = () => {
    if (autoAdvanceTimer.current) {
      clearTimeout(autoAdvanceTimer.current);
      autoAdvanceTimer.current = null;
    }
    setWhyOpen(false);
    if (stage === 'questions') {
      if (safeIndex === 0) {
        setStage('welcome');
      } else {
        setStepIndex(Math.max(0, safeIndex - 1));
      }
    } else {
      onClose();
    }
  };

  const handleSelectSingle = (step: QualificationStep, option: QualificationOption) => {
    hapticTap();
    const nextAnswers = { ...answers, [step.id]: option.id };
    setAnswers(nextAnswers);
    if (step.autoAdvance) {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
      autoAdvanceTimer.current = setTimeout(() => {
        goNext(nextAnswers);
      }, 240);
    }
  };

  const handleToggleMulti = (step: QualificationStep, option: QualificationOption) => {
    hapticTap();
    const prev = Array.isArray(answers[step.id]) ? (answers[step.id] as string[]) : [];
    const options = step.options ?? [];

    if (option.isExclusive) {
      const already = prev.includes(option.id);
      setAnswer(step.id, already ? [] : [option.id]);
      return;
    }

    const withoutExclusive = prev.filter(
      (id) => !options.find((o) => o.id === id)?.isExclusive,
    );
    const exists = withoutExclusive.includes(option.id);
    const next = exists
      ? withoutExclusive.filter((id) => id !== option.id)
      : [...withoutExclusive, option.id];
    setAnswer(step.id, next);
  };

  const handleSelectYesNo = (step: QualificationStep, choice: 'yes' | 'no') => {
    hapticTap();
    const existing = isYesNoAnswer(answers[step.id]) ? (answers[step.id] as YesNoAnswer) : undefined;
    const nextVal: YesNoAnswer = {
      choice,
      detail: choice === 'yes' ? existing?.detail ?? '' : undefined,
    };
    const nextAnswers = { ...answers, [step.id]: nextVal };
    setAnswers(nextAnswers);

    const needsDetail = choice === 'yes' && step.yesNoConfig?.askDetailOnYes;
    if (step.autoAdvance && !needsDetail) {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
      autoAdvanceTimer.current = setTimeout(() => {
        goNext(nextAnswers);
      }, 240);
    }
  };

  const recommendedProgram = useMemo(() => {
    if (targetProgram) return targetProgram;
    const id = evaluatedResult?.recommendedProgramId ?? invite?.programId ?? flow.defaultRecommendedProgramId;
    return id ? state.programs.find((p) => p.id === id) : undefined;
  }, [targetProgram, evaluatedResult?.recommendedProgramId, invite?.programId, flow.defaultRecommendedProgramId, state.programs]);

  const linkedPrograms = useMemo(
    () => state.programs.filter((p) => flow.linkedProgramIds.includes(p.id)),
    [state.programs, flow.linkedProgramIds],
  );

  // =========================================================================
  // STAGE 1: WELCOME SPLASH (Editorial Photography + Sir Larry Human Anchor)
  // =========================================================================
  if (stage === 'welcome') {
    const heroCover = targetProgram
      ? getProgramCover(targetProgram.id, targetProgram.category)
      : getQualificationCover(flow.category, flow.defaultRecommendedProgramId);

    return (
      <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
        <View className="mx-auto w-full max-w-[600px] flex-1 justify-between px-6 pb-6 pt-3">
          {/* Top quiet chrome */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <NovaLifeLogo size={32} />
              <Text className="font-sans-bold text-[13.5px] tracking-[0.8px] text-forest">
                NOVALIFE
              </Text>
              {previewMode ? <Badge label="Preview Mode" tone="amber" /> : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close qualification"
              className="h-10 w-10 items-center justify-center rounded-full border border-border/80 bg-white active:bg-stone"
            >
              <X size={18} color={Palette.inkSecondary} />
            </Pressable>
          </View>

          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingVertical: 18, gap: 20 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Editorial Cover Hero with Real Photography */}
            <View
              style={[CARD_SHADOW, { height: 224 }]}
              className="relative overflow-hidden rounded-[26px] bg-forest"
            >
              <Image
                source={heroCover}
                contentFit="cover"
                transition={240}
                style={StyleSheet.absoluteFill}
              />
              <ScrimOverlay variant="editorial" tint="#0A1D15" />

              <View className="flex-1 justify-between p-5">
                <View className="flex-row items-center justify-between">
                  <View
                    style={{ backgroundColor: 'rgba(246, 244, 239, 0.9)' }}
                    className="flex-row items-center gap-1.5 rounded-full px-3 py-1"
                  >
                    <Clock size={11} color={Palette.forest} />
                    <Text className="font-sans-bold text-[10.5px] uppercase tracking-[0.8px] text-forest">
                      {flow.heroEyebrow} · ~{flow.estimatedMinutes} MIN
                    </Text>
                  </View>
                </View>

                <View className="gap-1.5">
                  <Text className="font-serif text-[27px] leading-[33px] tracking-[-0.3px] text-white">
                    {flow.heroHeadline}
                  </Text>
                </View>
              </View>
            </View>

            {/* Personal invite / Clinical Director endorsement with Sir Larry's real portrait */}
            <View
              style={CARD_SHADOW}
              className="flex-row items-start gap-3.5 rounded-[22px] border border-border/80 bg-white p-4"
            >
              <View className="h-12 w-12 overflow-hidden rounded-full border border-border bg-stone">
                <Image
                  source={getSirLarryPortrait()}
                  contentFit="cover"
                  contentPosition="top"
                  style={{ width: '100%', height: '100%' }}
                />
              </View>
              <View className="flex-1 gap-1">
                <Text className="font-sans-semibold text-[11.5px] uppercase tracking-[0.7px] text-brand-700">
                  {targetProgram
                    ? `Qualification for ${targetProgram.title}`
                    : invite?.recipientName
                      ? `Private Invite for ${invite.recipientName}`
                      : 'Reviewed by Sir Larry, NP'}
                </Text>
                <Text className="font-sans text-[14px] leading-[20px] text-ink-secondary">
                  {invite?.personalNote ? `“${invite.personalNote}”` : flow.heroBody}
                </Text>
              </View>
            </View>

            {/* Trust pillars (clean borderless rows, zero card clutter) */}
            <View className="gap-3 border-y border-border/80 py-4">
              {flow.heroBadges.map((badge, idx) => (
                <View key={`${badge}-${idx}`} className="flex-row items-center gap-3">
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-brand-50">
                    <Check size={14} color={Palette.brand700} strokeWidth={2.6} />
                  </View>
                  <Text className="font-sans-medium text-[15px] text-ink">{badge}</Text>
                </View>
              ))}
            </View>

            {/* Medications / Programs screened */}
            {flow.linkedMedications.length > 0 || linkedPrograms.length > 0 ? (
              <View className="gap-2">
                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-ink-muted">
                  Protocols Covered in This Assessment
                </Text>
                <Text className="font-sans-medium text-[14px] leading-[21px] text-ink">
                  {flow.linkedMedications.join('  ·  ')}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Pinned Thumb-Zone Primary CTA */}
          <View className="gap-3 pt-2">
            <Pressable
              onPress={() => {
                hapticTap();
                setStepIndex(0);
                setStage('questions');
              }}
              accessibilityRole="button"
              accessibilityLabel="Start qualification assessment"
              className="min-h-[56px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest px-6 active:bg-forest-soft"
            >
              <Text className="font-sans-semibold text-[16px] text-white">
                Start Qualification
              </Text>
              <ArrowRight size={18} color="#FFFFFF" />
            </Pressable>

            <View className="flex-row items-center justify-center gap-1.5">
              <Lock size={12} color={Palette.inkMuted} />
              <Text className="font-sans text-[12px] text-ink-muted">
                100% confidential · Reviewed only by licensed clinicians
              </Text>
            </View>

            {needsAccountCreation ? (
              <Pressable
                onPress={() => {
                  hapticTap();
                  setSignInModalOpen(true);
                }}
                className="items-center py-1 active:opacity-65"
              >
                <Text className="font-sans text-[13px] text-ink-secondary">
                  Already have an account?{' '}
                  <Text className="font-sans-semibold text-brand-700">Sign in</Text>
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <AuthModalSheet
          visible={signInModalOpen}
          onClose={() => setSignInModalOpen(false)}
          initialEmail={invite?.recipientEmail ?? ''}
          onSignedIn={handleSignedInMidFlow}
        />
      </SafeAreaView>
    );
  }

  // =========================================================================
  // STAGE 3: ANALYZING / CLINICAL MATCHING INTERSTITIAL
  // =========================================================================
  if (stage === 'analyzing') {
    const checks = [
      'Reviewing your goals & baseline profile',
      'Checking clinical safety & contraindications',
      'Preparing your file for Sir Larry’s medical review',
    ];
    return (
      <SafeAreaView className="flex-1 bg-forest" edges={['top', 'bottom', 'left', 'right']}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image
            source={getQualificationCover(flow.category, flow.defaultRecommendedProgramId)}
            contentFit="cover"
            style={[StyleSheet.absoluteFill, { opacity: 0.2 }]}
          />
          <ScrimOverlay variant="hero" tint="#0A1D15" />
        </View>

        <View className="mx-auto w-full max-w-[460px] flex-1 items-center justify-center px-8">
          <View className="h-20 w-20 overflow-hidden rounded-full border-2 border-[#D4AF6A] bg-forest-soft">
            <Image
              source={getSirLarryPortrait()}
              contentFit="cover"
              contentPosition="top"
              style={{ width: '100%', height: '100%' }}
            />
          </View>
          <Text className="mt-6 text-center font-serif text-[28px] leading-[34px] text-white">
            Building your clinical summary
          </Text>
          <Text className="mt-2 text-center font-sans text-[14px] leading-[21px] text-brand-200">
            Preparing your eligibility file for Sir Larry, NP…
          </Text>

          <View className="mt-8 w-full gap-3.5">
            {checks.map((label, idx) => {
              const done = analyzeTick >= idx;
              return (
                <View
                  key={label}
                  className={cn(
                    'flex-row items-center gap-3 rounded-2xl px-4 py-3.5',
                    done ? 'bg-white/14' : 'bg-white/[0.05]',
                  )}
                >
                  <View
                    className={cn(
                      'h-6 w-6 items-center justify-center rounded-full',
                      done ? 'bg-brand-400' : 'border border-white/25',
                    )}
                  >
                    {done ? <Check size={14} color={Palette.forest} strokeWidth={3} /> : null}
                  </View>
                  <Text
                    className={cn(
                      'flex-1 font-sans-medium text-[14px]',
                      done ? 'text-white' : 'text-white/45',
                    )}
                  >
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // STAGE 4: PERSONALIZED OUTCOME & NEXT STEPS SCREEN
  // =========================================================================
  if (stage === 'result' && evaluatedResult) {
    const isIneligible = evaluatedResult.eligibilityResult === 'ineligible';
    const isNeedsReview = evaluatedResult.eligibilityResult === 'needs_review';

    return (
      <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
        <View className="mx-auto w-full max-w-[600px] flex-1 justify-between px-6 pb-6 pt-4">
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 24, gap: 20 }}
            showsVerticalScrollIndicator={false}
          >
            {previewMode ? (
              <View className="flex-row items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                <Text className="font-sans-semibold text-[13px] text-amber-900">
                  Preview Mode — No client record was created
                </Text>
              </View>
            ) : null}

            {/* Status Emblem + Headline */}
            <View className="gap-3 pt-4">
              <View className="flex-row items-center gap-2.5">
                <View
                  className={cn(
                    'h-12 w-12 items-center justify-center rounded-full',
                    isIneligible ? 'bg-amber-100' : 'bg-brand-100',
                  )}
                >
                  {isIneligible ? (
                    <AlertTriangle size={24} color={Palette.amberText} />
                  ) : (
                    <CheckCircle2 size={26} color={Palette.brand700} />
                  )}
                </View>
                <Badge
                  label={
                    isIneligible
                      ? 'Live Consult Required'
                      : isNeedsReview
                        ? 'Clinician Review Flagged'
                        : targetProgram && programEnrolled
                          ? 'Qualified & Unlocked'
                          : 'Pre-Qualified'
                  }
                  tone={isIneligible ? 'amber' : isNeedsReview ? 'blue' : 'green'}
                />
              </View>

              <Text className="font-serif text-[32px] leading-[38px] text-ink">
                {isIneligible
                  ? flow.disqualificationHeadline
                  : targetProgram && programEnrolled
                    ? 'You’re qualified — protocol unlocked'
                    : flow.completionHeadline}
              </Text>

              <Text className="font-sans text-[15px] leading-[23px] text-ink-secondary">
                {isIneligible
                  ? flow.disqualificationMessage
                  : targetProgram && programEnrolled
                    ? `Your screening cleared all clinical safety checks. ${targetProgram.title} is now active in your NovaLife workspace.`
                    : flow.completionBody}
              </Text>
            </View>

            {/* Account Verification Banner when Supabase Email Confirmations are enabled */}
            {pendingVerificationEmail && !emailVerifiedInFlow ? (
              <EmailVerificationCard
                email={pendingVerificationEmail}
                headline="Verify your email to activate login"
                subtitle={`Your clinical assessment has been sent to Sir Larry and your account was created for ${pendingVerificationEmail}. Confirm via the email link or enter the 6-digit code below.`}
                onVerified={() => setEmailVerifiedInFlow(true)}
              />
            ) : emailVerifiedInFlow ? (
              <View className="flex-row items-center gap-2.5 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3.5">
                <CheckCircle2 size={18} color={Palette.brand700} />
                <Text className="flex-1 font-sans-semibold text-[13.5px] text-brand-900">
                  Account verified & signed in — your NovaLife portal is ready.
                </Text>
              </View>
            ) : null}

            {/* Biometrics snapshot if collected */}
            {evaluatedResult.biometrics ? (
              <View
                style={CARD_SHADOW}
                className="flex-row items-center justify-between rounded-[22px] border border-border bg-white p-4"
              >
                <View>
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.8px] text-ink-muted">
                    Baseline BMI
                  </Text>
                  <Text className="mt-0.5 font-serif text-[26px] text-forest">
                    {evaluatedResult.biometrics.bmi.toFixed(1)}{' '}
                    <Text className="font-sans text-[14px] text-ink-secondary">
                      · {evaluatedResult.biometrics.bmiCategory}
                    </Text>
                  </Text>
                </View>
                <Badge label="Recorded" tone="green" />
              </View>
            ) : null}

            {/* Recommended Protocol Match Preview (Editorial Cover Card) */}
            {!isIneligible && recommendedProgram ? (
              <View
                style={[CARD_SHADOW, { height: 228 }]}
                className="relative overflow-hidden rounded-[26px] bg-forest"
              >
                <Image
                  source={getProgramCover(recommendedProgram.id, recommendedProgram.category)}
                  contentFit="cover"
                  transition={220}
                  style={StyleSheet.absoluteFill}
                />
                <ScrimOverlay variant="editorial" tint="#0A1D15" />

                <View className="flex-1 justify-between p-5">
                  <View
                    style={{ backgroundColor: 'rgba(246, 244, 239, 0.9)' }}
                    className="self-start rounded-full px-3 py-1"
                  >
                    <Text className="font-sans-bold text-[10.5px] uppercase tracking-[0.8px] text-forest">
                      Recommended Protocol Match
                    </Text>
                  </View>

                  <View className="gap-1.5">
                    <Text className="font-serif text-[23px] leading-[28px] text-white">
                      {recommendedProgram.title}
                    </Text>
                    <Text numberOfLines={2} className="font-sans text-[13.5px] leading-[19px] text-white/85">
                      {recommendedProgram.subtitle}
                    </Text>
                    <View className="mt-1 flex-row items-center gap-2">
                      <Image
                        source={getSirLarryPortrait()}
                        contentFit="cover"
                        contentPosition="top"
                        style={{ width: 22, height: 22, borderRadius: 11 }}
                      />
                      <Text className="font-sans-medium text-[12px] text-brand-200">
                        {recommendedProgram.durationWeeks} weeks ·{' '}
                        {targetProgram && programEnrolled
                          ? 'Active in your workspace'
                          : 'Pending Sir Larry’s approval'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            ) : null}

            {/* What happens next timeline with real human & product visuals */}
            <View style={CARD_SHADOW} className="gap-4 rounded-[22px] border border-border bg-white p-5">
              <Text className="font-sans-semibold text-[11.5px] uppercase tracking-[0.9px] text-ink-muted">
                What Happens Next
              </Text>
              {[
                {
                  step: '1',
                  title: 'Licensed Clinician Review',
                  desc: 'Sir Larry reviews your health profile, safety flags, and goals.',
                  image: getSirLarryPortrait(),
                  isPortrait: true,
                },
                {
                  step: '2',
                  title: 'Protocol Approval & Unlock',
                  desc: 'Your customized schedule, video guides, and compound kit appear in-app.',
                  image: EditorialMedia.rituals.amberVial,
                  isPortrait: false,
                },
                {
                  step: '3',
                  title: 'Concierge Kickoff',
                  desc: 'Optional home/office mobile nurse visit or 1-on-1 telehealth walkthrough.',
                  image: getNursePortrait('nurse-maya'),
                  isPortrait: true,
                },
              ].map((row) => (
                <View key={row.step} className="flex-row items-center gap-3.5">
                  <View
                    className={cn(
                      'h-11 w-11 overflow-hidden border border-border/70 bg-stone',
                      row.isPortrait ? 'rounded-full' : 'rounded-xl',
                    )}
                  >
                    <Image
                      source={row.image}
                      contentFit="cover"
                      contentPosition={row.isPortrait ? 'top' : 'center'}
                      style={{ width: '100%', height: '100%' }}
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="font-sans-semibold text-[14.5px] text-ink">{row.title}</Text>
                    <Text className="font-sans text-[13px] leading-[18.5px] text-ink-secondary">
                      {row.desc}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>

          <Pressable
            onPress={() => onCompleteNavigate(createdClientId)}
            accessibilityRole="button"
            className="min-h-[56px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest px-6 active:bg-forest-soft"
          >
            <Text className="font-sans-semibold text-[16px] text-white">
              {previewMode
                ? 'Done Previewing'
                : targetProgram
                  ? programEnrolled
                    ? `Open ${targetProgram.title}`
                    : 'Return to Program'
                  : 'Continue to My NovaLife Portal'}
            </Text>
            <ArrowRight size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // =========================================================================
  // STAGE 2: ONE-QUESTION-PER-SCREEN CONVERSATIONAL FLOW
  // =========================================================================
  if (!currentStep) return null;

  const isLastStep = safeIndex === visibleSteps.length - 1;
  const showBottomCta =
    !(
      (currentStep.type === 'single_choice' ||
        (currentStep.type === 'yes_no' && !currentStep.yesNoConfig?.askDetailOnYes)) &&
      currentStep.autoAdvance &&
      !canProceed
    );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="mx-auto w-full max-w-[600px] flex-1">
          {/* Minimal Hims/Hers Header + Linear Progress Bar */}
          <View className="px-5 pb-3 pt-2">
            <View className="flex-row items-center justify-between">
              <Pressable
                onPress={goBack}
                accessibilityRole="button"
                accessibilityLabel="Previous step"
                className="h-10 w-10 items-center justify-center rounded-full active:bg-stone"
              >
                <ArrowLeft size={20} color={Palette.ink} />
              </Pressable>

              <View className="items-center">
                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-ink-muted">
                  {currentStep.sectionLabel || flow.title}
                </Text>
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="font-sans text-[11px] text-ink-muted/80"
                >
                  {safeIndex + 1} of {visibleSteps.length}
                </Text>
              </View>

              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Exit qualification"
                className="h-10 w-10 items-center justify-center rounded-full active:bg-stone"
              >
                <X size={18} color={Palette.inkSecondary} />
              </Pressable>
            </View>

            {/* Sleek continuous progress bar */}
            <View className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-border/80">
              <View
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-forest"
              />
            </View>
          </View>

          {/* Animated Step Body */}
          <ScrollView
            className="flex-1 px-6"
            contentContainerStyle={{ paddingTop: 14, paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View
              key={currentStep.id}
              entering={FadeInRight.duration(220)}
              exiting={FadeOutLeft.duration(150)}
              className="gap-5"
            >
              {/* Question Headline & Subtitle */}
              {currentStep.type !== 'interstitial' ? (
                <View className="gap-2">
                  <Text className="font-serif text-[28px] leading-[35px] tracking-[-0.3px] text-ink">
                    {currentStep.title}
                  </Text>
                  {currentStep.subtitle ? (
                    <Text className="font-sans text-[15px] leading-[22px] text-ink-secondary">
                      {currentStep.subtitle}
                    </Text>
                  ) : null}

                  {/* Expandable Hims/Hers "Why we ask this" tooltip */}
                  {currentStep.whyWeAsk ? (
                    <View className="pt-1">
                      <Pressable
                        onPress={() => setWhyOpen((prev) => !prev)}
                        className="flex-row items-center gap-1.5 self-start py-1"
                      >
                        <HelpCircle size={14} color={Palette.brand700} />
                        <Text className="font-sans-semibold text-[13px] text-brand-700">
                          Why do we ask this?
                        </Text>
                        {whyOpen ? (
                          <ChevronUp size={14} color={Palette.brand700} />
                        ) : (
                          <ChevronDown size={14} color={Palette.brand700} />
                        )}
                      </Pressable>
                      {whyOpen ? (
                        <Animated.View
                          entering={FadeIn.duration(180)}
                          className="mt-1.5 rounded-2xl border border-brand-200/80 bg-brand-50/80 p-3.5"
                        >
                          <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                            {currentStep.whyWeAsk}
                          </Text>
                        </Animated.View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* STEP TYPE RENDERERS */}
              {currentStep.type === 'single_choice' ? (
                <View className="gap-3">
                  {(currentStep.options ?? []).map((opt) => {
                    const selected = currentAnswer === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => handleSelectSingle(currentStep, opt)}
                        style={CARD_SHADOW}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        className={cn(
                          'flex-row items-center justify-between gap-3 rounded-[20px] border-[1.5px] px-5 py-4',
                          selected
                            ? 'border-forest bg-brand-50/90'
                            : 'border-border bg-white active:bg-stone/50',
                        )}
                      >
                        <View className="flex-1 gap-1">
                          <View className="flex-row items-center gap-2">
                            <Text
                              className={cn(
                                'font-sans-semibold text-[16px] leading-[22px]',
                                selected ? 'text-forest' : 'text-ink',
                              )}
                            >
                              {opt.label}
                            </Text>
                            {opt.badge ? (
                              <View className="rounded-full bg-brand-100 px-2.5 py-0.5">
                                <Text className="font-sans-semibold text-[10px] uppercase tracking-[0.5px] text-brand-800">
                                  {opt.badge}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          {opt.subtitle ? (
                            <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                              {opt.subtitle}
                            </Text>
                          ) : null}
                        </View>

                        <View
                          className={cn(
                            'h-6 w-6 items-center justify-center rounded-full border-[1.5px]',
                            selected ? 'border-forest bg-forest' : 'border-border bg-white',
                          )}
                        >
                          {selected ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {currentStep.type === 'multi_choice' ? (
                <View className="gap-3">
                  {(currentStep.options ?? []).map((opt) => {
                    const selectedIds = Array.isArray(currentAnswer) ? currentAnswer : [];
                    const selected = selectedIds.includes(opt.id);
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => handleToggleMulti(currentStep, opt)}
                        style={CARD_SHADOW}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        className={cn(
                          'flex-row items-center justify-between gap-3 rounded-[20px] border-[1.5px] px-5 py-4',
                          selected
                            ? 'border-forest bg-brand-50/90'
                            : 'border-border bg-white active:bg-stone/50',
                        )}
                      >
                        <View className="flex-1 gap-0.5">
                          <Text
                            className={cn(
                              'font-sans-semibold text-[15px] leading-[21px]',
                              selected ? 'text-forest' : 'text-ink',
                            )}
                          >
                            {opt.label}
                          </Text>
                          {opt.subtitle ? (
                            <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                              {opt.subtitle}
                            </Text>
                          ) : null}
                        </View>

                        <View
                          className={cn(
                            'h-6 w-6 items-center justify-center rounded-lg border-[1.5px]',
                            selected ? 'border-forest bg-forest' : 'border-border bg-white',
                          )}
                        >
                          {selected ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {currentStep.type === 'yes_no' ? (
                <View className="gap-3.5">
                  {(['yes', 'no'] as const).map((choice) => {
                    const ans = isYesNoAnswer(currentAnswer) ? currentAnswer : undefined;
                    const selected = ans?.choice === choice;
                    const label =
                      choice === 'yes'
                        ? (currentStep.yesNoConfig?.yesLabel ?? 'Yes')
                        : (currentStep.yesNoConfig?.noLabel ?? 'No');
                    return (
                      <Pressable
                        key={choice}
                        onPress={() => handleSelectYesNo(currentStep, choice)}
                        style={CARD_SHADOW}
                        className={cn(
                          'flex-row items-center justify-between rounded-[20px] border-[1.5px] px-5 py-4',
                          selected
                            ? 'border-forest bg-brand-50/90'
                            : 'border-border bg-white active:bg-stone/50',
                        )}
                      >
                        <Text
                          className={cn(
                            'font-sans-semibold text-[16px]',
                            selected ? 'text-forest' : 'text-ink',
                          )}
                        >
                          {label}
                        </Text>
                        <View
                          className={cn(
                            'h-6 w-6 items-center justify-center rounded-full border-[1.5px]',
                            selected ? 'border-forest bg-forest' : 'border-border bg-white',
                          )}
                        >
                          {selected ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                      </Pressable>
                    );
                  })}

                  {isYesNoAnswer(currentAnswer) &&
                  currentAnswer.choice === 'yes' &&
                  currentStep.yesNoConfig?.askDetailOnYes ? (
                    <View className="gap-1.5 pt-1">
                      <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                        Additional details for Sir Larry
                      </Text>
                      <TextInput
                        value={currentAnswer.detail ?? ''}
                        onChangeText={(text) =>
                          setAnswer(currentStep.id, { choice: 'yes', detail: text })
                        }
                        multiline
                        placeholder={
                          currentStep.yesNoConfig.detailPlaceholder ??
                          'Briefly share relevant history…'
                        }
                        placeholderTextColor={Palette.inkMuted}
                        className="min-h-[88px] rounded-2xl border border-border bg-white px-4 py-3.5 font-sans text-[15px] text-ink"
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}

              {currentStep.type === 'biometrics' ? (
                <BiometricsStepBody
                  value={
                    isBiometricsAnswer(currentAnswer)
                      ? currentAnswer
                      : { unitSystem: 'metric', heightCm: 170, weightKg: 82, targetWeightKg: 70 }
                  }
                  onChange={(next) => setAnswer(currentStep.id, next)}
                />
              ) : null}

              {currentStep.type === 'bmi_projection' && computedBiometrics ? (
                <BmiProjectionVisual biometrics={computedBiometrics} />
              ) : null}

              {currentStep.type === 'interstitial' ? (
                <View className="gap-5 rounded-[28px] bg-forest p-6">
                  {currentStep.interstitial?.eyebrow ? (
                    <View className="flex-row items-center gap-1.5">
                      <Sparkles size={14} color={Palette.champagne} />
                      <Text className="font-sans-semibold text-[11px] uppercase tracking-[1px] text-brand-200">
                        {currentStep.interstitial.eyebrow}
                      </Text>
                    </View>
                  ) : null}

                  <Text className="font-serif text-[30px] leading-[36px] text-white">
                    {currentStep.title}
                  </Text>

                  {currentStep.subtitle ? (
                    <Text className="font-sans text-[15px] leading-[23px] text-white/85">
                      {currentStep.subtitle}
                    </Text>
                  ) : null}

                  {currentStep.interstitial?.statValue ? (
                    <View className="rounded-2xl bg-white/[0.09] p-4">
                      <Text className="font-serif text-[36px] leading-[42px] text-amber-200">
                        {currentStep.interstitial.statValue}
                      </Text>
                      {currentStep.interstitial.statLabel ? (
                        <Text className="mt-1 font-sans text-[13px] leading-[19px] text-white/85">
                          {currentStep.interstitial.statLabel}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  {currentStep.interstitial?.bullets?.length ? (
                    <View className="gap-3 pt-1">
                      {currentStep.interstitial.bullets.map((bullet) => (
                        <View key={bullet} className="flex-row items-start gap-2.5">
                          <View className="mt-0.5 h-5 w-5 items-center justify-center rounded-full bg-brand-400/25">
                            <Check size={12} color={Palette.brand200} strokeWidth={3} />
                          </View>
                          <Text className="flex-1 font-sans text-[14px] leading-[20px] text-white/90">
                            {bullet}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {currentStep.interstitial?.trustNote ? (
                    <Text className="border-t border-white/15 pt-3 font-sans text-[11px] leading-[17px] text-white/65">
                      {currentStep.interstitial.trustNote}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {currentStep.type === 'scale_rating' ? (
                <ScaleStepBody
                  step={currentStep}
                  value={typeof currentAnswer === 'number' ? currentAnswer : undefined}
                  onSelect={(val) => {
                    hapticTap();
                    setAnswer(currentStep.id, val);
                  }}
                />
              ) : null}

              {currentStep.type === 'text_input' ? (
                <View className="gap-3">
                  {currentStep.textConfig?.quickChips?.length ? (
                    <View className="flex-row flex-wrap gap-2">
                      {currentStep.textConfig.quickChips.map((chip) => {
                        const val = typeof currentAnswer === 'string' ? currentAnswer : '';
                        const active = val.trim().toLowerCase() === chip.toLowerCase();
                        return (
                          <Pressable
                            key={chip}
                            onPress={() => {
                              hapticTap();
                              setAnswer(currentStep.id, chip);
                            }}
                            className={cn(
                              'rounded-full border px-3.5 py-2',
                              active
                                ? 'border-forest bg-forest'
                                : 'border-border bg-white active:bg-stone',
                            )}
                          >
                            <Text
                              className={cn(
                                'font-sans-semibold text-[13px]',
                                active ? 'text-white' : 'text-ink-secondary',
                              )}
                            >
                              {chip}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}

                  <TextInput
                    value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                    onChangeText={(txt) => setAnswer(currentStep.id, txt)}
                    multiline={currentStep.textConfig?.multiline ?? true}
                    placeholder={currentStep.textConfig?.placeholder ?? 'Type your answer here…'}
                    placeholderTextColor={Palette.inkMuted}
                    textAlignVertical={currentStep.textConfig?.multiline ? 'top' : 'center'}
                    className={cn(
                      'rounded-[20px] border border-border bg-white px-4 py-4 font-sans text-[15px] text-ink',
                      currentStep.textConfig?.multiline !== false ? 'min-h-[120px]' : 'min-h-[54px]',
                    )}
                  />
                </View>
              ) : null}

              {currentStep.type === 'contact_capture' ? (
                <ContactStepBody
                  value={
                    isContactAnswer(currentAnswer)
                      ? currentAnswer
                      : {
                          fullName: '',
                          email: '',
                          phone: '',
                          location: '',
                          occupation: '',
                          preferHomeNurse: true,
                        }
                  }
                  onChange={(next) => {
                    setAnswer(currentStep.id, next);
                    if (accountError) setAccountError(null);
                  }}
                  needsAccountCreation={needsAccountCreation}
                  signedInEmail={isAuthenticated ? (authUser?.email ?? userProfile?.email) : undefined}
                  previewMode={previewMode}
                  password={accountPassword}
                  onChangePassword={(pwd) => {
                    setAccountPassword(pwd);
                    if (accountError) setAccountError(null);
                  }}
                  accountError={accountError}
                  accountAlreadyExists={accountAlreadyExists}
                  onOpenSignIn={() => setSignInModalOpen(true)}
                />
              ) : null}

              {currentStep.type === 'consent_review' ? (
                <View className="gap-4">
                  <Pressable
                    onPress={() => {
                      hapticTap();
                      setAnswer(currentStep.id, currentAnswer !== true);
                    }}
                    style={CARD_SHADOW}
                    className={cn(
                      'flex-row items-start gap-3.5 rounded-[22px] border-[1.5px] p-5',
                      currentAnswer === true
                        ? 'border-forest bg-brand-50/90'
                        : 'border-border bg-white',
                    )}
                  >
                    <View
                      className={cn(
                        'mt-0.5 h-6 w-6 items-center justify-center rounded-lg border-[1.5px]',
                        currentAnswer === true
                          ? 'border-forest bg-forest'
                          : 'border-border bg-white',
                      )}
                    >
                      {currentAnswer === true ? (
                        <Check size={14} color="#FFFFFF" strokeWidth={3} />
                      ) : null}
                    </View>
                    <View className="flex-1 gap-1">
                      <Text className="font-sans-semibold text-[15px] leading-[22px] text-ink">
                        I confirm my health responses are true and complete
                      </Text>
                      <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                        I consent to asynchronous telehealth evaluation by Sir Larry’s licensed
                        clinical team. I understand this assessment does not guarantee a
                        prescription.
                      </Text>
                    </View>
                  </Pressable>

                  <View className="flex-row items-center gap-2.5 rounded-2xl bg-stone/70 p-4">
                    <ShieldCheck size={18} color={Palette.brand700} />
                    <Text className="flex-1 font-sans text-[12px] leading-[18px] text-ink-secondary">
                      Encrypted transmission · Strictly confidential medical file.
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Inline privacy reassurance microcopy */}
              {currentStep.reassuranceNote ? (
                <View className="flex-row items-center gap-2 pt-1">
                  <Lock size={13} color={Palette.inkMuted} />
                  <Text className="flex-1 font-sans text-[12px] leading-[17px] text-ink-muted">
                    {currentStep.reassuranceNote}
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          </ScrollView>

          {/* Pinned Thumb-Zone Footer CTA */}
          {showBottomCta ? (
            <View className="border-t border-border/60 bg-surface px-6 pb-4 pt-3">
              <Pressable
                onPress={() => {
                  hapticTap();
                  goNext();
                }}
                disabled={!canProceed}
                accessibilityRole="button"
                className={cn(
                  'min-h-[54px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest px-6 active:bg-forest-soft',
                  !canProceed && 'opacity-40',
                )}
              >
                <Text className="font-sans-semibold text-[16px] text-white">
                  {isLastStep
                    ? needsAccountCreation
                      ? 'Create Account & Submit'
                      : 'Submit for Clinical Review'
                    : currentStep.type === 'interstitial' || currentStep.type === 'bmi_projection'
                      ? 'Continue'
                      : 'Continue'}
                </Text>
                <ArrowRight size={17} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      <AuthModalSheet
        visible={signInModalOpen}
        onClose={() => setSignInModalOpen(false)}
        initialEmail={
          currentStep.type === 'contact_capture' && isContactAnswer(currentAnswer)
            ? currentAnswer.email
            : (invite?.recipientEmail ?? '')
        }
        onSignedIn={handleSignedInMidFlow}
      />
    </SafeAreaView>
  );
}

// =========================================================================
// SUB-COMPONENTS FOR RICH STEP INPUTS
// =========================================================================

function BiometricsStepBody({
  value,
  onChange,
}: {
  value: BiometricsAnswer;
  onChange: (next: BiometricsAnswer) => void;
}) {
  const isMetric = value.unitSystem === 'metric';
  const bmi = computeBmi(value.heightCm, value.weightKg);

  const heightDisplay = isMetric
    ? String(Math.round(value.heightCm))
    : String(Math.round(value.heightCm / 2.54));
  const weightDisplay = isMetric
    ? String(Math.round(value.weightKg))
    : String(Math.round(value.weightKg * 2.20462));
  const targetDisplay = value.targetWeightKg
    ? isMetric
      ? String(Math.round(value.targetWeightKg))
      : String(Math.round(value.targetWeightKg * 2.20462))
    : '';

  return (
    <View className="gap-4">
      {/* Unit system toggle */}
      <View className="flex-row rounded-full border border-border bg-white p-1">
        {(['metric', 'imperial'] as const).map((unit) => {
          const active = value.unitSystem === unit;
          return (
            <Pressable
              key={unit}
              onPress={() => onChange({ ...value, unitSystem: unit })}
              className={cn(
                'flex-1 items-center rounded-full py-2.5',
                active ? 'bg-forest' : 'bg-transparent',
              )}
            >
              <Text
                className={cn(
                  'font-sans-semibold text-[13px]',
                  active ? 'text-white' : 'text-ink-secondary',
                )}
              >
                {unit === 'metric' ? 'Metric (cm / kg)' : 'Imperial (in / lbs)'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="gap-3.5 rounded-[22px] border border-border bg-white p-5">
        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[13px] text-ink-secondary">
            Height ({isMetric ? 'cm' : 'total inches, e.g. 68 for 5\'8"'})
          </Text>
          <TextInput
            value={heightDisplay}
            onChangeText={(txt) => {
              const num = Number(txt.replace(/[^0-9.]/g, ''));
              if (!Number.isNaN(num)) {
                onChange({
                  ...value,
                  heightCm: isMetric ? num : Math.round(num * 2.54),
                });
              }
            }}
            keyboardType="numeric"
            placeholder={isMetric ? '170' : '67'}
            placeholderTextColor={Palette.inkMuted}
            className="rounded-2xl border border-border bg-surface px-4 py-3.5 font-sans-semibold text-[17px] text-ink"
          />
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1 gap-1.5">
            <Text className="font-sans-semibold text-[13px] text-ink-secondary">
              Current Weight ({isMetric ? 'kg' : 'lbs'})
            </Text>
            <TextInput
              value={weightDisplay}
              onChangeText={(txt) => {
                const num = Number(txt.replace(/[^0-9.]/g, ''));
                if (!Number.isNaN(num)) {
                  onChange({
                    ...value,
                    weightKg: isMetric ? num : Math.round((num / 2.20462) * 10) / 10,
                  });
                }
              }}
              keyboardType="numeric"
              placeholder={isMetric ? '82' : '180'}
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3.5 font-sans-semibold text-[17px] text-ink"
            />
          </View>

          <View className="flex-1 gap-1.5">
            <Text className="font-sans-semibold text-[13px] text-ink-secondary">
              Goal Weight ({isMetric ? 'kg' : 'lbs'})
            </Text>
            <TextInput
              value={targetDisplay}
              onChangeText={(txt) => {
                if (!txt.trim()) {
                  onChange({ ...value, targetWeightKg: undefined });
                  return;
                }
                const num = Number(txt.replace(/[^0-9.]/g, ''));
                if (!Number.isNaN(num)) {
                  onChange({
                    ...value,
                    targetWeightKg: isMetric ? num : Math.round((num / 2.20462) * 10) / 10,
                  });
                }
              }}
              keyboardType="numeric"
              placeholder={isMetric ? '70' : '155'}
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3.5 font-sans-semibold text-[17px] text-ink"
            />
          </View>
        </View>

        {bmi > 0 ? (
          <View className="mt-1 flex-row items-center justify-between rounded-2xl bg-brand-50 px-4 py-3">
            <Text className="font-sans-medium text-[13px] text-brand-900">
              Live Baseline BMI
            </Text>
            <Text
              style={{ fontVariant: ['tabular-nums'] }}
              className="font-serif text-[22px] text-forest"
            >
              {bmi.toFixed(1)}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function ScaleStepBody({
  step,
  value,
  onSelect,
}: {
  step: QualificationStep;
  value?: number;
  onSelect: (val: number) => void;
}) {
  const min = step.scaleConfig?.min ?? 1;
  const max = step.scaleConfig?.max ?? 5;
  const numbers: number[] = [];
  for (let i = min; i <= max; i++) numbers.push(i);

  return (
    <View className="gap-4 rounded-[22px] border border-border bg-white p-5">
      <View className="flex-row gap-2">
        {numbers.map((num) => {
          const active = value === num;
          return (
            <Pressable
              key={num}
              onPress={() => onSelect(num)}
              className={cn(
                'min-h-[56px] flex-1 items-center justify-center rounded-2xl border-[1.5px]',
                active ? 'border-forest bg-forest' : 'border-border bg-surface active:bg-stone',
              )}
            >
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className={cn(
                  'font-sans-bold text-[18px]',
                  active ? 'text-white' : 'text-ink',
                )}
              >
                {num}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row justify-between px-1">
        <Text className="font-sans text-[12px] text-ink-muted">
          {step.scaleConfig?.lowLabel ?? 'Low'}
        </Text>
        <Text className="font-sans text-[12px] text-ink-muted">
          {step.scaleConfig?.highLabel ?? 'High'}
        </Text>
      </View>
    </View>
  );
}

function ContactStepBody({
  value,
  onChange,
  needsAccountCreation,
  signedInEmail,
  previewMode,
  password,
  onChangePassword,
  accountError,
  accountAlreadyExists,
  onOpenSignIn,
}: {
  value: ContactCaptureAnswer;
  onChange: (next: ContactCaptureAnswer) => void;
  needsAccountCreation: boolean;
  signedInEmail?: string;
  previewMode: boolean;
  password: string;
  onChangePassword: (pwd: string) => void;
  accountError: string | null;
  accountAlreadyExists: boolean;
  onOpenSignIn: () => void;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  return (
    <View className="gap-3.5 rounded-[22px] border border-border bg-white p-5">
      {needsAccountCreation ? (
        <Pressable
          onPress={onOpenSignIn}
          accessibilityRole="button"
          className="flex-row items-center justify-between rounded-2xl border border-brand-200 bg-brand-50/75 px-4 py-3 active:bg-brand-100/80"
        >
          <View className="flex-1 pr-2">
            <Text className="font-sans-semibold text-[13px] text-forest">
              Already have a NovaLife account?
            </Text>
            <Text className="font-sans text-[12px] text-ink-secondary">
              Sign in to link this assessment to your profile
            </Text>
          </View>
          <Text className="font-sans-bold text-[13px] text-brand-700">Sign in →</Text>
        </Pressable>
      ) : signedInEmail ? (
        <View className="flex-row items-center gap-2.5 rounded-2xl border border-brand-200 bg-brand-50/80 px-4 py-3">
          <CheckCircle2 size={16} color={Palette.brand700} />
          <Text className="flex-1 font-sans-medium text-[13px] text-brand-900">
            Signed in as <Text className="font-sans-bold">{signedInEmail}</Text>
          </Text>
        </View>
      ) : previewMode ? (
        <View className="rounded-2xl bg-stone/80 px-3.5 py-2.5">
          <Text className="font-sans text-[12px] text-ink-secondary">
            Preview mode — account creation & password are skipped.
          </Text>
        </View>
      ) : null}

      {accountError ? (
        <View className="gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
          <Text className="font-sans-medium text-[13px] leading-[18px] text-rose-800">
            {accountError}
          </Text>
          {accountAlreadyExists ? (
            <Pressable
              onPress={onOpenSignIn}
              className="self-start rounded-full bg-rose-100 px-3 py-1.5"
            >
              <Text className="font-sans-semibold text-[12.5px] text-rose-900">
                Sign in & keep my answers →
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View className="gap-1.5">
        <Text className="font-sans-semibold text-[13px] text-ink-secondary">Full Name *</Text>
        <TextInput
          value={value.fullName}
          onChangeText={(fullName) => onChange({ ...value, fullName })}
          placeholder="e.g. Sophia Morales"
          placeholderTextColor={Palette.inkMuted}
          className="rounded-2xl border border-border bg-surface px-4 py-3.5 font-sans text-[15px] text-ink"
        />
      </View>

      <View className="gap-1.5">
        <Text className="font-sans-semibold text-[13px] text-ink-secondary">Email Address *</Text>
        <TextInput
          value={value.email}
          onChangeText={(email) => onChange({ ...value, email })}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          editable={!signedInEmail}
          placeholder="sophia@company.com"
          placeholderTextColor={Palette.inkMuted}
          className={cn(
            'rounded-2xl border border-border bg-surface px-4 py-3.5 font-sans text-[15px] text-ink',
            signedInEmail && 'opacity-70',
          )}
        />
      </View>

      {needsAccountCreation ? (
        <View className="gap-1.5">
          <Text className="font-sans-semibold text-[13px] text-ink-secondary">
            Create Account Password *
          </Text>
          <View className="flex-row items-center gap-2 rounded-2xl border border-border bg-surface px-4">
            <Lock size={15} color={Palette.inkMuted} />
            <TextInput
              value={password}
              onChangeText={onChangePassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              textContentType="newPassword"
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
          {strength.level !== 'empty' ? (
            <View className="mt-0.5 gap-1 px-1">
              <View className="flex-row gap-1.5">
                {[1, 2, 3].map((bar) => {
                  const filled =
                    (strength.level === 'weak' && bar === 1) ||
                    (strength.level === 'fair' && bar <= 2) ||
                    strength.level === 'strong';
                  const barColor =
                    strength.level === 'weak'
                      ? 'bg-amber-500'
                      : strength.level === 'fair'
                        ? 'bg-brand-500'
                        : 'bg-forest';
                  return (
                    <View
                      key={bar}
                      className={cn('h-1 flex-1 rounded-full', filled ? barColor : 'bg-border')}
                    />
                  );
                })}
              </View>
              <Text className="font-sans text-[11.5px] text-ink-muted">{strength.label}</Text>
            </View>
          ) : (
            <Text className="px-1 font-sans text-[11.5px] text-ink-muted">
              Used to sign back in and view Sir Larry’s approved protocol.
            </Text>
          )}
        </View>
      ) : null}

      <View className="flex-row gap-3">
        <View className="flex-1 gap-1.5">
          <Text className="font-sans-semibold text-[13px] text-ink-secondary">Phone</Text>
          <TextInput
            value={value.phone}
            onChangeText={(phone) => onChange({ ...value, phone })}
            keyboardType="phone-pad"
            placeholder="+1 (415) 555-..."
            placeholderTextColor={Palette.inkMuted}
            className="rounded-2xl border border-border bg-surface px-3.5 py-3.5 font-sans text-[14px] text-ink"
          />
        </View>
        <View className="flex-1 gap-1.5">
          <Text className="font-sans-semibold text-[13px] text-ink-secondary">City / Area</Text>
          <TextInput
            value={value.location}
            onChangeText={(location) => onChange({ ...value, location })}
            placeholder="e.g. BGC / Makati"
            placeholderTextColor={Palette.inkMuted}
            className="rounded-2xl border border-border bg-surface px-3.5 py-3.5 font-sans text-[14px] text-ink"
          />
        </View>
      </View>

      <View className="gap-1.5">
        <Text className="font-sans-semibold text-[13px] text-ink-secondary">
          Role / Lifestyle (Optional)
        </Text>
        <TextInput
          value={value.occupation}
          onChangeText={(occupation) => onChange({ ...value, occupation })}
          placeholder="e.g. Founder, Executive, Athlete"
          placeholderTextColor={Palette.inkMuted}
          className="rounded-2xl border border-border bg-surface px-4 py-3.5 font-sans text-[15px] text-ink"
        />
      </View>

      <View className="mt-1 flex-row items-center justify-between rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3.5">
        <View className="flex-1 flex-row items-center gap-3 pr-3">
          <View className="h-11 w-11 overflow-hidden rounded-full border border-white bg-stone">
            <Image
              source={getNursePortrait('nurse-maya')}
              contentFit="cover"
              contentPosition="top"
              style={{ width: '100%', height: '100%' }}
            />
          </View>
          <View className="flex-1">
            <Text className="font-sans-semibold text-[14px] text-ink">
              Interested in Mobile Home Nurse Visits
            </Text>
            <Text className="font-sans text-[12px] text-ink-secondary">
              Have Maya or an RN visit you for your first dose
            </Text>
          </View>
        </View>
        <Switch
          value={value.preferHomeNurse}
          onValueChange={(preferHomeNurse) => onChange({ ...value, preferHomeNurse })}
          trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
          thumbColor="#FFFFFF"
        />
      </View>
    </View>
  );
}
