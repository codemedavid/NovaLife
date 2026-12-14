import React from 'react';
import { View, type ViewProps } from 'react-native';

interface CardProps extends ViewProps {
  children: React.ReactNode;
  padded?: boolean;
  tone?: 'white' | 'mint' | 'dark';
}

export function Card({
  children,
  padded = true,
  tone = 'white',
  className = '',
  ...rest
}: CardProps) {
  const toneClass = {
    white: 'bg-white border border-border',
    mint: 'bg-brand-50 border border-brand-200',
    dark: 'bg-brand-900 border border-brand-800',
  }[tone];

  return (
    <View
      className={`rounded-2xl ${toneClass} ${padded ? 'p-4' : ''} ${className}`}
      {...rest}
    >
      {children}
    </View>
  );
}
