import { Image } from 'expo-image';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  Navigation,
  Phone,
  SlidersHorizontal,
  Syringe,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { TodayHeader } from '@/components/ui/TodayHeader';
import { ArrivalMapPreview } from '@/components/visits/ArrivalMapPreview';
import {
  EditorialMedia,
  getClientPortrait,
  getNursePortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { getClientClinicalBriefForNurse, toISODate } from '@/engine/programEngine';
import { useResponsive } from '@/hooks/useResponsive';
import {
  dialCareContact,
  openMapsForLocation,
  openSmsContact,
  triggerHaptic,
} from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { Appointment } from '@/types/domain';

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.07,
  shadowRadius: 16,
  elevation: 3,
} as const;

export default function NurseVisitsScreen() {
  const { state, activeNurse, updateAppointmentStatus, toggleNurseAvailability } = useApp();
  const { isTablet, tabBarBottomClearance } = useResponsive();
  const [completingAppt, setCompletingAppt] = useState<Appointment | null>(null);
  const [visitNote, setVisitNote] = useState(
    'SubQ left abdomen administered cleanly; vitals stable.',
  );
  const todayISO = useMemo(() => toISODate(), []);

  const myVisits = useMemo(
    () => state.appointments.filter((a) => a.nurseId === activeNurse.id),
    [state.appointments, activeNurse.id],
  );
  const activeVisits = useMemo(
    () => myVisits.filter((a) => a.status !== 'completed' && a.status !== 'cancelled'),
    [myVisits],
  );
  const completedVisits = useMemo(
    () => myVisits.filter((a) => a.status === 'completed'),
    [myVisits],
  );

  const clientById = useMemo(
    () => new Map(state.clients.map((c) => [c.id, c])),
    [state.clients],
  );

  const handleCompleteVisit = () => {
    if (!completingAppt) return;
    triggerHaptic('success');
    updateAppointmentStatus(
      completingAppt.id,
      'completed',
      visitNote.trim() || 'Injection completed with no adverse reaction.',
    );
    setCompletingAppt(null);
    setVisitNote('SubQ left abdomen administered cleanly; vitals stable.');
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
      >
        <TodayHeader
          eyebrow={`${activeVisits.length} active ${activeVisits.length === 1 ? 'dispatch' : 'dispatches'}`}
          title="My Visits"
        />

        <ResponsiveContainer style={{ gap: isTablet ? 28 : 24, paddingTop: 4 }}>
          {/* EDITORIAL NURSE SHIFT HERO CARD */}
          <View
            style={CARD_SHADOW}
            className="relative overflow-hidden rounded-[26px] bg-forest p-5"
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Image
                source={EditorialMedia.programs.executive}
                contentFit="cover"
                style={[StyleSheet.absoluteFill, { opacity: 0.22 }]}
              />
              <ScrimOverlay variant="hero" tint="#0D2219" />
            </View>

            <View className="flex-row items-center gap-3.5">
              <View className="relative">
                <View className="h-[54px] w-[54px] overflow-hidden rounded-full border-[1.5px] border-white/40 bg-forest-soft">
                  <Image
                    source={getNursePortrait(activeNurse.id, activeNurse.fullName)}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
                <View
                  className={`absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-2 border-forest ${
                    activeNurse.available ? 'bg-brand-400' : 'bg-white/50'
                  }`}
                />
              </View>

              <View className="flex-1 gap-0.5">
                <Text className="font-serif text-[21px] leading-[26px] text-white">
                  {activeNurse.fullName}
                </Text>
                <Text numberOfLines={1} className="font-sans text-[12.5px] text-white/75">
                  {activeNurse.serviceArea}
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  toggleNurseAvailability(activeNurse.id);
                }}
                accessibilityRole="switch"
                accessibilityState={{ checked: activeNurse.available }}
                className="rounded-full bg-white/15 px-3 py-1.5 active:bg-white/25"
              >
                <Text className="font-sans-semibold text-[11.5px] text-brand-100">
                  {activeNurse.available ? 'On Duty' : 'Off Duty'}
                </Text>
              </Pressable>
            </View>

            <View className="mt-4 flex-row items-center justify-between border-t border-white/12 pt-3">
              <Text className="font-sans-medium text-[12px] text-white/75">
                {activeNurse.licenseNumber ?? activeNurse.credentials}
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans-semibold text-[12px] text-brand-200"
              >
                {activeNurse.completedVisits} completed visits
              </Text>
            </View>
          </View>

          {/* ACTIVE DISPATCHES — SPLIT MAP + CLIENT PORTRAIT + REAL CONNECTIONS */}
          <View className="gap-3.5">
            <SectionHeader
              title="Active Dispatches"
              meta={`${activeVisits.length} assigned`}
            />

            {activeVisits.length === 0 ? (
              <View
                style={CARD_SHADOW}
                className="items-center gap-2.5 rounded-[24px] border border-border/80 bg-white px-6 py-9"
              >
                <CheckCircle2 size={24} color={Palette.brand600} />
                <Text className="font-serif text-[20px] text-ink">All visits completed</Text>
                <Text className="text-center font-sans text-[13.5px] leading-[20px] text-ink-secondary">
                  New client mobile nurse bookings will appear here automatically.
                </Text>
              </View>
            ) : (
              <ResponsiveGrid columns={2} gap={16}>
                {activeVisits.map((appt) => {
                const client = clientById.get(appt.clientId);
                const clientPhone = client?.phone ?? '+1 (415) 555-0194';
                const isEnRoute = appt.status === 'en_route';
                const startTime = appt.timeSlot.split('–')[0]?.trim() ?? appt.timeSlot;

                const brief = getClientClinicalBriefForNurse({
                  clientId: appt.clientId,
                  dateISO: todayISO,
                  programs: state.programs,
                  versions: state.programVersions,
                  enrollments: state.enrollments,
                  overrides: state.overrides,
                  logs: state.programLogs,
                });
                const matchingOverride = brief.clinicalProtocols.find(
                  (p) =>
                    p.isOverridden &&
                    (!appt.peptideName ||
                      p.compoundName.toLowerCase() === appt.peptideName.toLowerCase()),
                );

                return (
                  <View
                    key={appt.id}
                    style={CARD_SHADOW}
                    className="overflow-hidden rounded-[26px] border border-border/80 bg-white"
                  >
                    {/* Tappable Architectural Route Map -> Launches Native Directions */}
                    <ArrivalMapPreview
                      locationLabel={appt.locationOrLink}
                      statusLabel={
                        isEnRoute
                          ? 'En Route · Client Notified'
                          : `${appt.dateLabel} · ${startTime}`
                      }
                      isLive={isEnRoute}
                      onPress={() => void openMapsForLocation(appt.locationOrLink)}
                    />

                    <View className="gap-4 p-4">
                      {/* Client Human Identity Row */}
                      <View className="flex-row items-center gap-3.5">
                        <View className="h-[52px] w-[52px] overflow-hidden rounded-full border border-border bg-stone">
                          <Image
                            source={getClientPortrait(appt.clientId, appt.clientName)}
                            contentFit="cover"
                            contentPosition="top"
                            style={{ width: '100%', height: '100%' }}
                          />
                        </View>

                        <View className="flex-1 gap-0.5">
                          <Text className="font-serif text-[20px] leading-[24px] text-ink">
                            {appt.clientName}
                          </Text>
                          <Text className="font-sans-medium text-[13px] text-brand-700">
                            {appt.title}
                          </Text>
                          {appt.peptideName ? (
                            <View className="mt-0.5 flex-row items-center gap-1.5">
                              <Syringe size={12} color={Palette.inkMuted} />
                              <Text className="font-sans text-[12px] text-ink-secondary">
                                {appt.peptideName} {appt.dosage ? `· ${appt.dosage}` : ''}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>

                      {/* Real 1-Tap Field Connection Bar */}
                      <View className="flex-row gap-2">
                        <Pressable
                          onPress={() => void openMapsForLocation(appt.locationOrLink)}
                          accessibilityRole="button"
                          accessibilityLabel={`Navigate to ${appt.locationOrLink}`}
                          className="min-h-[40px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 active:bg-stone"
                        >
                          <Navigation size={13} color={Palette.forest} />
                          <Text className="font-sans-semibold text-[12.5px] text-ink">Navigate</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            void dialCareContact({ name: appt.clientName, phone: clientPhone })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Call ${appt.clientName}`}
                          className="min-h-[40px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 active:bg-stone"
                        >
                          <Phone size={13} color={Palette.forest} />
                          <Text className="font-sans-semibold text-[12.5px] text-ink">Call</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            void openSmsContact(
                              { name: appt.clientName, phone: clientPhone },
                              `Hi ${appt.clientName.split(' ')[0]}, this is ${activeNurse.fullName.split(',')[0]} from NovaLife regarding your ${startTime} visit.`,
                            )
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Text ${appt.clientName}`}
                          className="min-h-[40px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 active:bg-stone"
                        >
                          <MessageCircle size={13} color={Palette.forest} />
                          <Text className="font-sans-semibold text-[12.5px] text-ink">Text</Text>
                        </Pressable>
                      </View>

                      {appt.notes ? (
                        <View className="rounded-2xl bg-surface px-3.5 py-2.5">
                          <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.6px] text-ink-muted">
                            Arrival Note
                          </Text>
                          <Text className="mt-0.5 font-sans text-[13px] leading-[19px] text-ink">
                            {appt.notes}
                          </Text>
                        </View>
                      ) : null}

                      {/* Clinical Program Brief for Nurse */}
                      {brief.primaryEnrollment ? (
                        <View className="gap-2 rounded-2xl border border-border/80 bg-surface/60 p-3.5">
                          <View className="flex-row items-center justify-between gap-2">
                            <Text
                              numberOfLines={1}
                              className="flex-1 font-sans-semibold text-[12.5px] text-ink"
                            >
                              {brief.primaryEnrollment.programTitle} · Day{' '}
                              {brief.primaryEnrollment.programDay}
                            </Text>
                            {brief.clinicalAdherencePct !== null ? (
                              <Badge label={`${brief.clinicalAdherencePct}% 7d Meds`} tone="green" />
                            ) : null}
                          </View>

                          {matchingOverride ? (
                            <View className="flex-row items-start gap-2 rounded-xl bg-blue-bg px-3 py-2">
                              <SlidersHorizontal
                                size={13}
                                color={Palette.blueText}
                                style={{ marginTop: 1 }}
                              />
                              <Text className="flex-1 font-sans-medium text-[12px] text-blue-text">
                                Sir Larry Override ({matchingOverride.dosage}):{' '}
                                {matchingOverride.overrideReason}
                              </Text>
                            </View>
                          ) : null}

                          {brief.driftFlags.length > 0 ? (
                            <View className="flex-row items-start gap-2 rounded-xl bg-amber-bg px-3 py-2">
                              <AlertTriangle
                                size={13}
                                color={Palette.amberText}
                                style={{ marginTop: 1 }}
                              />
                              <Text className="flex-1 font-sans-medium text-[12px] text-amber-text">
                                Pre-Visit Flag: {brief.driftFlags[0].title}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}

                      {/* Live Dispatch Controls (Syncs to Client Today Arrival Stepper) */}
                      <View className="flex-row gap-2.5">
                        {appt.status === 'scheduled' ? (
                          <View className="flex-1">
                            <Button
                              label="Mark En Route"
                              variant="secondary"
                              fullWidth
                              size="sm"
                              icon={<Navigation size={14} color={Palette.brand800} />}
                              onPress={() => {
                                triggerHaptic('success');
                                updateAppointmentStatus(appt.id, 'en_route');
                              }}
                            />
                          </View>
                        ) : null}
                        <View className="flex-1">
                          <Button
                            label="Complete Visit"
                            fullWidth
                            size="sm"
                            icon={<CheckCircle2 size={14} color="#FFFFFF" />}
                            onPress={() => {
                              triggerHaptic('selection');
                              setCompletingAppt(appt);
                            }}
                          />
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
              </ResponsiveGrid>
            )}
          </View>

          {/* COMPLETED VISITS LOG WITH CLIENT PORTRAITS */}
          {completedVisits.length > 0 ? (
            <View>
              <SectionHeader
                title="Completed Visits"
                meta={`${completedVisits.length} logged`}
              />
              <InsetGroup dividerInset={72}>
                {completedVisits.map((appt) => (
                  <View key={appt.id} className="flex-row items-start gap-3.5 px-4 py-3.5">
                    <View className="h-10 w-10 overflow-hidden rounded-full border border-border bg-stone">
                      <Image
                        source={getClientPortrait(appt.clientId, appt.clientName)}
                        contentFit="cover"
                        contentPosition="top"
                        style={{ width: '100%', height: '100%' }}
                      />
                    </View>
                    <View className="flex-1 gap-1">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="font-sans-semibold text-[14.5px] text-ink">
                          {appt.clientName}
                        </Text>
                        <Text className="font-sans text-[12px] text-ink-muted">
                          {appt.dateLabel}
                        </Text>
                      </View>
                      <Text className="font-sans text-[12.5px] text-ink-secondary">
                        {appt.title}
                      </Text>
                      {appt.clinicalVisitNote ? (
                        <Text className="mt-0.5 font-sans text-[12.5px] leading-[18px] text-brand-700">
                          {appt.clinicalVisitNote}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </InsetGroup>
            </View>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>

      {/* NATIVE SWIPE-DISMISSIBLE COMPLETION SHEET */}
      <DetailSheet
        visible={Boolean(completingAppt)}
        onClose={() => setCompletingAppt(null)}
        title="Log Completed Visit"
        subtitle={
          completingAppt
            ? `Syncs to ${completingAppt.clientName}’s tracker & Sir Larry’s chart`
            : undefined
        }
        headerLeading={
          completingAppt ? (
            <Image
              source={getClientPortrait(completingAppt.clientId, completingAppt.clientName)}
              contentFit="cover"
              contentPosition="top"
              style={{ width: 46, height: 46, borderRadius: 23 }}
            />
          ) : undefined
        }
      >
        <View className="gap-4 pb-3 pt-1">
          <View className="gap-1 rounded-2xl bg-brand-50 p-4">
            <Text className="font-sans-bold text-[14px] text-brand-900">
              {completingAppt?.title}
            </Text>
            <Text className="font-sans text-[13px] text-ink-secondary">
              {completingAppt?.peptideName ?? 'Clinical Visit'}
              {completingAppt?.dosage ? ` · ${completingAppt.dosage}` : ''}
            </Text>
          </View>

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Clinical Visit Note (site, vitals, tolerance)
            </Text>
            <TextInput
              value={visitNote}
              onChangeText={setVisitNote}
              multiline
              numberOfLines={3}
              placeholderTextColor={Palette.inkMuted}
              textAlignVertical="top"
              className="min-h-[92px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14.5px] text-ink"
            />
          </View>

          <Button
            label="Confirm & Sync to Client Record"
            fullWidth
            icon={<CheckCircle2 size={15} color="#FFFFFF" />}
            onPress={handleCompleteVisit}
          />
        </View>
      </DetailSheet>
    </SafeAreaView>
  );
}
