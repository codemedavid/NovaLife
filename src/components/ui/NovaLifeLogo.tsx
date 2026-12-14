import { Image } from 'expo-image';
import React from 'react';
import { View } from 'react-native';

const NOVALIFE_LOGO = require('@/assets/images/novalife-logo.png');

interface NovaLifeLogoProps {
  size?: number;
}

export function NovaLifeLogo({ size = 32 }: NovaLifeLogoProps) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.26) }}
      className="items-center justify-center border border-border/70 bg-white p-1"
    >
      <Image
        source={NOVALIFE_LOGO}
        style={{ width: '100%', height: '100%' }}
        contentFit="contain"
        accessibilityLabel="NovaLife logo"
      />
    </View>
  );
}
