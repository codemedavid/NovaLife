import '../global.css';

import {
  PlayfairDisplay_500Medium,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Palette } from '@/constants/palette';
import { AppProvider, useApp } from '@/store/AppContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AuthNavigationListener() {
  const router = useRouter();
  const segments = useSegments();
  const { passwordRecoveryActive } = useApp();

  useEffect(() => {
    if (passwordRecoveryActive && segments[0] !== 'auth') {
      router.replace('/auth?mode=reset-password');
    }
  }, [passwordRecoveryActive, router, segments]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_500Medium,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <AuthNavigationListener />
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Palette.surface },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen
              name="welcome"
              options={{
                animation: 'fade',
                contentStyle: { backgroundColor: Palette.surface },
              }}
            />
            <Stack.Screen
              name="auth/index"
              options={{
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: Palette.surface },
              }}
            />
            <Stack.Screen
              name="auth/callback"
              options={{
                animation: 'fade',
                contentStyle: { backgroundColor: Palette.surface },
              }}
            />
            <Stack.Screen name="(client)" />
            <Stack.Screen name="(provider)" />
            <Stack.Screen name="(nurse)" />
            <Stack.Screen name="program/[id]" />
            <Stack.Screen name="provider-studio/[id]" />
            <Stack.Screen
              name="qualify/[token]"
              options={{
                presentation: 'fullScreenModal',
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen name="qualification-studio/index" />
            <Stack.Screen name="qualification-studio/[id]" />
            <Stack.Screen
              name="onboarding-intake"
              options={{
                presentation: 'fullScreenModal',
                animation: 'slide_from_bottom',
              }}
            />
          </Stack>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
