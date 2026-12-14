import { useRouter } from 'expo-router';
import {
  Activity,
  AlertTriangle,
  ChevronRight,
  Droplets,
  Link2,
  Plus,
  SlidersHorizontal,
  Syringe,
  Users,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddClientSheet } from '@/components/provider/AddClientSheet';
import { ClientDetailSheet } from '@/components/provider/ClientDetailSheet';
import { ClientOverridesSheet } from '@/components/provider/ClientOverridesSheet';
import { IntakeReviewSheet } from '@/components/provider/IntakeReviewSheet';
import { ProgramEditorSheet } from '@/components/provider/ProgramEditorSheet';
import { ScheduleVisitSheet } from '@/components/provider/ScheduleVisitSheet';
import { SearchInput } from '@/components/provider/SearchInput';
import { VisitManageSheet } from '@/components/provider/VisitManageSheet';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TodayHeader } from '@/components/ui/TodayHeader';
import { Palette } from '@/constants/palette';
import { computeClientTriageSummary, toISODate } from '@/engine/programEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { useApp } from '@/store/AppContext';
import type { ClientProfile, QualificationStatus } from '@/types/domain';

type ClientFilter = 'all' | QualificationStatus;

const STATUS_BADGE: Record<QualificationStatus, { label: string; tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'green' },
  approved_onboarding: { label: 'Setup', tone: 'blue' },
  pending_review: { label: 'Pending', tone: 'amber' },
};

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.045,
  shadowRadius: 8,
  elevation: 1,
} as const;

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return fullName.slice(0, 2).toUpperCase();
}

