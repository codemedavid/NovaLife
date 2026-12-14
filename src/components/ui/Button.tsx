import React from 'react';
import { Pressable, Text, View } from 'react-native';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: React.ReactNode;
  disabled?: boolean;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  fullWidth = false,
  size = 'md',
}: ButtonProps) {
  const containerVariant = {
    primary: 'bg-forest active:bg-forest-soft',
    secondary: 'bg-stone active:bg-border',
    outline: 'bg-white border border-border active:bg-surface',
    ghost: 'bg-transparent active:bg-stone',
    danger: 'bg-rose-50 border border-rose-200 active:bg-rose-100',
  }[variant];

  const textVariant = {
    primary: 'text-white',
    secondary: 'text-ink',
    outline: 'text-ink',
    ghost: 'text-brand-700',
    danger: 'text-rose-700',
  }[variant];

  const sizeClass = size === 'sm' ? 'min-h-[40px] px-4 py-2 rounded-full' : 'min-h-[50px] px-5 py-3.5 rounded-2xl';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`flex-row items-center justify-center gap-2 ${sizeClass} ${containerVariant} ${
        fullWidth ? 'w-full' : 'self-start'
      } ${disabled ? 'opacity-45' : ''}`}
    >
      {icon ? <View>{icon}</View> : null}
      <Text className={`font-sans-semibold ${size === 'sm' ? 'text-[14px]' : 'text-[16px]'} ${textVariant}`}>
        {label}
      </Text>
    </Pressable>
  );
}
