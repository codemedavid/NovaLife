import {
  Activity,
  HeartPulse,
  Layers,
  Link2,
  Stethoscope,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Palette } from '@/constants/palette';
import { useResponsive } from '@/hooks/useResponsive';

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.045,
  shadowRadius: 8,
  elevation: 1,
} as const;

export interface PillarReportMetric {
  key: string;
  label: string;
  pct: number | null;
  detail: string;
}

export interface PracticeReportData {
  adherence7dPct: number;
  todayDosesLogged: number;
  todayDosesTotal: number;
  activeCount: number;
  setupCount: number;
  pendingCount: number;
  totalClients: number;
  atRiskCount: number;
  thrivingCount: number;
  availableNurses: number;
  totalNurses: number;
  upcomingVisitsCount: number;
  avgEnergyScore: number | null;
  avgEnergyDelta: number | null;
  pillars: PillarReportMetric[];
  qualificationFlowsCount: number;
  qualificationInvitesCount: number;
}

interface ProviderReportsPanelProps {
  report: PracticeReportData;
  onOpenClients: () => void;
  onOpenDispatch: () => void;
  onOpenFlows: () => void;
  onAddClient: () => void;
  onNewProgram: () => void;
  onJumpToClientRadar: (filter?: 'attention' | 'on_track') => void;
}

