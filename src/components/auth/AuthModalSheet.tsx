import * as Haptics from 'expo-haptics';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { DetailSheet } from '@/components/ui/DetailSheet';
import { Palette } from '@/constants/palette';
import { useApp } from '@/store/AppContext';

interface AuthModalSheetProps {
  visible: boolean;
  onClose: () => void;
  initialEmail?: string;
  subtitle?: string;
  onSignedIn?: (info: { clientId?: string | null; email?: string; fullName?: string }) => void;
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

/**
 * Compact in-place Sign In sheet used inside QualificationRunner so returning members
 * can sign into their existing account without losing their in-progress assessment answers.
 */
export function AuthModalSheet({
  visible,
  onClose,
  initialEmail = '',
  subtitle = 'Sign in to attach this clinical assessment directly to your NovaLife account.',
  onSignedIn,
}: AuthModalSheetProps) {
  const { signInAccount, sendPasswordResetEmail } = useApp();

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const handleSignIn = async () => {
    setError(null);
    setResetSent(false);
    setSubmitting(true);
    try {
      const res = await signInAccount(email, password);
      if (!res.ok) {
        setError(res.error ?? 'Could not sign in.');
        return;
      }
      hapticSuccess();
      onSignedIn?.({
        clientId: res.clientId,
        email: res.user?.email ?? res.profile?.email ?? email.trim().toLowerCase(),
        fullName: res.profile?.fullName,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    const res = await sendPasswordResetEmail(email);
    if (!res.ok) {
      setError(res.error ?? 'Enter your email address first to reset your password.');
      return;
    }
    setResetSent(true);
  };

  return (
    <DetailSheet
      visible={visible}
      onClose={onClose}
      title="Sign in to NovaLife"
      subtitle={subtitle}
    >
      <View className="gap-4 pb-4 pt-1">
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
              placeholder="you@domain.com"
              placeholderTextColor={Palette.inkMuted}
              className="flex-1 py-3.5 font-sans text-[15px] text-ink"
            />
          </View>
        </View>

        <View className="gap-1.5">
          <View className="flex-row items-center justify-between px-1">
            <Text className="font-sans-semibold text-[13px] text-ink-secondary">Password</Text>
            <Pressable onPress={handleForgotPassword} hitSlop={8}>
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
              placeholder="Enter your password"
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

        {error ? (
          <View className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
            <Text className="font-sans-medium text-[13px] leading-[18px] text-rose-800">
              {error}
            </Text>
          </View>
        ) : null}

        {resetSent ? (
          <View className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
            <Text className="font-sans-medium text-[13px] leading-[18px] text-brand-800">
              Password reset link sent to {email.trim().toLowerCase()}. Check your inbox.
            </Text>
          </View>
        ) : null}

        <Pressable
          onPress={handleSignIn}
          disabled={submitting || !email.trim() || !password}
          accessibilityRole="button"
          accessibilityLabel="Sign in"
          className={`h-[52px] w-full flex-row items-center justify-center rounded-full bg-forest active:bg-forest-soft ${
            submitting || !email.trim() || !password ? 'opacity-45' : ''
          }`}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text className="font-sans-semibold text-[15.5px] text-white">Sign in</Text>
          )}
        </Pressable>
      </View>
    </DetailSheet>
  );
}
