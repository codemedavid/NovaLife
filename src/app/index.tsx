import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Palette } from '@/constants/palette';
import { useApp } from '@/store/AppContext';

export default function EntryIndex() {
  const { state, hydrated, isAuthenticated, passwordRecoveryActive } = useApp();

  if (!hydrated) {
    return (
      <View className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator size="small" color={Palette.forest} />
      </View>
    );
  }

  if (passwordRecoveryActive) {
    return <Redirect href="/auth?mode=reset-password" />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/welcome" />;
  }

  if (state.role === 'provider') {
    return <Redirect href="/(provider)" />;
  }
  if (state.role === 'nurse') {
    return <Redirect href="/(nurse)" />;
  }
  return <Redirect href="/(client)" />;
}
