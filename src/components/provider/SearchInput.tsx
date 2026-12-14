import { Search, X } from 'lucide-react-native';
import React from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';

interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  className?: string;
}

export function SearchInput({ value, onChangeText, placeholder, className }: SearchInputProps) {
  return (
    <View
      className={cn(
        'min-h-[46px] flex-row items-center gap-2.5 rounded-2xl border border-border/80 bg-white px-3.5',
        className,
      )}
    >
      <Search size={17} color={Palette.inkMuted} strokeWidth={2} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Palette.inkMuted}
        autoCorrect={false}
        returnKeyType="search"
        className="flex-1 py-2.5 font-sans text-[15px] text-ink"
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}
          className="h-7 w-7 items-center justify-center rounded-full bg-stone"
        >
          <X size={14} color={Palette.inkSecondary} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}
