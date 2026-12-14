import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export type ScrimVariant = 'editorial' | 'portrait' | 'hero' | 'topBottom';

interface ScrimOverlayProps {
  variant?: ScrimVariant;
  tint?: string;
}

/**
 * Smooth multi-stop SVG gradient scrim over editorial photography.
 * Works identically on iOS, Android, and Web without extra native modules.
 */
export function ScrimOverlay({ variant = 'editorial', tint = '#0B1D15' }: ScrimOverlayProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `scrim_${variant}_${uid}`;

  const stops = (() => {
    switch (variant) {
      case 'portrait':
        return [
          { offset: '0%', opacity: 0.04 },
          { offset: '48%', opacity: 0.08 },
          { offset: '74%', opacity: 0.56 },
          { offset: '100%', opacity: 0.9 },
        ];
      case 'hero':
        return [
          { offset: '0%', opacity: 0.2 },
          { offset: '38%', opacity: 0.52 },
          { offset: '72%', opacity: 0.84 },
          { offset: '100%', opacity: 0.96 },
        ];
      case 'topBottom':
        return [
          { offset: '0%', opacity: 0.52 },
          { offset: '28%', opacity: 0.1 },
          { offset: '58%', opacity: 0.25 },
          { offset: '100%', opacity: 0.92 },
        ];
      case 'editorial':
      default:
        return [
          { offset: '0%', opacity: 0.14 },
          { offset: '36%', opacity: 0.1 },
          { offset: '64%', opacity: 0.62 },
          { offset: '100%', opacity: 0.94 },
        ];
    }
  })();

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            {stops.map((s) => (
              <Stop key={s.offset} offset={s.offset} stopColor={tint} stopOpacity={s.opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
}