export default function ProviderClientsScreen() {
  const router = useRouter();
  const { state } = useApp();
  const { isCompact, tabBarBottomClearance } = useResponsive();

  const [filter, setFilter] = useState<ClientFilter>('all');
  const [search, setSearch] = useState('');

  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [reviewClientId, setReviewClientId] = useState<string | null>(null);
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [scheduleVisitClientId, setScheduleVisitClientId] = useState<string | null>(null);
  const [customPlanClientId, setCustomPlanClientId] = useState<string | null>(null);
  const [overrideClientId, setOverrideClientId] = useState<string | null>(null);
  const todayISO = useMemo(() => toISODate(), []);

  const counts = useMemo(
    () => ({
      all: state.clients.length,
      pending: state.clients.filter((c) => c.status === 'pending_review').length,
      onboarding: state.clients.filter((c) => c.status === 'approved_onboarding').length,
      active: state.clients.filter((c) => c.status === 'active').length,
    }),
    [state.clients],
  );

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.clients.filter((client) => {
      if (filter !== 'all' && client.status !== filter) return false;
      if (!q) return true;
      const inBasic =
        client.fullName.toLowerCase().includes(q) ||
        client.occupation.toLowerCase().includes(q) ||
        client.location.toLowerCase().includes(q) ||
        client.email.toLowerCase().includes(q);
      const inPeptides = client.activePeptides.some((p) => p.name.toLowerCase().includes(q));
      const inGoals = client.intake.primaryGoals.some((g) => g.toLowerCase().includes(q));
      return inBasic || inPeptides || inGoals;
    });
  }, [state.clients, filter, search]);

  const customPlanClient = useMemo(
    () => state.clients.find((c) => c.id === customPlanClientId),
    [state.clients, customPlanClientId],
  );

  const handleOpenClient = (client: ClientProfile) => {
    if (client.status === 'pending_review') {
      setReviewClientId(client.id);
    } else {
      setSelectedClientId(client.id);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TodayHeader
          eyebrow={`${counts.active} active · ${counts.pending} pending`}
          title="Clients"
          containerVariant="wide"
          rightAction={
            <View className="flex-row items-center gap-1.5">
              <Pressable
                onPress={() => router.push('/qualification-studio')}
                accessibilityRole="button"
                accessibilityLabel="Manage qualification flows"
                className={
                  isCompact
                    ? 'h-10 w-10 items-center justify-center rounded-full border border-border bg-white active:bg-stone'
                    : 'h-11 flex-row items-center gap-1.5 rounded-full border border-border bg-white px-3.5 active:bg-stone'
                }
              >
                <Link2 size={15} color={Palette.forest} />
                {!isCompact ? (
                  <Text className="font-sans-semibold text-[13px] text-forest">Flows</Text>
                ) : null}
              </Pressable>
              <Pressable
                onPress={() => setAddClientOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Add new client or send qualification link"
                className={
                  isCompact
                    ? 'h-10 flex-row items-center gap-1 rounded-full bg-forest px-3 active:bg-forest-soft'
                    : 'h-11 flex-row items-center gap-1.5 rounded-full bg-forest px-4 active:bg-forest-soft'
                }
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                <Text className="font-sans-semibold text-[13.5px] text-white">Add</Text>
              </Pressable>
            </View>
          }
        />

        <ResponsiveContainer variant="wide" style={{ gap: 16, paddingTop: 4 }}>
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, compound, goal, or city…"
          />

          <SegmentedControl<ClientFilter>
            value={filter}
            onChange={setFilter}
            options={[
              { key: 'all', label: `All (${counts.all})` },
              { key: 'pending_review', label: `Pending (${counts.pending})` },
              { key: 'approved_onboarding', label: `Setup (${counts.onboarding})` },
              { key: 'active', label: `Active (${counts.active})` },
            ]}
          />

          {filteredClients.length === 0 ? (
            <View
              style={CARD_SHADOW}
              className="mt-2 items-center gap-3 rounded-[24px] border border-border/70 bg-white px-6 py-10"
            >
              <View className="h-12 w-12 items-center justify-center rounded-full bg-stone">
                <Users size={22} color={Palette.forest} />
              </View>
              <Text className="font-serif text-[22px] text-ink">No matching clients</Text>
              <Text className="text-center font-sans text-[14px] leading-[21px] text-ink-secondary">
                {search.trim()
                  ? 'Try clearing your search or switching status filters.'
                  : 'Add a client directly or share your invite link from Overview.'}
              </Text>
              <View className="pt-1">
                <Button
                  label={search.trim() ? 'Clear Search' : 'Add Client'}
                  size="sm"
                  onPress={() => (search.trim() ? setSearch('') : setAddClientOpen(true))}
                />
              </View>
            </View>
          ) : (
            <View className="pt-1">
              <ResponsiveGrid columns={2} gap={14}>
                {filteredClients.map((client) => {
                const statusMeta = STATUS_BADGE[client.status];
                const activePeps = client.activePeptides.filter((p) => p.status === 'active');
                const loggedToday = activePeps.filter((p) => p.takenToday).length;
                const lowVialCount = activePeps.filter((p) => p.vialRemainingPct <= 30).length;
                const onboardingDone = client.onboardingSteps.filter((s) => s.completed).length;
                const nextVisit = state.appointments.find(
                  (a) =>
                    a.clientId === client.id &&
                    a.status !== 'completed' &&
                    a.status !== 'cancelled',
                );
                const triage =
                  client.status !== 'pending_review'
                    ? computeClientTriageSummary({
                        clientId: client.id,
                        asOfDateISO: todayISO,
                        windowDays: 7,
                        programs: state.programs,
                        versions: state.programVersions,
                        enrollments: state.enrollments,
                        overrides: state.overrides,
                        logs: state.programLogs,
                      })
                    : null;
                const primarySnap = triage?.activeEnrollments[0];

                return (
                  <Pressable
                    key={client.id}
                    onPress={() => handleOpenClient(client)}
                    accessibilityRole="button"
                    accessibilityLabel={`Manage ${client.fullName}`}
                    style={CARD_SHADOW}
                    className="gap-3.5 rounded-[22px] border border-border/80 bg-white p-4 active:bg-stone/40"
                  >
                    {/* Header row */}
                    <View className="flex-row items-center gap-3">
                      <View className="h-11 w-11 items-center justify-center rounded-full bg-stone">
                        <Text className="font-serif text-[16px] text-forest">
                          {getInitials(client.fullName)}
                        </Text>
                      </View>

                      <View className="flex-1 pr-2">
                        <Text
                          numberOfLines={1}
                          className="font-sans-bold text-[16px] leading-[22px] text-ink"
                        >
                          {client.fullName}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className="font-sans text-[13px] text-ink-secondary"
                        >
                          {client.occupation} · {client.location}
                        </Text>
                      </View>

                      <Badge label={statusMeta.label} tone={statusMeta.tone} />
                    </View>

                    {/* Concise clinical snapshot */}
                    {client.status === 'pending_review' ? (
                      <View className="flex-row items-center justify-between rounded-2xl bg-amber-50/70 px-3.5 py-2.5">
                        <Text
                          numberOfLines={1}
                          className="flex-1 pr-2 font-sans-medium text-[13px] text-amber-900"
                        >
                          Goals: {client.intake.primaryGoals.join(' · ')}
                        </Text>
                        <Text className="font-sans-bold text-[13px] text-amber-900">Review →</Text>
                      </View>
                    ) : (
                      <View className="gap-2 rounded-2xl bg-surface px-3.5 py-2.5">
                        <View className="flex-row items-center justify-between gap-2">
                          <View className="flex-1 flex-row items-center gap-1.5">
                            <Syringe size={13} color={Palette.brand700} />
                            <Text
                              numberOfLines={1}
                              className="flex-1 font-sans-medium text-[13px] text-ink"
                            >
                              {activePeps.length > 0
                                ? activePeps.map((p) => p.name).join(' · ')
                                : 'No compounds assigned'}
                            </Text>
                          </View>

                          {client.status === 'active' && activePeps.length > 0 ? (
                            <Text
                              style={{ fontVariant: ['tabular-nums'] }}
                              className="font-sans-bold text-[12px] text-brand-700"
                            >
                              {loggedToday}/{activePeps.length} today
                            </Text>
                          ) : client.status === 'approved_onboarding' ? (
                            <Text
                              style={{ fontVariant: ['tabular-nums'] }}
                              className="font-sans-bold text-[12px] text-sky-800"
                            >
                              {onboardingDone}/{client.onboardingSteps.length} steps
                            </Text>
                          ) : null}
                        </View>

                        {triage && primarySnap ? (
                          <View className="gap-2 border-t border-border/60 pt-2">
                            <View className="flex-row items-center justify-between gap-2">
                              <Text
                                numberOfLines={1}
                                className="flex-1 font-sans-semibold text-[12px] text-ink"
                              >
                                {primarySnap.programTitle} · Day {primarySnap.programDay}/
                                {primarySnap.durationDays}
                              </Text>
                              {triage.outcomeTrend.latestValue !== null ? (
                                <View className="flex-row items-center gap-1">
                                  <Activity size={12} color={Palette.brand700} />
                                  <Text className="font-sans-bold text-[12px] text-brand-800">
                                    {triage.outcomeTrend.latestValue}/5
                                    {triage.outcomeTrend.delta !== null
                                      ? ` (${triage.outcomeTrend.delta >= 0 ? '+' : ''}${triage.outcomeTrend.delta})`
                                      : ''}
                                  </Text>
                                </View>
                              ) : null}
                            </View>

                            {/* 10-second 7-day pillar adherence split */}
                            <View className="flex-row gap-1.5">
                              {(
                                [
                                  { label: 'Meds', val: triage.pillarAdherence.clinical },
                                  { label: 'Meals', val: triage.pillarAdherence.nutrition },
                                  { label: 'Habits', val: triage.pillarAdherence.lifestyle },
                                  { label: 'Logs', val: triage.pillarAdherence.telemetry },
                                ] as const
                              ).map((p) => (
                                <View
                                  key={p.label}
                                  className="flex-1 items-center rounded-lg bg-white py-1"
                                >
                                  <Text className="font-sans-bold text-[11px] text-ink">
                                    {p.val !== null ? `${p.val}%` : '—'}
                                  </Text>
                                  <Text className="font-sans text-[9px] text-ink-muted">
                                    {p.label}
                                  </Text>
                                </View>
                              ))}
                            </View>

                            {triage.driftFlags.length > 0 ? (
                              <View className="flex-row items-center gap-1.5 rounded-xl bg-amber-bg px-2.5 py-1.5">
                                <AlertTriangle size={12} color={Palette.amberText} />
                                <Text
                                  numberOfLines={1}
                                  className="flex-1 font-sans-semibold text-[11px] text-amber-text"
                                >
                                  {triage.driftFlags[0].title}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}

                        {lowVialCount > 0 || nextVisit ? (
                          <View className="flex-row items-center justify-between gap-2 border-t border-border/60 pt-2">
                            {nextVisit ? (
                              <Text
                                numberOfLines={1}
                                className="flex-1 font-sans text-[12px] text-ink-secondary"
                              >
                                Next: {nextVisit.dateLabel} · {nextVisit.timeSlot.split('–')[0].trim()}
                              </Text>
                            ) : (
                              <View className="flex-1" />
                            )}

                            {lowVialCount > 0 ? (
                              <View className="flex-row items-center gap-1">
                                <Droplets size={12} color={Palette.amberText} />
                                <Text className="font-sans-semibold text-[12px] text-amber-800">
                                  {lowVialCount} low vial
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    )}

                    {/* Subtle manage footer + 1-tap Personalize Override button */}
                    {client.status !== 'pending_review' ? (
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="flex-1 font-sans text-[12px] text-ink-muted">
                          {client.assignedProgramIds.length}{' '}
                          {client.assignedProgramIds.length === 1 ? 'program' : 'programs'}
                          {triage && triage.overrideCount > 0
                            ? ` · ${triage.overrideCount} override`
                            : ''}
                        </Text>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            setOverrideClientId(client.id);
                          }}
                          className="flex-row items-center gap-1 rounded-full bg-brand-50 px-3 py-1 active:bg-brand-100"
                        >
                          <SlidersHorizontal size={11} color={Palette.brand700} />
                          <Text className="font-sans-semibold text-[11px] text-brand-800">
                            Personalize
                          </Text>
                        </Pressable>
                        <ChevronRight size={16} color={Palette.inkMuted} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
              </ResponsiveGrid>
            </View>
          )}
        </ResponsiveContainer>
      </ScrollView>

      {/* SHEETS */}
      <IntakeReviewSheet
        clientId={reviewClientId}
        onClose={() => setReviewClientId(null)}
      />

      <ClientDetailSheet
        clientId={selectedClientId}
        onClose={() => setSelectedClientId(null)}
        onOpenVisit={(apptId) => setSelectedVisitId(apptId)}
        onScheduleVisit={(cid) => setScheduleVisitClientId(cid)}
        onOpenCustomProgram={(cid) => setCustomPlanClientId(cid)}
      />

      <VisitManageSheet
        appointmentId={selectedVisitId}
        onClose={() => setSelectedVisitId(null)}
      />

      <ScheduleVisitSheet
        visible={Boolean(scheduleVisitClientId)}
        onClose={() => setScheduleVisitClientId(null)}
        initialClientId={scheduleVisitClientId ?? undefined}
      />

      <ProgramEditorSheet
        visible={Boolean(customPlanClientId)}
        onClose={() => setCustomPlanClientId(null)}
        assignedClientId={customPlanClient?.id}
        assignedClientName={customPlanClient?.fullName}
      />

      <ClientOverridesSheet
        clientId={overrideClientId}
        onClose={() => setOverrideClientId(null)}
      />

      <AddClientSheet
        visible={addClientOpen}
        onClose={() => setAddClientOpen(false)}
        onCreated={(cid) => setSelectedClientId(cid)}
      />
    </SafeAreaView>
  );
}
