import * as Haptics from 'expo-haptics';
import type { Tabs } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/palette';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  const bottomOffset = Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View style={styles.pill}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : typeof options.title === 'string'
                ? options.title
                : route.name;

          const color = isFocused ? Palette.forest : Palette.inkMuted;
          const badge = options.tabBarBadge;
          const hasBadge = badge !== undefined && badge !== null && String(badge).length > 0;

          const handlePress = () => {
            if (Platform.OS === 'ios' || Platform.OS === 'android') {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }

            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const handleLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
              onPress={handlePress}
              onLongPress={handleLongPress}
              className="active:opacity-75"
              style={[styles.tabItem, isFocused && styles.tabItemFocused]}
            >
              <View style={styles.iconContainer}>
                {options.tabBarIcon?.({
                  focused: isFocused,
                  color,
                  size: 21,
                })}
                {hasBadge ? (
                  <View
                    style={[
                      styles.badge,
                      { borderColor: isFocused ? Palette.surfaceMuted : Palette.card },
                    ]}
                  >
                    <Text style={styles.badgeText} allowFontScaling={false} numberOfLines={1}>
                      {String(badge)}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                allowFontScaling={false}
                style={[
                  styles.label,
                  isFocused ? styles.labelFocused : styles.labelDefault,
                  { color },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  pill: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 32,
    padding: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.border,
    shadowColor: Palette.obsidian,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    minWidth: 0,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabItemFocused: {
    backgroundColor: Palette.surfaceMuted,
  },
  iconContainer: {
    position: 'relative',
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: Palette.forest,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
    fontFamily: 'PlusJakartaSans_700Bold',
    includeFontPadding: false,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
    includeFontPadding: false,
  },
  labelFocused: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  labelDefault: {
    fontFamily: 'PlusJakartaSans_500Medium',
  },
});
