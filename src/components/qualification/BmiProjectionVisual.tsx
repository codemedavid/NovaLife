import { ShieldCheck, Sparkles, TrendingDown } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { Palette } from '@/constants/palette';
import { computeProjectedWeightTimeline } from '@/engine/qualificationEngine';
import type { ComputedBiometrics } from '@/types/qualification';

interface BmiProjectionVisualProps {
  biometrics: ComputedBiometrics;
}

function formatWeight(kg: number, unitSystem: 'metric' | 'imperial'): string {
  if (unitSystem === 'imperial') {
    return `${Math.round(kg * 2.20462)} lbs`;
  }
  return `${Math.round(kg * 10) / 10} kg`;
}

export function BmiProjectionVisual({ biometrics }: BmiProjectionVisualProps) {
  const { bmi, bmiCategory, weightKg, targetWeightKg, unitSystem } = biometrics;

  // Map BMI 15..42 onto 0..100% along the spectrum bar
  const clampedPct = Math.max(4, Math.min(96, ((bmi - 15) / (42 - 15)) * 100));

  const timeline = computeProjectedWeightTimeline(weightKg, targetWeightKg, 12);
  const startW = timeline[0].weightKg;
  const endW = timeline[timeline.length - 1].weightKg;
  const projectedDropKg = Math.max(0, Math.round((startW - endW) * 10) / 10);

  // Build smooth SVG curve coordinates (viewBox 320 x 140)
  const chartW = 320;
  const chartH = 132;
  const padL = 24;
  const padR = 24;
  const padT = 22;
  const padB = 26;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const minVal = Math.min(...timeline.map((p) => p.weightKg)) - 1.5;
  const maxVal = Math.max(...timeline.map((p) => p.weightKg)) + 1.5;
  const span = Math.max(1, maxVal - minVal);

  const coords = timeline.map((pt, idx) => {
    const x = padL + (idx / (timeline.length - 1)) * innerW;
    const y = padT + (1 - (pt.weightKg - minVal) / span) * innerH;
    return { ...pt, x, y };
  });

  // Smooth cubic spline path
  const linePath = coords.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = coords[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${chartH - padB} L ${coords[0].x} ${chartH - padB} Z`;

  return (
    <View className="gap-4">
      {/* HIMS / HERS STYLE BMI SPECTRUM CARD */}
      <View className="gap-4 rounded-[24px] border border-border bg-white p-5">
        <View className="flex-row items-end justify-between">
          <View>
            <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-ink-muted">
              Calculated Baseline BMI
            </Text>
            <View className="mt-1 flex-row items-baseline gap-2">
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-serif text-[38px] leading-[44px] text-forest"
              >
                {bmi.toFixed(1)}
              </Text>
              <View className="rounded-full bg-brand-50 px-3 py-1">
                <Text className="font-sans-semibold text-[12px] text-brand-800">{bmiCategory}</Text>
              </View>
            </View>
          </View>
          <View className="items-end">
            <Text className="font-sans text-[12px] text-ink-muted">Current</Text>
            <Text className="font-sans-bold text-[15px] text-ink">
              {formatWeight(weightKg, unitSystem)}
            </Text>
          </View>
        </View>

        {/* Spectrum bar with dynamic pointer */}
        <View className="pt-3">
          <View className="relative h-3.5 w-full flex-row overflow-hidden rounded-full">
            <View className="h-full flex-[1.2] bg-sky-200" />
            <View className="h-full flex-[2.2] bg-brand-400" />
            <View className="h-full flex-[2] bg-amber-300" />
            <View className="h-full flex-[3.2] bg-rose-300" />
          </View>

          {/* Indicator pin */}
          <View
            style={{ left: `${clampedPct}%`, marginLeft: -9 }}
            className="absolute top-1.5 h-6 w-[18px] items-center justify-center"
          >
            <View className="h-5 w-5 rounded-full border-[3px] border-white bg-forest shadow-sm" />
          </View>

          <View className="mt-2 flex-row justify-between">
            <Text className="font-sans text-[10px] text-ink-muted">&lt;18.5</Text>
            <Text className="font-sans text-[10px] text-ink-muted">18.5–24.9</Text>
            <Text className="font-sans text-[10px] text-ink-muted">25–29.9</Text>
            <Text className="font-sans text-[10px] text-ink-muted">30+</Text>
          </View>
        </View>

        <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
          BMI is simply one starting baseline — Sir Larry pairs it with your metabolic history,
          lean-mass goals, and safety profile to recommend the right protocol.
        </Text>
      </View>

      {/* &YOU STYLE 12-WEEK GUIDED PROJECTION CURVE */}
      {projectedDropKg > 0.5 ? (
        <View className="gap-3 rounded-[24px] bg-forest p-5">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-1.5">
              <Sparkles size={14} color={Palette.champagne} />
              <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-brand-200">
                12-Week Guided Outlook
              </Text>
            </View>
            <View className="flex-row items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
              <TrendingDown size={12} color={Palette.champagneSoft} />
              <Text className="font-sans-bold text-[12px] text-white">
                −{formatWeight(projectedDropKg, unitSystem)} est.
              </Text>
            </View>
          </View>

          <Text className="font-serif text-[22px] leading-[28px] text-white">
            Projected trajectory to {formatWeight(endW, unitSystem)}
          </Text>

          <View className="mt-1 items-center">
            <Svg width="100%" height={138} viewBox={`0 0 ${chartW} ${chartH}`}>
              <Defs>
                <LinearGradient id="projGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={Palette.champagne} stopOpacity="0.34" />
                  <Stop offset="1" stopColor={Palette.champagne} stopOpacity="0.02" />
                </LinearGradient>
              </Defs>

              {/* Subtle horizontal reference guides */}
              <Line
                x1={padL}
                y1={padT}
                x2={chartW - padR}
                y2={padT}
                stroke="rgba(255,255,255,0.10)"
                strokeDasharray="4 4"
              />
              <Line
                x1={padL}
                y1={chartH - padB}
                x2={chartW - padR}
                y2={chartH - padB}
                stroke="rgba(255,255,255,0.14)"
              />

              <Path d={areaPath} fill="url(#projGrad)" />
              <Path
                d={linePath}
                fill="none"
                stroke={Palette.champagne}
                strokeWidth={3}
                strokeLinecap="round"
              />

              {coords.map((pt, idx) => (
                <Circle
                  key={pt.label}
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === 0 || idx === coords.length - 1 ? 5.5 : 3.5}
                  fill={idx === coords.length - 1 ? Palette.champagne : '#FFFFFF'}
                  stroke={Palette.forest}
                  strokeWidth={2}
                />
              ))}
            </Svg>

            {/* X-axis milestone labels */}
            <View className="mt-1 w-full flex-row justify-between px-2">
              {timeline.map((pt, idx) => (
                <View key={pt.label} className="items-center">
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className={`font-sans-bold text-[12px] ${
                      idx === timeline.length - 1 ? 'text-amber-200' : 'text-white/90'
                    }`}
                  >
                    {formatWeight(pt.weightKg, unitSystem)}
                  </Text>
                  <Text className="font-sans text-[10px] text-brand-200/80">{pt.label}</Text>
                </View>
              ))}
            </View>
          </View>

          <View className="mt-1 flex-row items-start gap-2 rounded-2xl bg-white/[0.08] p-3">
            <ShieldCheck size={14} color={Palette.brand200} style={{ marginTop: 2 }} />
            <Text className="flex-1 font-sans text-[11px] leading-[16px] text-white/80">
              Illustrative estimate based on doctor-guided metabolic protocols. Individual results
              vary and require licensed clinician approval.
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
