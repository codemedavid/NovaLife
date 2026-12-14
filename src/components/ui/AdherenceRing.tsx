import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface AdherenceRingProps {
  /** 0 to 1 */
  progress: number;
  label: string;
  sublabel?: string;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  fillColor?: string;
  labelColor?: string;
  sublabelColor?: string;
}

/**
 * Precision SVG circular progress gauge (Oura / Apple Fitness visual anchor).
 */
export function AdherenceRing({
  progress,
  label,
  sublabel,
  size = 78,
  strokeWidth = 6,
  trackColor = 'rgba(255, 255, 255, 0.18)',
  fillColor = '#A8DFC1',
  labelColor = '#FFFFFF',
  sublabelColor = 'rgba(255, 255, 255, 0.85)',
}: AdherenceRingProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamped);

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={fillColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>

      <View className="absolute items-center justify-center">
        <Text
          style={{ color: labelColor, fontVariant: ['tabular-nums'] }}
          className="font-sans-bold text-[20px] leading-[23px] tracking-[-0.3px]"
        >
          {label}
        </Text>
        {sublabel ? (
          <Text
            style={{ color: sublabelColor }}
            className="mt-0.5 font-sans-semibold text-[11px] uppercase tracking-[0.6px]"
          >
            {sublabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
