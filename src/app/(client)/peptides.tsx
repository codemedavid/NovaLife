import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  Check,
  ChevronRight,
  Clock,
  MessageCircle,
  Snowflake,
  Stethoscope,
  Syringe,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { ConciergeMessageSheet } from '@/components/ui/ConciergeMessageSheet';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { TodayHeader } from '@/components/ui/TodayHeader';
import {
  EditorialMedia,
  getNursePortrait,
  getPeptideThumbnail,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { useResponsive } from '@/hooks/useResponsive';
import { triggerHaptic } from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { Appointment, PeptideItem } from '@/types/domain';

const INJECTION_SITES = ['Left Abdomen', 'Right Abdomen', 'Left Thigh', 'Right Thigh'] as const;

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.07,
  shadowRadius: 16,
  elevation: 3,
} as const;

function cleanBullets(value: string): string {
  return value.replace(/\s*•\s*/g, ' · ');
}

function estimateDosesLeft(vialRemainingPct: number): number {
  return Math.max(1, Math.round((vialRemainingPct / 100) * 20));
}

export default function ClientPeptidesScreen() {
  const router = useRouter();
  const { state, activeClient, togglePeptideDoseToday } = useApp();
  const { isTablet, tabBarBottomClearance } = useResponsive();

  const [selectedPeptideId, setSelectedPeptideId] = useState<string | null>(null);
  const [storageGuideOpen, setStorageGuideOpen] = useState(false);
  const [siteByPeptideId, setSiteByPeptideId] = useState<Record<string, string>>({});
  const [messageRecipient, setMessageRecipient] = useState<{
    id: string;
    name?: string;
    subtitle?: string;
  } | null>(null);

  const clientFirstName = activeClient.fullName.split(/\s+/)[0] ?? 'there';
  const peptides = activeClient.activePeptides;
  const takenCount = peptides.filter((p) => p.takenToday).length;

  const lowestVialPeptide = useMemo(() => {
    if (peptides.length === 0) return null;
    return peptides.reduce((lowest, cur) =>
      cur.vialRemainingPct < lowest.vialRemainingPct ? cur : lowest,
    );
  }, [peptides]);

  const upcomingVisits = useMemo(
    () =>
      state.appointments.filter(
        (a) =>
          a.clientId === activeClient.id &&
          a.status !== 'completed' &&
          a.status !== 'cancelled',
      ),
    [state.appointments, activeClient.id],
  );

  const findLinkedVisit = (pep: PeptideItem): Appointment | undefined => {
    const target = pep.name.toLowerCase();
    return upcomingVisits.find((appt) => {
      const apptComp = (appt.peptideName ?? appt.title).toLowerCase();
      return apptComp.includes(target) || target.includes(apptComp);
    });
  };

  const selectedPeptide: PeptideItem | undefined = useMemo(
    () => peptides.find((p) => p.id === selectedPeptideId),
    [peptides, selectedPeptideId],
  );

  const selectedLinkedVisit = selectedPeptide ? findLinkedVisit(selectedPeptide) : undefined;

  const handleToggle = (id: string) => {
    triggerHaptic('success');
    togglePeptideDoseToday(activeClient.id, id);
  };

  const progressPct = peptides.length > 0 ? Math.round((takenCount / peptides.length) * 100) : 0;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
      >
        <TodayHeader
          eyebrow={
            peptides.length > 0
              ? `${takenCount} of ${peptides.length} logged today`
              : 'Apothecary Inventory'
          }
          title="My Peptides"
        />

        <ResponsiveContainer style={{ gap: isTablet ? 28 : 24, paddingTop: 4 }}>
          {peptides.length === 0 ? (
            <View
              style={CARD_SHADOW}
              className="overflow-hidden rounded-[26px] border border-border/80 bg-white"
            >
              <View style={{ height: 168 }} className="relative bg-forest">
                <Image
                  source={EditorialMedia.programs.foundation}
                  contentFit="cover"
                  style={StyleSheet.absoluteFill}
                />
                <ScrimOverlay variant="editorial" tint="#0A1D15" />
                <View className="flex-1 justify-end p-5">
                  <Text className="font-serif text-[24px] leading-[29px] text-white">
                    No active compounds yet
                  </Text>
                </View>
              </View>
              <View className="gap-3.5 p-5">
                <Text className="font-sans text-[14.5px] leading-[21px] text-ink-secondary">
                  Once approved by Sir Larry or enrolled in a guided protocol, your vials, dosing
                  cadence, and cold-chain inventory appear here.
                </Text>
                <Button
                  label="Explore Programs"
                  fullWidth
                  onPress={() => router.push('/(client)/programs')}
                />
              </View>
            </View>
          ) : (
            <>
              {/* EDITORIAL APOTHECARY HERO CARD (REPLACES BLAND KPI BOXES) */}
              <View
                style={CARD_SHADOW}
                className="relative overflow-hidden rounded-[26px] bg-forest"
              >
                <Image
                  source={EditorialMedia.programs.foundation}
                  contentFit="cover"
                  transition={250}
                  style={StyleSheet.absoluteFill}
                />
                <ScrimOverlay variant="hero" tint="#0A1D15" />

                <View className="gap-4 p-5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View
                      style={{ backgroundColor: 'rgba(246, 244, 239, 0.9)' }}
                      className="flex-row items-center gap-1.5 rounded-full px-3 py-1"
                    >
                      <Snowflake size={11} color={Palette.forest} />
                      <Text className="font-sans-bold text-[10.5px] uppercase tracking-[0.8px] text-forest">
                        Cold-Chain · 2–8 °C
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1">
                      <Image
                        source={getSirLarryPortrait()}
                        contentFit="cover"
                        contentPosition="top"
                        style={{ width: 18, height: 18, borderRadius: 9 }}
                      />
                      <Text className="font-sans-medium text-[11px] text-white/90">
                        Sir Larry, NP
                      </Text>
                    </View>
                  </View>

                  <View className="gap-1">
                    <Text className="font-serif text-[26px] leading-[31px] text-white">
                      {takenCount === peptides.length
                        ? 'All doses logged today'
                        : `${takenCount} of ${peptides.length} logged today`}
                    </Text>
                    {lowestVialPeptide ? (
                      <Text className="font-sans text-[13.5px] leading-[19px] text-white/80">
                        Lowest supply: {lowestVialPeptide.name} at{' '}
                        {lowestVialPeptide.vialRemainingPct}% (~
                        {estimateDosesLeft(lowestVialPeptide.vialRemainingPct)} doses left)
                      </Text>
                    ) : null}
                  </View>

                  {/* Thin progress gauge */}
                  <View className="h-[4px] w-full overflow-hidden rounded-full bg-white/20">
                    <View
                      className="h-full rounded-full bg-brand-300"
                      style={{ width: `${Math.max(6, progressPct)}%` }}
                    />
                  </View>

                  {/* Real Care Actions Strip */}
                  <View className="flex-row items-center gap-2.5 pt-0.5">
                    <Pressable
                      onPress={() => {
                        triggerHaptic('light');
                        setMessageRecipient({
                          id: 'sir-larry',
                          name: 'Sir Larry, NP',
                          subtitle: 'Refill & Dosing Guidance',
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Request a vial refill or ask Sir Larry"
                      className="min-h-[40px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-white px-4 active:bg-surface"
                    >
                      <MessageCircle size={14} color={Palette.forest} />
                      <Text className="font-sans-bold text-[13px] text-forest">
                        Request Refill
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        router.push('/(client)/book');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Book a home nurse visit"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.14)',
                        borderColor: 'rgba(255,255,255,0.22)',
                        borderWidth: 1,
                      }}
                      className="min-h-[40px] flex-row items-center justify-center gap-1.5 rounded-full px-4 active:bg-white/25"
                    >
                      <Stethoscope size={14} color="#FFFFFF" />
                      <Text className="font-sans-semibold text-[13px] text-white">Book RN</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* VISUAL COMPOUND CARDS WITH EDITORIAL PHOTOS & LIVE VISIT LINKS */}
              <View>
                <SectionHeader title="Current Protocol" meta="Tap vial for dosing guide" />

                <ResponsiveGrid columns={2} gap={14}>
                  {peptides.map((pep) => {
                    const isLowSupply = pep.vialRemainingPct <= 30;
                    const linkedVisit = findLinkedVisit(pep);
                    const thumb = getPeptideThumbnail(pep.name, pep.category);
                    const lastSite = siteByPeptideId[pep.id];

                    return (
                      <Pressable
                        key={pep.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          setSelectedPeptideId(pep.id);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Inspect ${pep.name}`}
                        style={CARD_SHADOW}
                        className="gap-4 rounded-[24px] border border-border/75 bg-white p-4 active:bg-stone/40"
                      >
                        {/* Top Identity Row with Real Editorial Photo */}
                        <View className="flex-row items-center gap-3.5">
                          <View className="relative h-[62px] w-[62px] overflow-hidden rounded-[16px] border border-border/70 bg-stone">
                            <Image
                              source={thumb}
                              contentFit="cover"
                              transition={200}
                              style={{ width: '100%', height: '100%' }}
                            />
                            {pep.administeredBy === 'nurse' ? (
                              <View className="absolute bottom-1 right-1 h-5 w-5 overflow-hidden rounded-full border border-white bg-stone">
                                <Image
                                  source={getNursePortrait(
                                    linkedVisit?.nurseId ?? 'nurse-maya',
                                    linkedVisit?.nurseName,
                                  )}
                                  contentFit="cover"
                                  contentPosition="top"
                                  style={{ width: '100%', height: '100%' }}
                                />
                              </View>
                            ) : null}
                          </View>

                          <View className="flex-1 gap-0.5">
                            <View className="flex-row items-start justify-between gap-2">
                              <Text
                                numberOfLines={1}
                                className="flex-1 font-serif text-[19px] leading-[24px] text-ink"
                              >
                                {pep.name}
                              </Text>
                              <Text
                                style={{ fontVariant: ['tabular-nums'] }}
                                className="font-sans-bold text-[15px] text-forest"
                              >
                                {pep.dosage}
                              </Text>
                            </View>

                            <Text
                              numberOfLines={1}
                              className="font-sans text-[13px] text-ink-secondary"
                            >
                              {cleanBullets(pep.timing)} · {pep.frequency}
                            </Text>

                            <Text
                              numberOfLines={1}
                              className="font-sans-medium text-[12px] text-ink-muted"
                            >
                              {lastSite
                                ? `Last site: ${lastSite}`
                                : pep.administeredBy === 'nurse'
                                  ? 'Concierge RN assisted'
                                  : `${pep.route} · Self-administered`}
                            </Text>
                          </View>
                        </View>

                        {/* Live Linked Nurse Visit Pill (When Scheduled) */}
                        {linkedVisit ? (
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              triggerHaptic('selection');
                              router.push('/(client)/book');
                            }}
                            className="flex-row items-center justify-between rounded-2xl bg-brand-50/90 px-3 py-2 active:bg-brand-100"
                          >
                            <View className="flex-1 flex-row items-center gap-2 pr-2">
                              <Image
                                source={getNursePortrait(
                                  linkedVisit.nurseId,
                                  linkedVisit.nurseName,
                                )}
                                contentFit="cover"
                                contentPosition="top"
                                style={{ width: 22, height: 22, borderRadius: 11 }}
                              />
                              <Text
                                numberOfLines={1}
                                className="flex-1 font-sans-semibold text-[12px] text-brand-900"
                              >
                                {linkedVisit.dateLabel} ·{' '}
                                {linkedVisit.timeSlot.split('–')[0]?.trim()} with{' '}
                                {linkedVisit.nurseName ?? 'Concierge RN'}
                              </Text>
                            </View>
                            <ChevronRight size={14} color={Palette.brand700} />
                          </Pressable>
                        ) : null}

                        {/* Vial Level Gauge + 1-Tap Log Control */}
                        <View className="flex-row items-center gap-4 border-t border-border/70 pt-3.5">
                          <View className="flex-1 gap-1.5">
                            <View className="flex-row items-center justify-between">
                              <Text className="font-sans-medium text-[12.5px] text-ink-secondary">
                                Vial supply · ~{estimateDosesLeft(pep.vialRemainingPct)} doses
                              </Text>
                              <Text
                                style={{ fontVariant: ['tabular-nums'] }}
                                className={
                                  isLowSupply
                                    ? 'font-sans-bold text-[12.5px] text-amber-text'
                                    : 'font-sans-semibold text-[12.5px] text-ink'
                                }
                              >
                                {pep.vialRemainingPct}%
                              </Text>
                            </View>
                            <View className="h-1.5 overflow-hidden rounded-full bg-stone">
                              <View
                                className={
                                  isLowSupply
                                    ? 'h-full rounded-full bg-amber-600'
                                    : 'h-full rounded-full bg-forest'
                                }
                                style={{ width: `${pep.vialRemainingPct}%` }}
                              />
                            </View>
                          </View>

                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              handleToggle(pep.id);
                            }}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: pep.takenToday }}
                            className="min-h-[40px] flex-row items-center justify-center gap-1.5 rounded-full px-4 active:opacity-85"
                            style={{
                              backgroundColor: pep.takenToday ? Palette.brand100 : Palette.forest,
                            }}
                          >
                            {pep.takenToday ? (
                              <>
                                <Check size={14} color={Palette.brand800} strokeWidth={2.8} />
                                <Text className="font-sans-semibold text-[12.5px] text-brand-800">
                                  Logged
                                </Text>
                              </>
                            ) : (
                              <Text className="font-sans-semibold text-[12.5px] text-white">
                                Log Dose
                              </Text>
                            )}
                          </Pressable>
                        </View>
                      </Pressable>
                    );
                  })}
                </ResponsiveGrid>
              </View>
            </>
          )}

          {/* EDITORIAL COLD-CHAIN & TRAVEL GUIDE CARD */}
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setStorageGuideOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Open Cold-Chain and Travel Guide"
            style={CARD_SHADOW}
            className="flex-row items-center gap-3.5 rounded-[22px] border border-border/80 bg-white p-3.5 active:bg-stone/50"
          >
            <View className="h-14 w-14 overflow-hidden rounded-[15px] bg-stone">
              <Image
                source={EditorialMedia.programs.jetlag}
                contentFit="cover"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View className="flex-1 gap-0.5 pr-1">
              <Text className="font-serif text-[17px] leading-[21px] text-ink">
                Cold-Chain & Travel Guide
              </Text>
              <Text numberOfLines={1} className="font-sans text-[12.5px] text-ink-secondary">
                2–8 °C storage, TSA carry-on & hotel RN dispatch
              </Text>
            </View>
            <ChevronRight size={17} color={Palette.inkMuted} />
          </Pressable>
        </ResponsiveContainer>
      </ScrollView>

      {/* ENRICHED PEPTIDE DETAIL SHEET WITH SITE ROTATION & DIRECT CONCIERGE */}
      <DetailSheet
        visible={Boolean(selectedPeptide)}
        onClose={() => setSelectedPeptideId(null)}
        title={selectedPeptide?.name ?? ''}
        subtitle={
          selectedPeptide ? `${selectedPeptide.category} · ${selectedPeptide.dosage}` : undefined
        }
        headerLeading={
          selectedPeptide ? (
            <View className="h-12 w-12 overflow-hidden rounded-2xl border border-border bg-stone">
              <Image
                source={getPeptideThumbnail(selectedPeptide.name, selectedPeptide.category)}
                contentFit="cover"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
          ) : undefined
        }
      >
        {selectedPeptide ? (
          <View className="gap-5 pb-2 pt-1">
            <InsetGroup>
              <ListRow
                title="Timing & Cadence"
                subtitle={`${cleanBullets(selectedPeptide.timing)} · ${selectedPeptide.frequency}`}
                leading={<Clock size={17} color={Palette.brand700} />}
              />
              <ListRow
                title="Delivery"
                subtitle={`${selectedPeptide.route} · ${
                  selectedPeptide.administeredBy === 'nurse'
                    ? 'Concierge nurse assisted'
                    : 'Self-administered'
                }`}
                leading={<Syringe size={17} color={Palette.brand700} />}
              />
            </InsetGroup>

            {/* SubQ Injection Site Rotation Selector */}
            {selectedPeptide.route.toLowerCase().includes('injection') ? (
              <View className="gap-2">
                <SectionHeader title="Injection Site Rotation" className="mb-0" />
                <View className="flex-row flex-wrap gap-2">
                  {INJECTION_SITES.map((site) => {
                    const active = siteByPeptideId[selectedPeptide.id] === site;
                    return (
                      <Pressable
                        key={site}
                        onPress={() => {
                          triggerHaptic('selection');
                          setSiteByPeptideId((prev) => ({
                            ...prev,
                            [selectedPeptide.id]: site,
                          }));
                        }}
                        className={`min-h-[38px] justify-center rounded-full border px-3.5 ${
                          active ? 'border-forest bg-forest' : 'border-border bg-white'
                        }`}
                      >
                        <Text
                          className={`font-sans-semibold text-[12.5px] ${
                            active ? 'text-white' : 'text-ink-secondary'
                          }`}
                        >
                          {site}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Linked Scheduled Nurse Visit Card */}
            {selectedLinkedVisit ? (
              <View className="flex-row items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-3.5">
                <View className="flex-1 flex-row items-center gap-3">
                  <Image
                    source={getNursePortrait(
                      selectedLinkedVisit.nurseId,
                      selectedLinkedVisit.nurseName,
                    )}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: 40, height: 40, borderRadius: 20 }}
                  />
                  <View className="flex-1">
                    <Text className="font-sans-semibold text-[13.5px] text-ink">
                      {selectedLinkedVisit.nurseName ?? 'Concierge RN'}
                    </Text>
                    <Text className="font-sans text-[12px] text-ink-secondary">
                      {selectedLinkedVisit.dateLabel} · {selectedLinkedVisit.timeSlot}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => {
                    const id = selectedLinkedVisit.nurseId ?? 'nurse-maya';
                    const name = selectedLinkedVisit.nurseName ?? 'Maya Santos, RN';
                    setSelectedPeptideId(null);
                    setMessageRecipient({
                      id,
                      name,
                      subtitle: `Regarding ${selectedPeptide.name} visit`,
                    });
                  }}
                  className="rounded-full bg-forest px-3.5 py-2 active:bg-forest-soft"
                >
                  <Text className="font-sans-semibold text-[12px] text-white">Message</Text>
                </Pressable>
              </View>
            ) : null}

            <View className="gap-1.5 rounded-2xl bg-surface p-4">
              <Text className="font-sans-semibold text-[14px] text-ink">Clinical Instructions</Text>
              <Text className="font-sans text-[15px] leading-[23px] text-ink">
                {selectedPeptide.instructions}
              </Text>
            </View>

            <View className="gap-2.5">
              <Button
                label={selectedPeptide.takenToday ? 'Undo Today’s Log' : 'Log Today’s Dose'}
                variant={selectedPeptide.takenToday ? 'outline' : 'primary'}
                fullWidth
                onPress={() => {
                  handleToggle(selectedPeptide.id);
                  setSelectedPeptideId(null);
                }}
              />

              <View className="flex-row gap-2.5">
                <Pressable
                  onPress={() => {
                    const compoundName = selectedPeptide.name;
                    setSelectedPeptideId(null);
                    setMessageRecipient({
                      id: 'sir-larry',
                      name: 'Sir Larry, NP',
                      subtitle: `Dosing / refill question · ${compoundName}`,
                    });
                  }}
                  className="min-h-[46px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-white px-3 active:bg-surface"
                >
                  <MessageCircle size={14} color={Palette.forest} />
                  <Text className="font-sans-semibold text-[13px] text-forest">Ask Sir Larry</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setSelectedPeptideId(null);
                    router.push('/(client)/book');
                  }}
                  className="min-h-[46px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-white px-3 active:bg-surface"
                >
                  <Stethoscope size={14} color={Palette.forest} />
                  <Text className="font-sans-semibold text-[13px] text-forest">Book Nurse</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </DetailSheet>

      {/* STORAGE & TRAVEL GUIDE SHEET */}
      <DetailSheet
        visible={storageGuideOpen}
        onClose={() => setStorageGuideOpen(false)}
        title="Cold-Chain & Travel"
        subtitle="Handling standards for reconstituted vials"
        headerLeading={
          <View className="h-11 w-11 overflow-hidden rounded-xl border border-border bg-stone">
            <Image
              source={EditorialMedia.programs.jetlag}
              contentFit="cover"
              style={{ width: '100%', height: '100%' }}
            />
          </View>
        }
      >
        <View className="gap-4 pb-2 pt-1">
          <InsetGroup>
            <ListRow
              title="Refrigerate at 2–8 °C"
              subtitle="Keep reconstituted vials upright and away from direct light."
            />
            <ListRow
              title="Sanitize Before Every Draw"
              subtitle="Swab the rubber stopper with an alcohol pad and rotate SubQ sites."
            />
            <ListRow
              title="Traveling This Week?"
              subtitle="Pack your NovaLife insulated cold pouch or book a hotel nurse visit."
            />
          </InsetGroup>
          <Button
            label="Book a Travel / Hotel Nurse"
            variant="secondary"
            fullWidth
            onPress={() => {
              setStorageGuideOpen(false);
              router.push('/(client)/book');
            }}
          />
        </View>
      </DetailSheet>

      {/* DIRECT CONCIERGE MESSAGE SHEET */}
      <ConciergeMessageSheet
        visible={Boolean(messageRecipient)}
        onClose={() => setMessageRecipient(null)}
        recipientId={messageRecipient?.id ?? 'sir-larry'}
        recipientName={messageRecipient?.name}
        contextSubtitle={messageRecipient?.subtitle}
        clientFirstName={clientFirstName}
      />
    </SafeAreaView>
  );
}
