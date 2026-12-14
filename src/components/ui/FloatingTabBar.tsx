import * as Haptics from 'expo-haptics';
import type { Tabs } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/palette';
import { useResponsive } from '@/hooks/useResponsive';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  const { isTablet, isCompact } = useResponsive();
  const bottomOffset = Math.max(insets.bottom, isTablet ? 16 : 12);
  const sideInset = Math.max(insets.left, insets.right, isCompact ? 10 : 16);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
          left: sideInset,
          right: sideInset,
        },
      ]}
    >
      <View
        style={[
          styles.pill,
          {
            maxWidth: isTablet ? 560 : 440,
            borderRadius: isTablet ? 34 : 32,
            padding: isTablet ? 6 : 5,
          },
        ]}
      >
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
              style={[
                styles.tabItem,
                {
                  height: isTablet ? 58 : 54,
                  borderRadius: isTablet ? 29 : 27,
                  paddingHorizontal: isTablet ? 10 : isCompact ? 2 : 4,
                },
                isFocused && styles.tabItemFocused,
              ]}
            >
              <View style={styles.iconContainer}>
                {options.tabBarIcon?.({
                  focused: isFocused,
                  color,
                  size: isTablet ? 22 : isCompact ? 19 : 21,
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
                minimumFontScale={0.78}
                allowFontScaling={false}
                style={[
                  styles.label,
                  {
                    fontSize: isTablet ? 12 : isCompact ? 10 : 11,
                    lineHeight: isTablet ? 15 : 14,
                  },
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
    alignItems: 'center',
  },
  pill: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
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
    alignItems: 'center',
    justifyContent: 'center',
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
