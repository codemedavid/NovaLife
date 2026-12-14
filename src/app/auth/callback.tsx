import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/palette';
import { getHomeRouteForRole } from '@/engine/authEngine';
import { useApp } from '@/store/AppContext';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { state, isAuthenticated, passwordRecoveryActive, handleAuthCallbackUrl } = useApp();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function processCallback() {
      const currentUrl =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.href
          : await Linking.getInitialURL();

      if (currentUrl) {
        const result = await handleAuthCallbackUrl(currentUrl);
        if (!mounted) return;
        if (result.handled) {
          if (!result.ok) {
            setStatus('error');
            setErrorMessage(result.error ?? 'This link has expired or is invalid.');
            return;
          }
          setStatus('success');
          if (result.isPasswordRecovery) {
            router.replace('/auth?mode=reset-password');
          } else {
            router.replace(getHomeRouteForRole(state.role));
          }
          return;
        }
      }

      if (!mounted) return;
      if (passwordRecoveryActive) {
        router.replace('/auth?mode=reset-password');
        return;
      }
      if (isAuthenticated) {
        setStatus('success');
        router.replace(getHomeRouteForRole(state.role));
        return;
      }

      // Give Supabase web detectSessionInUrl a brief beat before falling back to Sign In
      setTimeout(() => {
        if (mounted) {
          router.replace('/auth?mode=sign-in');
        }
      }, 900);
    }

    void processCallback();
    return () => {
      mounted = false;
    };
  }, [handleAuthCallbackUrl, isAuthenticated, passwordRecoveryActive, router, state.role]);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
      <View className="mx-auto w-full max-w-[520px] flex-1 items-center justify-center gap-4 px-8">
        {status === 'verifying' ? (
          <>
            <ActivityIndicator size="large" color={Palette.forest} />
            <Text className="font-serif text-[24px] text-ink">Verifying your account…</Text>
            <Text className="text-center font-sans text-[14px] text-ink-secondary">
              Confirming your NovaLife credentials securely.
            </Text>
          </>
        ) : status === 'success' ? (
          <>
            <CheckCircle2 size={36} color={Palette.brand700} />
            <Text className="font-serif text-[24px] text-ink">Email verified</Text>
            <Text className="text-center font-sans text-[14px] text-ink-secondary">
              Opening your NovaLife portal…
            </Text>
          </>
        ) : (
          <>
            <View className="h-14 w-14 items-center justify-center rounded-full bg-rose-50">
              <AlertCircle size={28} color={Palette.roseText} />
            </View>
            <Text className="font-serif text-[24px] text-ink">Verification link expired</Text>
            <Text className="text-center font-sans text-[14px] leading-[21px] text-ink-secondary">
              {errorMessage ?? 'Please request a fresh link or sign in with your password.'}
            </Text>
            <Pressable
              onPress={() => router.replace('/auth?mode=sign-in')}
              className="mt-2 h-[50px] items-center justify-center rounded-full bg-forest px-8 active:bg-forest-soft"
            >
              <Text className="font-sans-semibold text-[15px] text-white">Back to Sign in</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
