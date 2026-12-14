import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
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
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmailVerificationCard } from '@/components/auth/EmailVerificationCard';
import { NovaLifeLogo } from '@/components/ui/NovaLifeLogo';
import { Palette } from '@/constants/palette';
import {
  evaluatePasswordStrength,
  getHomeRouteForRole,
  pickRecommendedFlowIdForGoals,
} from '@/engine/authEngine';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';

type AuthMode = 'sign-in' | 'sign-up' | 'verify' | 'forgot-password' | 'reset-password';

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

export default function AuthScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    email?: string;
    goals?: string;
    next?: string;
  }>();

  const {
    state,
    pendingVerificationEmail,
    signInAccount,
    signUpAccount,
    sendPasswordResetEmail,
    updateAccountPassword,
    clearPasswordRecovery,
  } = useApp();

  const initialMode: AuthMode = useMemo(() => {
    const raw = (params.mode ?? '').toLowerCase();
    if (
      raw === 'sign-up' ||
      raw === 'verify' ||
      raw === 'forgot-password' ||
      raw === 'reset-password'
    ) {
      return raw;
    }
    return 'sign-in';
  }, [params.mode]);

  const onboardingGoals = useMemo(
    () =>
      params.goals
        ? params.goals
            .split('|')
            .map((g) => g.trim())
            .filter(Boolean)
        : [],
    [params.goals],
  );

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(params.email ?? pendingVerificationEmail ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorHint, setErrorHint] = useState<'sign-in' | 'verify' | null>(null);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const navigateAfterSignUp = () => {
    if (params.next === 'intake') {
      const publishedFlowIds = state.qualificationFlows
        .filter((f) => f.status === 'published')
        .map((f) => f.id);
      const recommendedFlowId = pickRecommendedFlowIdForGoals(onboardingGoals, publishedFlowIds);
      router.replace({
        pathname: '/onboarding-intake',
        params: recommendedFlowId ? { flowId: recommendedFlowId } : undefined,
      });
      return;
    }
    router.replace('/(client)');
  };

  const handleSignIn = async () => {
    setError(null);
    setErrorHint(null);
    setSubmitting(true);
    try {
      const res = await signInAccount(email, password);
      if (!res.ok) {
        setError(res.error ?? 'Could not sign in.');
        if (res.requiresEmailVerification) {
          setErrorHint('verify');
        }
        return;
      }
      hapticSuccess();
      const targetRole = res.profile?.role ?? 'client';
      router.replace(getHomeRouteForRole(targetRole));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async () => {
    setError(null);
    setErrorHint(null);
    setSubmitting(true);
    try {
      const res = await signUpAccount({
        fullName,
        email,
        password,
        phone: phone.trim() || undefined,
        location: location.trim() || undefined,
        onboardingGoals,
      });
      if (!res.ok) {
        setError(res.error ?? 'Could not create your account.');
        if (res.alreadyExists) {
          setErrorHint('sign-in');
        }
        return;
      }

      hapticSuccess();
      if (res.requiresEmailVerification) {
        setMode('verify');
        return;
      }

      navigateAfterSignUp();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReset = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await sendPasswordResetEmail(email);
      if (!res.ok) {
        setError(res.error ?? 'Could not send reset email.');
        return;
      }
      hapticSuccess();
      setResetEmailSent(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePassword = async () => {
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await updateAccountPassword(password);
      if (!res.ok) {
        setError(res.error ?? 'Could not update password.');
        return;
      }
      hapticSuccess();
      setPasswordUpdated(true);
      clearPasswordRecovery();
      setTimeout(() => {
        router.replace(getHomeRouteForRole(state.role));
      }, 900);
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    hapticLight();
    setError(null);
    setErrorHint(null);
    setResetEmailSent(false);
    setMode(nextMode);
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="mx-auto w-full max-w-[540px] flex-1">
          {/* Quiet Editorial Top Bar */}
          <View className="flex-row items-center justify-between px-6 pb-2 pt-3">
            <Pressable
              onPress={() => {
                hapticLight();
                if (mode === 'forgot-password' || mode === 'verify') {
                  switchMode('sign-in');
                } else if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/welcome');
                }
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Back"
              className="h-10 w-10 items-center justify-center rounded-full bg-stone active:bg-border"
            >
              <ArrowLeft size={17} color={Palette.ink} />
            </Pressable>

            <View className="flex-row items-center gap-2">
              <NovaLifeLogo size={26} />
              <Text className="font-sans-semibold text-[14.5px] tracking-[-0.2px] text-ink">
                NovaLife
              </Text>
            </View>

            {mode === 'sign-in' ? (
              <Pressable
                onPress={() => switchMode('sign-up')}
                hitSlop={10}
                className="py-1.5 pl-2 active:opacity-60"
              >
                <Text className="font-sans-semibold text-[14px] text-brand-700">Sign up</Text>
              </Pressable>
            ) : mode === 'sign-up' ? (
              <Pressable
                onPress={() => switchMode('sign-in')}
                hitSlop={10}
                className="py-1.5 pl-2 active:opacity-60"
              >
                <Text className="font-sans-semibold text-[14px] text-brand-700">Sign in</Text>
              </Pressable>
            ) : (
              <View className="w-10" />
            )}
          </View>

          <ScrollView
            className="flex-1 px-6"
            contentContainerStyle={{ flexGrow: 1, paddingTop: 14, paddingBottom: 36 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* ==================== SIGN IN MODE ==================== */}
            {mode === 'sign-in' ? (
              <Animated.View entering={FadeInDown.duration(260)} className="gap-6">
                <View className="gap-2">
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[1px] text-brand-700">
                    Member Access
                  </Text>
                  <Text className="font-serif text-[34px] leading-[40px] tracking-[-0.4px] text-ink">
                    Welcome back.
                  </Text>
                  <Text className="font-sans text-[15px] leading-[22px] text-ink-secondary">
                    Sign in to access your daily protocol, peptides, and concierge care team.
                  </Text>
                </View>

                <View className="gap-4 rounded-[26px] border border-border/90 bg-white p-5">
                  <View className="gap-1.5">
                    <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                      Email Address
                    </Text>
                    <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                      <Mail size={16} color={Palette.inkMuted} />
                      <TextInput
                        value={email}
                        onChangeText={(txt) => {
                          setEmail(txt);
                          if (error) setError(null);
                        }}
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        textContentType="emailAddress"
                        autoComplete="email"
                        placeholder="you@domain.com"
                        placeholderTextColor={Palette.inkMuted}
                        className="flex-1 py-3.5 font-sans text-[15px] text-ink"
                      />
                    </View>
                  </View>

                  <View className="gap-1.5">
                    <View className="flex-row items-center justify-between px-1">
                      <Text className="font-sans-semibold text-[13px] text-ink-secondary">
                        Password
                      </Text>
                      <Pressable
                        onPress={() => switchMode('forgot-password')}
                        hitSlop={8}
                        className="active:opacity-65"
                      >
                        <Text className="font-sans-semibold text-[12.5px] text-brand-700">
                          Forgot password?
                        </Text>
                      </Pressable>
                    </View>
                    <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                      <Lock size={16} color={Palette.inkMuted} />
                      <TextInput
                        value={password}
                        onChangeText={(txt) => {
                          setPassword(txt);
                          if (error) setError(null);
                        }}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        textContentType="password"
                        autoComplete="password"
                        placeholder="Enter your password"
                        placeholderTextColor={Palette.inkMuted}
                        onSubmitEditing={handleSignIn}
                        returnKeyType="go"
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
                  </View>

                  {error ? (
                    <View className="gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                      <Text className="font-sans-medium text-[13px] leading-[19px] text-rose-800">
                        {error}
                      </Text>
                      {errorHint === 'verify' ? (
                        <Pressable
                          onPress={() => switchMode('verify')}
                          className="self-start rounded-full bg-rose-100 px-3 py-1.5"
                        >
                          <Text className="font-sans-semibold text-[12.5px] text-rose-900">
                            Enter verification code →
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  <Pressable
                    onPress={handleSignIn}
                    disabled={submitting || !email.trim() || !password}
                    accessibilityRole="button"
                    accessibilityLabel="Sign in"
                    className={cn(
                      'mt-1 h-[54px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest active:bg-forest-soft',
                      (submitting || !email.trim() || !password) && 'opacity-45',
                    )}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text className="font-sans-semibold text-[16px] text-white">Sign in</Text>
                        <ArrowRight size={17} color="#FFFFFF" />
                      </>
                    )}
                  </Pressable>
                </View>

                <View className="flex-row items-center justify-center gap-1.5">
                  <Text className="font-sans text-[14px] text-ink-secondary">
                    New to NovaLife?
                  </Text>
                  <Pressable onPress={() => switchMode('sign-up')} hitSlop={8}>
                    <Text className="font-sans-semibold text-[14px] text-brand-700">
                      Create an account
                    </Text>
                  </Pressable>
                </View>
              </Animated.View>
            ) : null}

            {/* ==================== SIGN UP MODE ==================== */}
            {mode === 'sign-up' ? (
              <Animated.View entering={FadeInDown.duration(260)} className="gap-5">
                <View className="gap-2">
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[1px] text-brand-700">
                    Private Membership
                  </Text>
                  <Text className="font-serif text-[32px] leading-[38px] tracking-[-0.4px] text-ink">
                    Create your account.
                  </Text>
                  <Text className="font-sans text-[15px] leading-[22px] text-ink-secondary">
                    Save your clinical profile securely and connect directly with Sir Larry’s care
                    team.
                  </Text>
                </View>

                {onboardingGoals.length > 0 ? (
                  <View className="flex-row flex-wrap gap-1.5">
                    {onboardingGoals.map((goal) => (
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
                ) : null}

                <View className="gap-3.5 rounded-[26px] border border-border/90 bg-white p-5">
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
                          if (error) setError(null);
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
                          if (error) setError(null);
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
                          if (error) setError(null);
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
                          {[1, 2, 3].map((step) => {
                            const filled =
                              (passwordStrength.level === 'weak' && step === 1) ||
                              (passwordStrength.level === 'fair' && step <= 2) ||
                              passwordStrength.level === 'strong';
                            const color =
                              passwordStrength.level === 'weak'
                                ? 'bg-amber-500'
                                : passwordStrength.level === 'fair'
                                  ? 'bg-brand-500'
                                  : 'bg-forest';
                            return (
                              <View
                                key={step}
                                className={cn(
                                  'h-1 flex-1 rounded-full',
                                  filled ? color : 'bg-border',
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

                  <Pressable
                    onPress={() => setShowOptionalDetails((prev) => !prev)}
                    className="flex-row items-center justify-between py-1"
                  >
                    <Text className="font-sans-medium text-[12.5px] text-brand-700">
                      {showOptionalDetails
                        ? 'Hide optional contact details'
                        : '+ Add phone & city (optional)'}
                    </Text>
                    {showOptionalDetails ? (
                      <ChevronUp size={15} color={Palette.brand700} />
                    ) : (
                      <ChevronDown size={15} color={Palette.brand700} />
                    )}
                  </Pressable>

                  {showOptionalDetails ? (
                    <View className="flex-row gap-2.5">
                      <TextInput
                        value={phone}
                        onChangeText={setPhone}
                        keyboardType="phone-pad"
                        placeholder="Phone"
                        placeholderTextColor={Palette.inkMuted}
                        className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                      />
                      <TextInput
                        value={location}
                        onChangeText={setLocation}
                        placeholder="City / Area"
                        placeholderTextColor={Palette.inkMuted}
                        className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                      />
                    </View>
                  ) : null}

                  {error ? (
                    <View className="gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                      <Text className="font-sans-medium text-[13px] leading-[19px] text-rose-800">
                        {error}
                      </Text>
                      {errorHint === 'sign-in' ? (
                        <Pressable
                          onPress={() => switchMode('sign-in')}
                          className="self-start rounded-full bg-rose-100 px-3 py-1.5"
                        >
                          <Text className="font-sans-semibold text-[12.5px] text-rose-900">
                            Sign in with {email.trim()} →
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  <Pressable
                    onPress={handleSignUp}
                    disabled={submitting || !fullName.trim() || !email.trim() || password.length < 6}
                    accessibilityRole="button"
                    accessibilityLabel="Create account"
                    className={cn(
                      'mt-1 h-[54px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest active:bg-forest-soft',
                      (submitting || !fullName.trim() || !email.trim() || password.length < 6) &&
                        'opacity-45',
                    )}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text className="font-sans-semibold text-[16px] text-white">
                          {params.next === 'intake'
                            ? 'Create Account & Continue'
                            : 'Create Account'}
                        </Text>
                        <ArrowRight size={17} color="#FFFFFF" />
                      </>
                    )}
                  </Pressable>

                  <View className="flex-row items-center justify-center gap-1.5 pt-1">
                    <ShieldCheck size={13} color={Palette.brand700} />
                    <Text className="font-sans text-[12px] text-ink-muted">
                      Encrypted & confidential · Private concierge portal
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center justify-center gap-1.5">
                  <Text className="font-sans text-[14px] text-ink-secondary">
                    Already have an account?
                  </Text>
                  <Pressable onPress={() => switchMode('sign-in')} hitSlop={8}>
                    <Text className="font-sans-semibold text-[14px] text-brand-700">Sign in</Text>
                  </Pressable>
                </View>
              </Animated.View>
            ) : null}

            {/* ==================== VERIFY EMAIL MODE ==================== */}
            {mode === 'verify' ? (
              <Animated.View entering={FadeInDown.duration(260)} className="gap-5 pt-2">
                <EmailVerificationCard
                  email={email || pendingVerificationEmail || ''}
                  onVerified={navigateAfterSignUp}
                  onSwitchToSignIn={() => switchMode('sign-in')}
                  secondaryActionLabel={
                    params.next === 'intake' ? 'Continue to Clinical Assessment Now' : undefined
                  }
                  onSecondaryAction={
                    params.next === 'intake' ? navigateAfterSignUp : undefined
                  }
                />
              </Animated.View>
            ) : null}

            {/* ==================== FORGOT PASSWORD MODE ==================== */}
            {mode === 'forgot-password' ? (
              <Animated.View entering={FadeInDown.duration(260)} className="gap-5">
                <View className="gap-2">
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[1px] text-brand-700">
                    Account Recovery
                  </Text>
                  <Text className="font-serif text-[32px] leading-[38px] tracking-[-0.4px] text-ink">
                    Reset your password.
                  </Text>
                  <Text className="font-sans text-[15px] leading-[22px] text-ink-secondary">
                    Enter your email address and we’ll send a secure link and recovery code.
                  </Text>
                </View>

                {resetEmailSent ? (
                  <EmailVerificationCard
                    email={email}
                    otpType="recovery"
                    headline="Check your email"
                    subtitle={`We sent password recovery instructions to ${email.trim().toLowerCase()}. Tap the email link or enter the 6-digit recovery code below.`}
                    onVerified={() => {
                      setPassword('');
                      setConfirmPassword('');
                      setMode('reset-password');
                    }}
                    onSwitchToSignIn={() => switchMode('sign-in')}
                  />
                ) : (
                  <View className="gap-4 rounded-[26px] border border-border bg-white p-5">
                    <View className="gap-1.5">
                      <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                        Email Address
                      </Text>
                      <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                        <Mail size={16} color={Palette.inkMuted} />
                        <TextInput
                          value={email}
                          onChangeText={(txt) => {
                            setEmail(txt);
                            if (error) setError(null);
                          }}
                          autoCapitalize="none"
                          autoCorrect={false}
                          keyboardType="email-address"
                          placeholder="you@domain.com"
                          placeholderTextColor={Palette.inkMuted}
                          className="flex-1 py-3.5 font-sans text-[15px] text-ink"
                        />
                      </View>
                    </View>

                    {error ? (
                      <View className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                        <Text className="font-sans-medium text-[13px] text-rose-800">{error}</Text>
                      </View>
                    ) : null}

                    <Pressable
                      onPress={handleSendReset}
                      disabled={submitting || !email.trim()}
                      className={cn(
                        'h-[54px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest active:bg-forest-soft',
                        (submitting || !email.trim()) && 'opacity-45',
                      )}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <KeyRound size={16} color="#FFFFFF" />
                          <Text className="font-sans-semibold text-[15.5px] text-white">
                            Send Reset Email
                          </Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                )}
              </Animated.View>
            ) : null}

            {/* ==================== RESET PASSWORD MODE ==================== */}
            {mode === 'reset-password' ? (
              <Animated.View entering={FadeInDown.duration(260)} className="gap-5">
                <View className="gap-2">
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[1px] text-brand-700">
                    Security Update
                  </Text>
                  <Text className="font-serif text-[32px] leading-[38px] tracking-[-0.4px] text-ink">
                    Choose a new password.
                  </Text>
                  <Text className="font-sans text-[15px] leading-[22px] text-ink-secondary">
                    Use at least 6 characters to protect your private health records.
                  </Text>
                </View>

                {passwordUpdated ? (
                  <View className="items-center gap-3 rounded-[26px] border border-brand-200 bg-brand-50 p-6">
                    <CheckCircle2 size={32} color={Palette.brand700} />
                    <Text className="font-serif text-[24px] text-ink">Password updated</Text>
                    <Text className="text-center font-sans text-[14px] text-ink-secondary">
                      Taking you back into your NovaLife portal…
                    </Text>
                  </View>
                ) : (
                  <View className="gap-4 rounded-[26px] border border-border bg-white p-5">
                    <View className="gap-1.5">
                      <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                        New Password
                      </Text>
                      <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                        <Lock size={16} color={Palette.inkMuted} />
                        <TextInput
                          value={password}
                          onChangeText={(txt) => {
                            setPassword(txt);
                            if (error) setError(null);
                          }}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          placeholder="At least 6 characters"
                          placeholderTextColor={Palette.inkMuted}
                          className="flex-1 py-3.5 font-sans text-[15px] text-ink"
                        />
                        <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
                          {showPassword ? (
                            <EyeOff size={17} color={Palette.inkMuted} />
                          ) : (
                            <Eye size={17} color={Palette.inkMuted} />
                          )}
                        </Pressable>
                      </View>
                    </View>

                    <View className="gap-1.5">
                      <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                        Confirm Password
                      </Text>
                      <View className="flex-row items-center gap-2.5 rounded-2xl border border-border bg-surface px-4">
                        <Lock size={16} color={Palette.inkMuted} />
                        <TextInput
                          value={confirmPassword}
                          onChangeText={(txt) => {
                            setConfirmPassword(txt);
                            if (error) setError(null);
                          }}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          placeholder="Re-enter password"
                          placeholderTextColor={Palette.inkMuted}
                          className="flex-1 py-3.5 font-sans text-[15px] text-ink"
                        />
                      </View>
                    </View>

                    {error ? (
                      <View className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                        <Text className="font-sans-medium text-[13px] text-rose-800">{error}</Text>
                      </View>
                    ) : null}

                    <Pressable
                      onPress={handleUpdatePassword}
                      disabled={submitting || password.length < 6 || !confirmPassword}
                      className={cn(
                        'h-[54px] w-full flex-row items-center justify-center rounded-full bg-forest active:bg-forest-soft',
                        (submitting || password.length < 6 || !confirmPassword) && 'opacity-45',
                      )}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text className="font-sans-semibold text-[15.5px] text-white">
                          Update Password
                        </Text>
                      )}
                    </Pressable>
                  </View>
                )}
              </Animated.View>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
