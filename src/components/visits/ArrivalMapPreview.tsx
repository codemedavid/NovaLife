import { Navigation } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Palette } from '@/constants/palette';
import { useResponsive } from '@/hooks/useResponsive';

interface ArrivalMapPreviewProps {
  locationLabel: string;
  statusLabel: string;
  isLive?: boolean;
  onPress?: () => void;
}

function splitLocationParts(location: string): { primary: string; secondary?: string } {
  const parts = location
    .split(/\s*[,•·]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return { primary: parts[parts.length - 1], secondary: parts[0] };
  }
  return { primary: location };
}

/**
 * Architectural warm-ivory & sage neighborhood route banner inspired by Airbnb & Uber Concierge.
 * Tapping opens native Apple/Google Maps directions for the visit address.
 */
export function ArrivalMapPreview({
  locationLabel,
  statusLabel,
  isLive = false,
  onPress,
}: ArrivalMapPreviewProps) {
  const { isTablet } = useResponsive();
  const { primary, secondary } = splitLocationParts(locationLabel);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open map directions for ${locationLabel}`}
      style={{ height: isTablet ? 168 : 138 }}
      className="relative overflow-hidden bg-[#EFECE3] active:opacity-95"
    >
      {/* Tasteful minimalist architectural street map + curved route arc */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice">
          {/* Base linen map tone */}
          <Rect x="0" y="0" width="360" height="140" fill="#EFECE3" />

          {/* Soft sage park / plaza blocks */}
          <Rect x="18" y="14" width="66" height="44" rx="8" fill="#E0EAE2" />
          <Rect x="242" y="76" width="96" height="52" rx="10" fill="#E0EAE2" />
          <Rect x="116" y="88" width="54" height="36" rx="6" fill="#E6E1D5" />

          {/* Clean architectural street grid */}
          <Path
            d="M0 32 L360 22 M0 74 L360 66 M0 114 L360 108 M52 0 L44 140 M122 0 L132 140 M204 0 L194 140 M284 0 L294 140"
            stroke="#FAF8F4"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Subtle diagonal avenue */}
          <Path
            d="M-10 128 L248 -10"
            stroke="#FAF8F4"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Fine secondary alleys */}
          <Path
            d="M84 0 L78 140 M164 0 L168 140 M244 0 L240 140 M0 52 L360 46"
            stroke="#F6F4EF"
            strokeWidth="2.5"
          />

          {/* Soft shadow under route arc */}
          <Path
            d="M 86 86 Q 174 20 264 56"
            fill="none"
            stroke="rgba(16, 40, 30, 0.14)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Primary deep-forest dispatch route arc */}
          <Path
            d="M 86 84 Q 174 18 264 54"
            fill="none"
            stroke={Palette.forest}
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Nurse origin pin */}
          <Circle cx="86" cy="84" r="14" fill="rgba(36, 130, 90, 0.16)" />
          <Circle cx="86" cy="84" r="7.5" fill={Palette.forest} stroke="#FFFFFF" strokeWidth="2.2" />

          {/* Destination home pin */}
          <Circle cx="264" cy="54" r="11" fill="rgba(212, 175, 106, 0.25)" />
          <Circle cx="264" cy="54" r="5.5" fill={Palette.forest} stroke="#FFFFFF" strokeWidth="2" />
        </Svg>
      </View>

      {/* Top-right destination address pills */}
      <View className="flex-1 justify-between p-3.5">
        <View className="flex-row items-start justify-end">
          <View className="items-end gap-1.5">
            <View
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.94)',
                shadowColor: '#0F1A14',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08,
                shadowRadius: 6,
                elevation: 2,
              }}
              className="flex-row items-center gap-1.5 rounded-full px-3 py-1"
            >
              <Navigation size={11} color={Palette.forest} />
              <Text numberOfLines={1} className="max-w-[175px] font-sans-semibold text-[11.5px] text-ink">
                {primary}
              </Text>
            </View>
            {secondary ? (
              <View
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.86)' }}
                className="rounded-full px-2.5 py-0.5"
              >
                <Text numberOfLines={1} className="max-w-[165px] font-sans-medium text-[11px] text-ink-secondary">
                  {secondary}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Bottom-left live arrival status chip */}
        <View className="flex-row items-center justify-between">
          <View
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.96)',
              shadowColor: '#0F1A14',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 6,
              elevation: 2,
            }}
            className="flex-row items-center gap-2 rounded-full px-3 py-1.5"
          >
            <View
              className={
                isLive
                  ? 'h-2 w-2 rounded-full bg-brand-500'
                  : 'h-2 w-2 rounded-full bg-forest'
              }
            />
            <Text className="font-sans-semibold text-[12px] text-ink">{statusLabel}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