export function ProviderReportsPanel({
  report,
  onOpenClients,
  onOpenDispatch,
  onOpenFlows,
  onAddClient,
  onNewProgram,
  onJumpToClientRadar,
}: ProviderReportsPanelProps) {
  const { metricColumns } = useResponsive();
  const adherenceTone =
    report.adherence7dPct >= 75 ? 'green' : report.adherence7dPct >= 50 ? 'amber' : 'rose';

  const totalRoster = Math.max(1, report.totalClients);
  const thrivingWidth = Math.round((report.thrivingCount / totalRoster) * 100);
  const atRiskWidth = Math.round((report.atRiskCount / totalRoster) * 100);
  const setupWidth = Math.round((report.setupCount / totalRoster) * 100);
  const pendingWidth = Math.max(0, 100 - thrivingWidth - atRiskWidth - setupWidth);

  return (
    <View className="gap-5">
      {/* EXECUTIVE HEALTH SNAPSHOT (2x2 on Phone, 4-Across on Wide iPad) */}
      <View className="gap-2.5">
        <SectionHeader title="Practice Snapshot" meta="7-day telemetry" className="mb-0" />

        <ResponsiveGrid forceColumns={metricColumns} gap={10}>
          <Pressable
            onPress={() => onJumpToClientRadar('attention')}
            style={CARD_SHADOW}
            className="flex-1 gap-2 rounded-[22px] border border-border/80 bg-white p-4 active:bg-stone/40"
          >
            <View className="flex-row items-center justify-between">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-brand-50">
                <Activity size={15} color={Palette.brand700} />
              </View>
              <Badge
                label={
                  adherenceTone === 'green'
                    ? 'Healthy'
                    : adherenceTone === 'amber'
                      ? 'Watch'
                      : 'Drift'
                }
                tone={adherenceTone}
              />
            </View>
            <View>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-bold text-[24px] leading-[28px] text-ink"
              >
                {report.adherence7dPct}%
              </Text>
              <Text className="mt-0.5 font-sans-medium text-[12px] text-ink-secondary">
                7-Day Adherence
              </Text>
              <Text className="mt-0.5 font-sans text-[11px] text-ink-muted">
                {report.todayDosesLogged}/{report.todayDosesTotal} doses logged today
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={onOpenClients}
            style={CARD_SHADOW}
            className="flex-1 gap-2 rounded-[22px] border border-border/80 bg-white p-4 active:bg-stone/40"
          >
            <View className="flex-row items-center justify-between">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-stone">
                <Users size={15} color={Palette.forest} />
              </View>
              {report.pendingCount > 0 ? (
                <Badge label={`${report.pendingCount} pending`} tone="amber" />
              ) : (
                <Badge label="Clear" tone="green" />
              )}
            </View>
            <View>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-bold text-[24px] leading-[28px] text-ink"
              >
                {report.totalClients}
              </Text>
              <Text className="mt-0.5 font-sans-medium text-[12px] text-ink-secondary">
                Total Roster
              </Text>
              <Text className="mt-0.5 font-sans text-[11px] text-ink-muted">
                {report.activeCount} active · {report.setupCount} in setup
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={onOpenDispatch}
            style={CARD_SHADOW}
            className="flex-1 gap-2 rounded-[22px] border border-border/80 bg-white p-4 active:bg-stone/40"
          >
            <View className="flex-row items-center justify-between">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-blue-bg">
                <Stethoscope size={15} color={Palette.blueText} />
              </View>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-semibold text-[11.5px] text-ink-muted"
              >
                {report.upcomingVisitsCount} visits
              </Text>
            </View>
            <View>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-bold text-[24px] leading-[28px] text-ink"
              >
                {report.availableNurses}/{report.totalNurses}
              </Text>
              <Text className="mt-0.5 font-sans-medium text-[12px] text-ink-secondary">
                Nurse Capacity
              </Text>
              <Text className="mt-0.5 font-sans text-[11px] text-ink-muted">
                Clinicians ready for dispatch
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => onJumpToClientRadar('on_track')}
            style={CARD_SHADOW}
            className="flex-1 gap-2 rounded-[22px] border border-border/80 bg-white p-4 active:bg-stone/40"
          >
            <View className="flex-row items-center justify-between">
              <View className="h-8 w-8 items-center justify-center rounded-full bg-brand-50">
                <HeartPulse size={15} color={Palette.brand700} />
              </View>
              {report.avgEnergyDelta !== null ? (
                <View className="flex-row items-center gap-0.5">
                  <TrendingUp size={12} color={Palette.brand700} />
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="font-sans-bold text-[11.5px] text-brand-700"
                  >
                    {report.avgEnergyDelta >= 0 ? '+' : ''}
                    {report.avgEnergyDelta}
                  </Text>
                </View>
              ) : null}
            </View>
            <View>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-bold text-[24px] leading-[28px] text-ink"
              >
                {report.avgEnergyScore !== null ? `${report.avgEnergyScore}/5` : '—'}
              </Text>
              <Text className="mt-0.5 font-sans-medium text-[12px] text-ink-secondary">
                Avg Energy Score
              </Text>
              <Text className="mt-0.5 font-sans text-[11px] text-ink-muted">
                Client check-in telemetry
              </Text>
            </View>
          </Pressable>
        </ResponsiveGrid>
      </View>

      {/* 7-DAY PILLAR EXECUTION BREAKDOWN */}
      <View>
        <SectionHeader title="Protocol Pillar Breakdown" meta="Practice average" />
        <InsetGroup>
          <View className="gap-3.5 p-4">
            {report.pillars.map((pillar) => {
              const pct = pillar.pct;
              const barColor =
                pct === null
                  ? '#E6E2D8'
                  : pct >= 75
                    ? Palette.brand500
                    : pct >= 50
                      ? Palette.champagne
                      : Palette.roseText;

              return (
                <View key={pillar.key} className="gap-1.5">
                  <View className="flex-row items-baseline justify-between gap-2">
                    <Text className="font-sans-semibold text-[13.5px] text-ink">
                      {pillar.label}
                    </Text>
                    <View className="flex-row items-baseline gap-2">
                      <Text className="font-sans text-[11.5px] text-ink-muted">
                        {pillar.detail}
                      </Text>
                      <Text
                        style={{ fontVariant: ['tabular-nums'] }}
                        className="w-10 text-right font-sans-bold text-[13px] text-ink"
                      >
                        {pct !== null ? `${pct}%` : '—'}
                      </Text>
                    </View>
                  </View>
                  <View className="h-2 w-full overflow-hidden rounded-full bg-stone">
                    <View
                      style={{
                        width: `${pct ?? 0}%`,
                        backgroundColor: barColor,
                      }}
                      className="h-full rounded-full"
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </InsetGroup>
      </View>

      {/* ROSTER HEALTH & PIPELINE */}
      <View>
        <SectionHeader
          title="Roster Health & Pipeline"
          actionLabel="Full Roster"
          onActionPress={onOpenClients}
        />
        <InsetGroup>
          <View className="gap-3.5 p-4">
            {/* Stacked horizontal cohort bar */}
            <View className="h-2.5 w-full flex-row overflow-hidden rounded-full bg-stone">
              {thrivingWidth > 0 ? (
                <View
                  style={{ width: `${thrivingWidth}%`, backgroundColor: Palette.brand500 }}
                  className="h-full"
                />
              ) : null}
              {atRiskWidth > 0 ? (
                <View
                  style={{ width: `${atRiskWidth}%`, backgroundColor: Palette.roseText }}
                  className="h-full"
                />
              ) : null}
              {setupWidth > 0 ? (
                <View
                  style={{ width: `${setupWidth}%`, backgroundColor: Palette.blueText }}
                  className="h-full"
                />
              ) : null}
              {pendingWidth > 0 ? (
                <View
                  style={{ width: `${pendingWidth}%`, backgroundColor: Palette.champagne }}
                  className="h-full"
                />
              ) : null}
            </View>

            <View className="flex-row flex-wrap gap-x-4 gap-y-2">
              <View className="flex-row items-center gap-1.5">
                <View
                  style={{ backgroundColor: Palette.brand500 }}
                  className="h-2.5 w-2.5 rounded-full"
                />
                <Text className="font-sans-medium text-[12px] text-ink-secondary">
                  Thriving ({report.thrivingCount})
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                <View
                  style={{ backgroundColor: Palette.roseText }}
                  className="h-2.5 w-2.5 rounded-full"
                />
                <Text className="font-sans-medium text-[12px] text-ink-secondary">
                  At Risk ({report.atRiskCount})
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                <View
                  style={{ backgroundColor: Palette.blueText }}
                  className="h-2.5 w-2.5 rounded-full"
                />
                <Text className="font-sans-medium text-[12px] text-ink-secondary">
                  In Setup ({report.setupCount})
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                <View
                  style={{ backgroundColor: Palette.champagne }}
                  className="h-2.5 w-2.5 rounded-full"
                />
                <Text className="font-sans-medium text-[12px] text-ink-secondary">
                  Pending ({report.pendingCount})
                </Text>
              </View>
            </View>
          </View>
        </InsetGroup>
      </View>

      {/* PRACTICE OPERATIONS & ACQUISITION TOOLS */}
      <View>
        <SectionHeader title="Practice Tools" />
        <InsetGroup dividerInset={46}>
          <ListRow
            title="Qualification Flows & Invite Links"
            subtitle={`${report.qualificationFlowsCount} active flows · ${report.qualificationInvitesCount} links`}
            leading={<Link2 size={18} color={Palette.brand700} />}
            showChevron
            onPress={onOpenFlows}
          />
          <ListRow
            title="Add Client or Send Direct Invite"
            subtitle="Onboard a private client or preview qualification"
            leading={<UserPlus size={18} color={Palette.inkMuted} />}
            showChevron
            onPress={onAddClient}
          />
          <ListRow
            title="Create New Care Program"
            subtitle="Author a protocol template or personalized track"
            leading={<Layers size={18} color={Palette.inkMuted} />}
            showChevron
            onPress={onNewProgram}
          />
        </InsetGroup>
      </View>
    </View>
  );
}
