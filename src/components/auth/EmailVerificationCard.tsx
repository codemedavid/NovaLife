import * as Haptics from 'expo-haptics';
import { CheckCircle2, Mail, RefreshCw, ShieldCheck } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Palette } from '@/constants/palette';
import { useApp } from '@/store/AppContext';

interface EmailVerificationCardProps {
  email: string;
  otpType?: 'signup' | 'recovery';
  headline?: string;
  subtitle?: string;
  onVerified: () => void;
  onSwitchToSignIn?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function EmailVerificationCard({
  email,
  otpType = 'signup',
  headline,
  subtitle,
  onVerified,
  onSwitchToSignIn,
  secondaryActionLabel,
  onSecondaryAction,
}: EmailVerificationCardProps) {
  const { verifyEmailCode, resendVerificationEmail, sendPasswordResetEmail } = useApp();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      const res = await verifyEmailCode(email, code, otpType);
      if (!res.ok) {
        setError(res.error ?? 'Could not verify code. Please try again.');
        return;
      }
      hapticSuccess();
      onVerified();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setInfoMessage(null);
    setResending(true);
    try {
      const res =
        otpType === 'recovery'
          ? await sendPasswordResetEmail(email)
          : await resendVerificationEmail(email);
      if (!res.ok) {
        setError(res.error ?? 'Could not resend email right now.');
        return;
      }
      setInfoMessage('A fresh verification email has been sent.');
      setCooldown(45);
    } finally {
      setResending(false);
    }
  };

  return (
    <View className="gap-4 rounded-[26px] border border-border bg-white p-5">
      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-brand-100">
          <Mail size={22} color={Palette.brand700} />
        </View>
        <View className="flex-1">
          <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-brand-700">
            Email Verification
          </Text>
          <Text className="mt-0.5 font-serif text-[22px] leading-[27px] text-ink">
            {headline ?? 'Check your inbox'}
          </Text>
        </View>
      </View>

      <Text className="font-sans text-[14px] leading-[21px] text-ink-secondary">
        {subtitle ??
          `We sent a confirmation link and code to ${email}. Tap the link in your email or enter your 6-digit verification code below.`}
      </Text>

      <View className="gap-1.5">
        <Text className="px-1 font-sans-semibold text-[12.5px] text-ink-secondary">
          6-Digit Verification Code
        </Text>
        <TextInput
          value={code}
          onChangeText={(txt) => {
            setCode(txt.replace(/[^0-9]/g, '').slice(0, 8));
            if (error) setError(null);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          placeholder="000000"
          placeholderTextColor={Palette.inkMuted}
          maxLength={8}
          style={{ letterSpacing: 6, fontVariant: ['tabular-nums'] }}
          className="rounded-2xl border border-border bg-surface px-4 py-3.5 text-center font-sans-bold text-[20px] text-ink"
        />
      </View>

      {error ? (
        <View className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5">
          <Text className="font-sans-medium text-[13px] leading-[18px] text-rose-800">
            {error}
          </Text>
        </View>
      ) : null}

      {infoMessage ? (
        <View className="flex-row items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-3.5 py-2.5">
          <CheckCircle2 size={15} color={Palette.brand700} />
          <Text className="flex-1 font-sans-medium text-[13px] text-brand-800">
            {infoMessage}
          </Text>
        </View>
      ) : null}

      <Pressable
        onPress={handleVerify}
        disabled={submitting || code.trim().length < 6}
        accessibilityRole="button"
        accessibilityLabel="Verify code"
        className={`h-[52px] w-full flex-row items-center justify-center gap-2 rounded-full bg-forest active:bg-forest-soft ${
          submitting || code.trim().length < 6 ? 'opacity-45' : ''
        }`}
      >
        {submitting ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            <ShieldCheck size={16} color="#FFFFFF" />
            <Text className="font-sans-semibold text-[15.5px] text-white">
              {otpType === 'recovery' ? 'Verify Code & Reset Password' : 'Verify & Continue'}
            </Text>
          </>
        )}
      </Pressable>

      <View className="flex-row items-center justify-between pt-1">
        <Pressable
          onPress={handleResend}
          disabled={resending || cooldown > 0}
          className="flex-row items-center gap-1.5 py-1.5 active:opacity-65"
        >
          <RefreshCw size={13} color={cooldown > 0 ? Palette.inkMuted : Palette.brand700} />
          <Text
            className={`font-sans-semibold text-[13px] ${
              cooldown > 0 ? 'text-ink-muted' : 'text-brand-700'
            }`}
          >
            {resending
              ? 'Sending…'
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : 'Resend email'}
          </Text>
        </Pressable>

        {onSwitchToSignIn ? (
          <Pressable onPress={onSwitchToSignIn} className="py-1.5 active:opacity-65">
            <Text className="font-sans-semibold text-[13px] text-ink-secondary">
              Already verified? Sign in
            </Text>
          </Pressable>
        ) : null}
      </View>

      {secondaryActionLabel && onSecondaryAction ? (
        <Pressable
          onPress={onSecondaryAction}
          className="mt-1 items-center rounded-full border border-border bg-surface py-3 active:bg-stone"
        >
          <Text className="font-sans-semibold text-[13.5px] text-ink">
            {secondaryActionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
