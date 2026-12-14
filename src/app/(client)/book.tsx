import { Image } from 'expo-image';
import {
  Calendar,
  Check,
  ChevronRight,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  Star,
  Stethoscope,
  Syringe,
  Video,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConciergeMessageSheet } from '@/components/ui/ConciergeMessageSheet';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TodayHeader } from '@/components/ui/TodayHeader';
import { ArrivalMapPreview } from '@/components/visits/ArrivalMapPreview';
import {
  getNursePortrait,
  getSirLarryBriefingStill,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { useResponsive } from '@/hooks/useResponsive';
import { cn } from '@/lib/cn';
import {
  dialCareContact,
  getCareContact,
  openMapsForLocation,
  triggerHaptic,
} from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { Appointment, AppointmentType, NurseProfile } from '@/types/domain';

const DATE_PRESETS = ['Tomorrow', 'Thu, Dec 17', 'Fri, Dec 18', 'Mon, Dec 21'];
const TIME_PRESETS = ['7:30 AM', '10:30 AM', '2:00 PM', '6:00 PM'];
const NURSE_CARD_WIDTH = 176;
const NURSE_CARD_HEIGHT = 228;
const NURSE_CARD_GAP = 12;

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

function formatVisitTitle(value: string): string {
  return cleanBullets(value).replace(/\bw\//gi, 'with');
}

function formatStartTime(timeSlot: string): string {
  return timeSlot.split('–')[0]?.trim() || timeSlot;
}

function getShortSpecialty(specialty: string): string {
  const lower = specialty.toLowerCase();
  if (lower.includes('nad')) return 'NAD+ & SubQ';
  if (lower.includes('metabolic') || lower.includes('glp')) return 'Metabolic & Labs';
  if (lower.includes('onboarding') || lower.includes('coaching')) return 'Onboarding & Coaching';
  return specialty.split('&')[0]?.trim() || specialty;
}

function getDateBadgeParts(dateLabel: string): { top: string; bottom: string } {
  const clean = dateLabel.trim();
  const match = clean.match(/([A-Za-z]{3})\s+(\d{1,2})/);
  if (match) {
    return { top: match[1].toUpperCase(), bottom: match[2] };
  }
  if (clean.toLowerCase() === 'today') return { top: 'TODAY', bottom: '•' };
  if (clean.toLowerCase() === 'tomorrow') return { top: 'NEXT', bottom: '1d' };
  return { top: clean.slice(0, 3).toUpperCase(), bottom: '•' };
}

function getVisitPriority(appt: Appointment): number {
  if (appt.status === 'en_route') return 0;
  const label = appt.dateLabel.trim().toLowerCase();
  if (label === 'today') return 1;
  if (label === 'tomorrow') return 2;
  return 3;
}

function getVisitTypeLabel(type: AppointmentType): string {
  switch (type) {
    case 'telehealth_consult':
      return 'Video Consult';
    case 'lab_baseline':
      return 'Lab Draw';
    default:
      return 'Home Nurse';
  }
}

export default function ClientVisitsScreen() {
  const { state, activeClient, bookAppointment, updateAppointment, updateAppointmentStatus } =
    useApp();
  const { isTablet, isDesktop, horizontalPadding, tabBarBottomClearance } = useResponsive();

  const [bookingOpen, setBookingOpen] = useState(false);
  const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [selectedNurseProfileId, setSelectedNurseProfileId] = useState<string | null>(null);
  const [messageRecipient, setMessageRecipient] = useState<{
    id: string;
    name?: string;
    subtitle?: string;
  } | null>(null);

  const [apptType, setApptType] = useState<AppointmentType>('home_nurse_injection');
  const [selectedNurseId, setSelectedNurseId] = useState<string>(
    state.nurses.find((n) => n.available)?.id ?? state.nurses[0]?.id ?? '',
  );
  const [selectedDate, setSelectedDate] = useState(DATE_PRESETS[0]);
  const [selectedTime, setSelectedTime] = useState(TIME_PRESETS[0]);
  const [selectedPeptide, setSelectedPeptide] = useState(
    activeClient.activePeptides[0]?.name ?? 'BPC-157',
  );
  const [address, setAddress] = useState(activeClient.location);
  const [notes, setNotes] = useState('');

  const clientFirstName = activeClient.fullName.split(/\s+/)[0] ?? 'there';

  const myAppointments = useMemo(
    () => state.appointments.filter((a) => a.clientId === activeClient.id),
    [state.appointments, activeClient.id],
  );

  const upcomingVisits = useMemo(
    () =>
      myAppointments
        .filter((a) => a.status !== 'completed' && a.status !== 'cancelled')
        .sort((a, b) => getVisitPriority(a) - getVisitPriority(b)),
    [myAppointments],
  );

  const nextVisit = upcomingVisits[0];
  const laterVisits = useMemo(() => upcomingVisits.slice(1), [upcomingVisits]);

  const pastVisits = useMemo(
    () => myAppointments.filter((a) => a.status === 'completed'),
    [myAppointments],
  );

  const nextVideoConsult = useMemo(
    () => upcomingVisits.find((a) => a.type === 'telehealth_consult'),
    [upcomingVisits],
  );

  const availableNurses = useMemo(
    () => state.nurses.filter((n) => n.available),
    [state.nurses],
  );

  const selectedVisit: Appointment | undefined = useMemo(
    () => state.appointments.find((a) => a.id === selectedVisitId),
    [state.appointments, selectedVisitId],
  );

  const selectedNurseProfile: NurseProfile | undefined = useMemo(
    () => state.nurses.find((n) => n.id === selectedNurseProfileId),
    [state.nurses, selectedNurseProfileId],
  );

  const dateChoices = useMemo(
    () => (DATE_PRESETS.includes(selectedDate) ? DATE_PRESETS : [selectedDate, ...DATE_PRESETS]),
    [selectedDate],
  );

  const timeChoices = useMemo(
    () => (TIME_PRESETS.includes(selectedTime) ? TIME_PRESETS : [selectedTime, ...TIME_PRESETS]),
    [selectedTime],
  );

  const openBooking = (opts?: { nurse?: NurseProfile; type?: AppointmentType }) => {
    triggerHaptic('selection');
    setEditingVisitId(null);
    setApptType(opts?.type ?? 'home_nurse_injection');
    if (opts?.nurse) {
      setSelectedNurseId(opts.nurse.id);
    } else if (!selectedNurseId) {
      setSelectedNurseId(availableNurses[0]?.id ?? state.nurses[0]?.id ?? '');
    }
    setSelectedDate(DATE_PRESETS[0]);
    setSelectedTime(TIME_PRESETS[0]);
    setAddress(activeClient.location);
    setSelectedPeptide(activeClient.activePeptides[0]?.name ?? 'BPC-157');
    setNotes('');
    setSelectedNurseProfileId(null);
    setSelectedVisitId(null);
    setBookingOpen(true);
  };

  const openReschedule = (visit: Appointment) => {
    triggerHaptic('selection');
    setEditingVisitId(visit.id);
    setApptType(visit.type);
    if (visit.nurseId) {
      setSelectedNurseId(visit.nurseId);
    }
    setSelectedDate(visit.dateLabel);
    setSelectedTime(formatStartTime(visit.timeSlot));
    setSelectedPeptide(visit.peptideName ?? activeClient.activePeptides[0]?.name ?? 'BPC-157');
    setAddress(
      visit.type === 'telehealth_consult' ? activeClient.location : visit.locationOrLink,
    );
    setNotes(visit.notes ?? '');
    setSelectedVisitId(null);
    setBookingOpen(true);
  };

  const handleConfirmBooking = () => {
    const matchedPeptide = activeClient.activePeptides.find((p) => p.name === selectedPeptide);

    const title =
      apptType === 'home_nurse_injection'
        ? `Home Nurse Visit · ${selectedPeptide}`
        : apptType === 'telehealth_consult'
          ? 'Video Consult with Sir Larry'
          : 'Baseline Biomarker Lab Draw';

    const resolvedLocation =
      apptType === 'telehealth_consult'
        ? 'NovaLife Secure Video Room'
        : address.trim() || activeClient.location;

    if (editingVisitId) {
      updateAppointment(editingVisitId, {
        type: apptType,
        title,
        dateLabel: selectedDate,
        timeSlot: selectedTime,
        locationOrLink: resolvedLocation,
        nurseId: apptType !== 'telehealth_consult' ? selectedNurseId : null,
        peptideName: apptType === 'home_nurse_injection' ? selectedPeptide : null,
        dosage: apptType === 'home_nurse_injection' ? (matchedPeptide?.dosage ?? null) : null,
        notes: notes.trim() || null,
      });
    } else {
      bookAppointment({
        clientId: activeClient.id,
        type: apptType,
        title,
        dateLabel: selectedDate,
        timeSlot: selectedTime,
        locationOrLink: resolvedLocation,
        nurseId: apptType !== 'telehealth_consult' ? selectedNurseId : undefined,
        peptideName: apptType === 'home_nurse_injection' ? selectedPeptide : undefined,
        dosage: matchedPeptide?.dosage,
        notes: notes.trim() || undefined,
      });
    }

    triggerHaptic('success');
    setNotes('');
    setEditingVisitId(null);
    setBookingOpen(false);
  };

  const handleCancelVisit = (visit: Appointment) => {
    Alert.alert(
      'Cancel this visit?',
      `${formatVisitTitle(visit.title)} on ${visit.dateLabel} at ${formatStartTime(visit.timeSlot)} will be cancelled.`,
      [
        { text: 'Keep Visit', style: 'cancel' },
        {
          text: 'Cancel Visit',
          style: 'destructive',
          onPress: () => {
            updateAppointmentStatus(visit.id, 'cancelled');
            triggerHaptic('selection');
            setSelectedVisitId(null);
          },
        },
      ],
    );
  };

  const peptideChoices =
    activeClient.activePeptides.length > 0
      ? activeClient.activePeptides.map((p) => p.name)
      : ['BPC-157', 'NAD+ Clinical Protocol', 'CJC-1295 / Ipamorelin'];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
      >
        <TodayHeader
          eyebrow="Concierge Care"
          title="Visits"
          rightAction={
            <Pressable
              onPress={() => openBooking()}
              accessibilityRole="button"
              accessibilityLabel="Book a new visit"
              className="h-11 flex-row items-center gap-1.5 rounded-full bg-forest px-4 active:bg-forest-soft"
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text className="font-sans-semibold text-[14px] text-white">Book</Text>
            </Pressable>
          }
        />

        <View className="gap-7 pt-1">
          {/* SECTION 1: NEXT VISIT — SPLIT CONCIERGE ARRIVAL CARD */}
          <ResponsiveContainer>
            <SectionHeader title="Next Visit" />

            {!nextVisit ? (
              <View
                style={CARD_SHADOW}
                className="items-center gap-3 rounded-[26px] border border-border/70 bg-white px-6 py-8"
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-stone">
                  <Calendar size={20} color={Palette.forest} />
                </View>
                <Text className="font-serif text-[21px] text-ink">No visits scheduled</Text>
                <Text className="text-center font-sans text-[14px] leading-[21px] text-ink-secondary">
                  Book a mobile nurse visit or video check-in anytime.
                </Text>
                <View className="pt-1">
                  <Button label="Schedule a Visit" size="sm" onPress={() => openBooking()} />
                </View>
              </View>
            ) : (
              (() => {
                const isEnRoute = nextVisit.status === 'en_route';
                const isVideo = nextVisit.type === 'telehealth_consult';
                const displayTitle = formatVisitTitle(nextVisit.title);
                const contactId = isVideo ? 'sir-larry' : nextVisit.nurseId ?? 'nurse-maya';
                const contact = getCareContact(contactId);
                const clinicianName = isVideo
                  ? 'Sir Larry, NP'
                  : nextVisit.nurseName ?? 'Maya Santos, RN';
                const portraitSource = isVideo
                  ? getSirLarryPortrait()
                  : getNursePortrait(nextVisit.nurseId, nextVisit.nurseName);

                return (
                  <View
                    style={CARD_SHADOW}
                    className="overflow-hidden rounded-[26px] border border-border/75 bg-white"
                  >
                    {/* Top Visual Band: Architectural Route Map (or Video Study Preview) */}
                    {isVideo ? (
                      <Pressable
                        onPress={() => setSelectedVisitId(nextVisit.id)}
                        style={{ height: 138 }}
                        className="relative overflow-hidden bg-forest"
                      >
                        <Image
                          source={getSirLarryBriefingStill()}
                          contentFit="cover"
                          contentPosition="top"
                          style={StyleSheet.absoluteFill}
                        />
                        <ScrimOverlay variant="editorial" tint="#0A1D15" />
                        <View className="flex-1 justify-end p-3.5">
                          <View className="self-start rounded-full bg-white/95 px-3 py-1">
                            <Text className="font-sans-semibold text-[12px] text-ink">
                              {nextVisit.dateLabel} · {formatStartTime(nextVisit.timeSlot)}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    ) : (
                      <ArrivalMapPreview
                        locationLabel={nextVisit.locationOrLink}
                        statusLabel={
                          isEnRoute
                            ? 'En Route · 8 min'
                            : `${nextVisit.dateLabel} · ${formatStartTime(nextVisit.timeSlot)}`
                        }
                        isLive={isEnRoute}
                        onPress={() => void openMapsForLocation(nextVisit.locationOrLink)}
                      />
                    )}

                    {/* Bottom Hospitality Identity + Real Actions */}
                    <View className="gap-4 p-4">
                      <Pressable
                        onPress={() => setSelectedVisitId(nextVisit.id)}
                        className="flex-row items-center gap-3.5 active:opacity-85"
                      >
                        <View className="relative">
                          <View className="h-[56px] w-[56px] overflow-hidden rounded-full border border-border bg-stone">
                            <Image
                              source={portraitSource}
                              contentFit="cover"
                              contentPosition="top"
                              transition={200}
                              style={{ width: '100%', height: '100%' }}
                            />
                          </View>
                          <View className="absolute -bottom-0.5 -right-0.5 h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-forest">
                            <Check size={10} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        </View>

                        <View className="flex-1 gap-1">
                          <Text
                            numberOfLines={1}
                            className="font-serif text-[20px] leading-[25px] text-ink"
                          >
                            {displayTitle}
                          </Text>
                          <Text
                            numberOfLines={1}
                            className="font-sans text-[13px] text-ink-secondary"
                          >
                            {nextVisit.dateLabel} · {formatStartTime(nextVisit.timeSlot)} ·{' '}
                            {clinicianName}
                          </Text>
                          <View className="mt-0.5 self-start rounded-full bg-amber-bg px-2.5 py-0.5">
                            <Text className="font-sans-semibold text-[11px] text-amber-text">
                              {isVideo ? 'Secure HD Video Room' : 'Cold-chain 4 °C verified'}
                            </Text>
                          </View>
                        </View>
                      </Pressable>

                      {/* Real 3-action Concierge Toolbar */}
                      <View className="flex-row gap-2">
                        <Pressable
                          onPress={() => {
                            triggerHaptic('light');
                            setMessageRecipient({
                              id: contactId,
                              name: clinicianName,
                              subtitle: `${displayTitle} · ${nextVisit.timeSlot}`,
                            });
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Message ${clinicianName}`}
                          className="min-h-[42px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 active:bg-stone"
                        >
                          <MessageCircle size={14} color={Palette.forest} />
                          <Text className="font-sans-semibold text-[13px] text-ink">Message</Text>
                        </Pressable>

                        <Pressable
                          onPress={() =>
                            void dialCareContact({
                              name: clinicianName,
                              phone: contact.phone,
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Call ${clinicianName}`}
                          className="min-h-[42px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 active:bg-stone"
                        >
                          <Phone size={14} color={Palette.forest} />
                          <Text className="font-sans-semibold text-[13px] text-ink">Call</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => {
                            triggerHaptic('selection');
                            setSelectedVisitId(nextVisit.id);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="View visit details"
                          className="min-h-[42px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-3 active:bg-stone"
                        >
                          <Info size={14} color={Palette.forest} />
                          <Text className="font-sans-semibold text-[13px] text-ink">Details</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })()
            )}
          </ResponsiveContainer>

          {/* SECTION 2: YOUR CARE TEAM — GRID ON IPAD, PORTRAIT RAIL ON PHONE */}
          <View>
            <ResponsiveContainer>
              <SectionHeader
                title="Your Care Team"
                meta={`${availableNurses.length} available today`}
              />
            </ResponsiveContainer>

            {isTablet ? (
              <ResponsiveContainer>
                <ResponsiveGrid columns={isDesktop ? 3 : 2} gap={14}>
                  {state.nurses.map((nurse) => (
                    <Pressable
                      key={nurse.id}
                      onPress={() => {
                        triggerHaptic('selection');
                        setSelectedNurseProfileId(nurse.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`View profile for ${nurse.fullName}`}
                      style={[CARD_SHADOW, { height: 248 }]}
                      className="relative overflow-hidden rounded-[24px] bg-stone active:opacity-95"
                    >
                      <Image
                        source={getNursePortrait(nurse.id, nurse.fullName)}
                        contentFit="cover"
                        contentPosition="top"
                        transition={220}
                        style={StyleSheet.absoluteFill}
                      />
                      <ScrimOverlay variant="portrait" tint="#0A1B14" />

                      <View className="flex-1 justify-between p-4">
                        <View className="flex-row justify-end">
                          <View
                            style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
                            className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                          >
                            <Star size={11} color="#B47214" fill="#B47214" />
                            <Text
                              style={{ fontVariant: ['tabular-nums'] }}
                              className="font-sans-bold text-[11.5px] text-ink"
                            >
                              {nurse.rating.toFixed(2)}
                            </Text>
                          </View>
                        </View>

                        <View className="gap-1">
                          <Text
                            numberOfLines={1}
                            className="font-serif text-[19px] leading-[23px] text-white"
                          >
                            {nurse.fullName}
                          </Text>

                          <View className="flex-row items-center gap-1.5">
                            <View
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                nurse.available ? 'bg-brand-300' : 'bg-white/50',
                              )}
                            />
                            <Text numberOfLines={1} className="flex-1 font-sans text-[12px] text-white/85">
                              {nurse.available ? 'Available today' : 'Off duty'} ·{' '}
                              {getShortSpecialty(nurse.specialty)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </ResponsiveGrid>
              </ResponsiveContainer>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                snapToInterval={NURSE_CARD_WIDTH + NURSE_CARD_GAP}
                snapToAlignment="start"
                contentContainerStyle={{
                  paddingHorizontal: horizontalPadding,
                  paddingVertical: 4,
                  gap: NURSE_CARD_GAP,
                }}
              >
                {state.nurses.map((nurse) => (
                  <Pressable
                    key={nurse.id}
                    onPress={() => {
                      triggerHaptic('selection');
                      setSelectedNurseProfileId(nurse.id);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`View profile for ${nurse.fullName}`}
                    style={[
                      CARD_SHADOW,
                      { width: NURSE_CARD_WIDTH, height: NURSE_CARD_HEIGHT },
                    ]}
                    className="relative overflow-hidden rounded-[24px] bg-stone active:opacity-95"
                  >
                    <Image
                      source={getNursePortrait(nurse.id, nurse.fullName)}
                      contentFit="cover"
                      contentPosition="top"
                      transition={220}
                      style={StyleSheet.absoluteFill}
                    />
                    <ScrimOverlay variant="portrait" tint="#0A1B14" />

                    <View className="flex-1 justify-between p-3.5">
                      {/* Top-right frosted rating pill */}
                      <View className="flex-row justify-end">
                        <View
                          style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
                          className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                        >
                          <Star size={11} color="#B47214" fill="#B47214" />
                          <Text
                            style={{ fontVariant: ['tabular-nums'] }}
                            className="font-sans-bold text-[11.5px] text-ink"
                          >
                            {nurse.rating.toFixed(2)}
                          </Text>
                        </View>
                      </View>

                      {/* Bottom portrait metadata */}
                      <View className="gap-1">
                        <Text
                          numberOfLines={1}
                          className="font-serif text-[17px] leading-[21px] text-white"
                        >
                          {nurse.fullName}
                        </Text>

                        <View className="flex-row items-center gap-1.5">
                          <View
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              nurse.available ? 'bg-brand-300' : 'bg-white/50',
                            )}
                          />
                          <Text numberOfLines={1} className="flex-1 font-sans text-[11.5px] text-white/85">
                            {nurse.available ? 'Available today' : 'Off duty'} ·{' '}
                            {getShortSpecialty(nurse.specialty)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>

          {/* SECTION 3: YOUR CLINICAL DIRECTOR — SIR LARRY HOSPITALITY CARD */}
          <ResponsiveContainer>
            <SectionHeader title="Your Clinical Director" />

            <View
              style={CARD_SHADOW}
              className="relative overflow-hidden rounded-[24px] bg-forest p-5"
            >
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Image
                  source={getSirLarryBriefingStill()}
                  contentFit="cover"
                  contentPosition="top"
                  style={[StyleSheet.absoluteFill, { opacity: 0.2 }]}
                />
                <ScrimOverlay variant="hero" tint="#0E241B" />
              </View>

              <View className="flex-row items-center gap-4">
                <View className="h-[62px] w-[62px] overflow-hidden rounded-full border-[1.5px] border-white/35 bg-forest-soft">
                  <Image
                    source={getSirLarryPortrait()}
                    contentFit="cover"
                    contentPosition="top"
                    transition={200}
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>

                <View className="flex-1 gap-1">
                  <View
                    style={{
                      backgroundColor: 'rgba(212, 175, 106, 0.18)',
                      borderColor: 'rgba(212, 175, 106, 0.35)',
                      borderWidth: 1,
                    }}
                    className="self-start rounded-full px-2.5 py-0.5"
                  >
                    <Text className="font-sans-semibold text-[10.5px] text-[#E9D3A3]">
                      Sir Larry, NP · Clinical Director
                    </Text>
                  </View>
                  <Text className="font-serif text-[21px] leading-[26px] text-white">
                    Video Protocol Review
                  </Text>
                  <Text numberOfLines={1} className="font-sans text-[12.5px] text-white/75">
                    {nextVideoConsult
                      ? `Scheduled: ${nextVideoConsult.dateLabel} · ${formatStartTime(nextVideoConsult.timeSlot)}`
                      : 'Next opening: Fri, Dec 18 · 4:00 PM'}
                  </Text>
                </View>
              </View>

              <View className="mt-4 flex-row gap-2.5">
                <Pressable
                  onPress={() => openBooking({ type: 'telehealth_consult' })}
                  accessibilityRole="button"
                  accessibilityLabel="Book 15-minute video consult with Sir Larry"
                  className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-[#F2E6CE] px-4 active:opacity-90"
                >
                  <Video size={14} color={Palette.forest} />
                  <Text className="font-sans-bold text-[13px] text-forest">Book 15-min Video</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerHaptic('light');
                    setMessageRecipient({
                      id: 'sir-larry',
                      name: 'Sir Larry, NP',
                      subtitle: 'Clinical Director · Protocol & Lab Guidance',
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Send a clinical note to Sir Larry"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    borderColor: 'rgba(255,255,255,0.2)',
                    borderWidth: 1,
                  }}
                  className="min-h-[44px] flex-row items-center justify-center rounded-full px-5 active:bg-white/20"
                >
                  <Text className="font-sans-semibold text-[13px] text-white">Send Note</Text>
                </Pressable>
              </View>
            </View>
          </ResponsiveContainer>

          {/* SECTION 4: LATER UPCOMING & PAST VISITS WITH REAL CLINICIAN AVATARS */}
          <ResponsiveContainer style={{ gap: 24 }}>
            {laterVisits.length > 0 ? (
              <View>
                <SectionHeader title="Later Upcoming" />
                <InsetGroup dividerInset={76}>
                  {laterVisits.map((appt) => {
                    const dateParts = getDateBadgeParts(appt.dateLabel);
                    const isVideo = appt.type === 'telehealth_consult';
                    const avatar = isVideo
                      ? getSirLarryPortrait()
                      : getNursePortrait(appt.nurseId, appt.nurseName);
                    return (
                      <Pressable
                        key={appt.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          setSelectedVisitId(appt.id);
                        }}
                        className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-surface/60"
                      >
                        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-surface">
                          <Text className="font-sans-bold text-[10px] tracking-[0.6px] text-ink-muted">
                            {dateParts.top}
                          </Text>
                          <Text
                            style={{ fontVariant: ['tabular-nums'] }}
                            className="font-serif text-[17px] leading-[20px] text-ink"
                          >
                            {dateParts.bottom}
                          </Text>
                        </View>

                        <View className="flex-1 gap-1">
                          <Text
                            numberOfLines={1}
                            className="font-sans-semibold text-[15px] text-ink"
                          >
                            {formatVisitTitle(appt.title)}
                          </Text>
                          <View className="flex-row items-center gap-2">
                            <Image
                              source={avatar}
                              contentFit="cover"
                              contentPosition="top"
                              style={{ width: 20, height: 20, borderRadius: 10 }}
                            />
                            <Text
                              numberOfLines={1}
                              className="flex-1 font-sans text-[12.5px] text-ink-secondary"
                            >
                              {formatStartTime(appt.timeSlot)} ·{' '}
                              {isVideo ? 'Sir Larry · Video Room' : appt.nurseName ?? 'Concierge RN'}
                            </Text>
                          </View>
                        </View>

                        <ChevronRight size={16} color={Palette.inkMuted} />
                      </Pressable>
                    );
                  })}
                </InsetGroup>
              </View>
            ) : null}

            {pastVisits.length > 0 ? (
              <View>
                <SectionHeader title="Past Visits" />
                <InsetGroup>
                  {pastVisits.map((appt) => {
                    const isVideo = appt.type === 'telehealth_consult';
                    const avatar = isVideo
                      ? getSirLarryPortrait()
                      : getNursePortrait(appt.nurseId, appt.nurseName);
                    return (
                      <Pressable
                        key={appt.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          setSelectedVisitId(appt.id);
                        }}
                        className="gap-2.5 px-4 py-3.5 active:bg-surface/60"
                      >
                        <View className="gap-0.5">
                          <Text className="font-sans-semibold text-[15px] text-ink">
                            {formatVisitTitle(appt.title)}
                          </Text>
                          <Text className="font-sans text-[12.5px] text-ink-secondary">
                            {appt.dateLabel} · {appt.nurseName ?? 'Sir Larry, NP'}
                          </Text>
                        </View>
                        <View className="flex-row items-center justify-between">
                          <Image
                            source={avatar}
                            contentFit="cover"
                            contentPosition="top"
                            style={{ width: 26, height: 26, borderRadius: 13 }}
                          />
                          <View className="flex-row items-center gap-0.5">
                            <Text className="font-sans-semibold text-[12.5px] text-brand-700">
                              View Clinical Note
                            </Text>
                            <ChevronRight size={14} color={Palette.brand700} />
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </InsetGroup>
              </View>
            ) : null}
          </ResponsiveContainer>
        </View>
      </ScrollView>

      {/* VISIT DETAIL SHEET */}
      <DetailSheet
        visible={Boolean(selectedVisit)}
        onClose={() => setSelectedVisitId(null)}
        title={selectedVisit ? formatVisitTitle(selectedVisit.title) : ''}
        subtitle={
          selectedVisit ? `${selectedVisit.dateLabel} · ${selectedVisit.timeSlot}` : undefined
        }
        headerLeading={
          selectedVisit ? (
            <Image
              source={
                selectedVisit.type === 'telehealth_consult'
                  ? getSirLarryPortrait()
                  : getNursePortrait(selectedVisit.nurseId, selectedVisit.nurseName)
              }
              contentFit="cover"
              contentPosition="top"
              style={{ width: 46, height: 46, borderRadius: 23 }}
            />
          ) : undefined
        }
      >
        {selectedVisit ? (
          <View className="gap-5 pb-2 pt-1">
            <View className="flex-row items-center justify-between px-1">
              <Text className="font-sans-semibold text-[14px] text-ink-secondary">
                {getVisitTypeLabel(selectedVisit.type)}
              </Text>
              <Badge
                label={
                  selectedVisit.status === 'completed'
                    ? 'Completed'
                    : selectedVisit.status === 'en_route'
                      ? 'Nurse En Route'
                      : 'Confirmed'
                }
                tone={
                  selectedVisit.status === 'completed'
                    ? 'neutral'
                    : selectedVisit.status === 'en_route'
                      ? 'blue'
                      : 'green'
                }
              />
            </View>

            <InsetGroup>
              {selectedVisit.nurseName ? (
                <ListRow
                  title="Clinician"
                  subtitle={selectedVisit.nurseName}
                  leading={<Stethoscope size={17} color={Palette.brand700} />}
                />
              ) : null}
              <ListRow
                title={selectedVisit.type === 'telehealth_consult' ? 'Meeting Room' : 'Location'}
                subtitle={cleanBullets(selectedVisit.locationOrLink)}
                leading={
                  selectedVisit.type === 'telehealth_consult' ? (
                    <Video size={17} color={Palette.brand700} />
                  ) : (
                    <MapPin size={17} color={Palette.brand700} />
                  )
                }
                showChevron={selectedVisit.type !== 'telehealth_consult'}
                onPress={
                  selectedVisit.type !== 'telehealth_consult'
                    ? () => void openMapsForLocation(selectedVisit.locationOrLink)
                    : undefined
                }
              />
              {selectedVisit.peptideName ? (
                <ListRow
                  title="Compound"
                  subtitle={`${selectedVisit.peptideName}${
                    selectedVisit.dosage ? ` · ${selectedVisit.dosage}` : ''
                  }`}
                  leading={<Syringe size={17} color={Palette.inkMuted} />}
                />
              ) : null}
            </InsetGroup>

            {selectedVisit.notes ? (
              <View className="gap-1.5 rounded-2xl bg-surface p-4">
                <Text className="font-sans-semibold text-[14px] text-ink">Arrival Notes</Text>
                <Text className="font-sans text-[15px] leading-[23px] text-ink">
                  {selectedVisit.notes}
                </Text>
              </View>
            ) : null}

            {selectedVisit.clinicalVisitNote ? (
              <View className="gap-1.5 rounded-2xl bg-brand-50 p-4">
                <Text className="font-sans-semibold text-[14px] text-brand-800">
                  Clinical Visit Summary
                </Text>
                <Text className="font-sans text-[15px] leading-[23px] text-brand-900">
                  {selectedVisit.clinicalVisitNote}
                </Text>
              </View>
            ) : null}

            {selectedVisit.status === 'completed' ? (
              <Button
                label="Book Follow-Up Visit"
                fullWidth
                onPress={() => {
                  const matchedNurse = state.nurses.find((n) => n.id === selectedVisit.nurseId);
                  openBooking({ nurse: matchedNurse, type: selectedVisit.type });
                }}
              />
            ) : (
              <View className="gap-2.5">
                <Button
                  label="Reschedule Visit"
                  variant="secondary"
                  fullWidth
                  onPress={() => openReschedule(selectedVisit)}
                />
                <Button
                  label="Cancel Visit"
                  variant="danger"
                  fullWidth
                  onPress={() => handleCancelVisit(selectedVisit)}
                />
              </View>
            )}
          </View>
        ) : null}
      </DetailSheet>

      {/* ENRICHED NURSE PROFILE SHEET WITH REAL PORTRAIT & DIRECT CONTACT */}
      <DetailSheet
        visible={Boolean(selectedNurseProfile)}
        onClose={() => setSelectedNurseProfileId(null)}
        title={selectedNurseProfile?.fullName ?? ''}
        subtitle={
          selectedNurseProfile ? cleanBullets(selectedNurseProfile.credentials) : undefined
        }
        headerLeading={
          selectedNurseProfile ? (
            <Image
              source={getNursePortrait(selectedNurseProfile.id, selectedNurseProfile.fullName)}
              contentFit="cover"
              contentPosition="top"
              style={{ width: 52, height: 52, borderRadius: 26 }}
            />
          ) : undefined
        }
      >
        {selectedNurseProfile ? (
          <View className="gap-5 pb-2 pt-1">
            {selectedNurseProfile.licenseNumber ? (
              <View className="flex-row items-center gap-2 self-start rounded-full bg-brand-50 px-3 py-1">
                <ShieldCheck size={13} color={Palette.brand700} />
                <Text className="font-sans-semibold text-[12px] text-brand-800">
                  Verified · {selectedNurseProfile.licenseNumber}
                </Text>
              </View>
            ) : null}

            <Text className="font-sans text-[15px] leading-[23px] text-ink">
              {selectedNurseProfile.bio}
            </Text>

            <InsetGroup>
              <ListRow title="Specialty" subtitle={selectedNurseProfile.specialty} />
              <ListRow title="Service Area" subtitle={selectedNurseProfile.serviceArea} />
              <ListRow
                title="Track Record"
                subtitle={`${selectedNurseProfile.rating.toFixed(2)} rating · ${selectedNurseProfile.completedVisits} completed visits`}
              />
            </InsetGroup>

            {selectedNurseProfile.visitIncludes && selectedNurseProfile.visitIncludes.length > 0 ? (
              <View className="gap-2 rounded-2xl bg-surface p-4">
                <Text className="font-sans-semibold text-[13px] text-ink">
                  Included in Every Home Visit
                </Text>
                {selectedNurseProfile.visitIncludes.map((item) => (
                  <View key={item} className="flex-row items-start gap-2">
                    <Check size={14} color={Palette.brand700} style={{ marginTop: 3 }} />
                    <Text className="flex-1 font-sans text-[13.5px] leading-[19px] text-ink-secondary">
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => {
                  const id = selectedNurseProfile.id;
                  const name = selectedNurseProfile.fullName;
                  setSelectedNurseProfileId(null);
                  setMessageRecipient({
                    id,
                    name,
                    subtitle: selectedNurseProfile.credentials,
                  });
                }}
                className="min-h-[48px] flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-white px-5 active:bg-surface"
              >
                <MessageCircle size={15} color={Palette.forest} />
                <Text className="font-sans-semibold text-[14px] text-forest">Message</Text>
              </Pressable>
              <View className="flex-1">
                <Button
                  label={
                    selectedNurseProfile.available
                      ? `Book ${selectedNurseProfile.fullName.split(',')[0]}`
                      : 'Currently Off Duty'
                  }
                  disabled={!selectedNurseProfile.available}
                  fullWidth
                  onPress={() => openBooking({ nurse: selectedNurseProfile })}
                />
              </View>
            </View>
          </View>
        ) : null}
      </DetailSheet>

      {/* BOOKING & RESCHEDULE SHEET WITH REAL NURSE PORTRAITS */}
      <DetailSheet
        visible={bookingOpen}
        onClose={() => {
          setBookingOpen(false);
          setEditingVisitId(null);
        }}
        title={editingVisitId ? 'Reschedule Visit' : 'Schedule a Visit'}
        subtitle="Home nurse, video consult, or lab draw"
      >
        <View className="gap-5 pb-2 pt-1">
          <SegmentedControl
            value={apptType}
            onChange={(nextType) => {
              triggerHaptic('selection');
              setApptType(nextType);
            }}
            options={[
              { key: 'home_nurse_injection', label: 'Nurse Visit' },
              { key: 'telehealth_consult', label: 'Video' },
              { key: 'lab_baseline', label: 'Lab Draw' },
            ]}
          />

          {apptType !== 'telehealth_consult' ? (
            <View>
              <SectionHeader title="Select Nurse" />
              <InsetGroup>
                {availableNurses.map((nurse) => {
                  const active = selectedNurseId === nurse.id;
                  return (
                    <ListRow
                      key={nurse.id}
                      title={nurse.fullName}
                      subtitle={nurse.serviceArea}
                      leading={
                        <Image
                          source={getNursePortrait(nurse.id, nurse.fullName)}
                          contentFit="cover"
                          contentPosition="top"
                          style={{ width: 38, height: 38, borderRadius: 19 }}
                        />
                      }
                      onPress={() => {
                        triggerHaptic('selection');
                        setSelectedNurseId(nurse.id);
                      }}
                      trailing={
                        <View
                          className={cn(
                            'h-6 w-6 items-center justify-center rounded-full border-[1.5px]',
                            active ? 'border-forest bg-forest' : 'border-border bg-white',
                          )}
                        >
                          {active ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                        </View>
                      }
                    />
                  );
                })}
              </InsetGroup>
            </View>
          ) : null}

          {apptType === 'home_nurse_injection' ? (
            <View className="gap-2">
              <SectionHeader title="Compound" className="mb-0" />
              <View className="flex-row flex-wrap gap-2">
                {peptideChoices.map((name) => {
                  const active = selectedPeptide === name;
                  return (
                    <Pressable
                      key={name}
                      onPress={() => {
                        triggerHaptic('selection');
                        setSelectedPeptide(name);
                      }}
                      className={cn(
                        'min-h-[38px] justify-center rounded-full border px-3.5',
                        active ? 'border-forest bg-forest' : 'border-border bg-white',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[13px]',
                          active ? 'text-white' : 'text-ink',
                        )}
                      >
                        {name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View className="gap-2">
            <SectionHeader title="Preferred Day & Time" className="mb-0" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {dateChoices.map((date) => {
                const active = selectedDate === date;
                return (
                  <Pressable
                    key={date}
                    onPress={() => {
                      triggerHaptic('selection');
                      setSelectedDate(date);
                    }}
                    className={cn(
                      'min-h-[38px] justify-center rounded-full border px-4',
                      active ? 'border-forest bg-forest' : 'border-border bg-white',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[13px]',
                        active ? 'text-white' : 'text-ink',
                      )}
                    >
                      {date}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View className="flex-row flex-wrap gap-2 pt-1">
              {timeChoices.map((slot) => {
                const active = selectedTime === slot;
                return (
                  <Pressable
                    key={slot}
                    onPress={() => {
                      triggerHaptic('selection');
                      setSelectedTime(slot);
                    }}
                    className={cn(
                      'min-h-[38px] justify-center rounded-full border px-4',
                      active ? 'border-forest bg-forest' : 'border-border bg-white',
                    )}
                  >
                    <Text
                      style={{ fontVariant: ['tabular-nums'] }}
                      className={cn(
                        'font-sans-semibold text-[13px]',
                        active ? 'text-white' : 'text-ink',
                      )}
                    >
                      {slot}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {apptType !== 'telehealth_consult' ? (
            <View className="gap-2">
              <SectionHeader title="Visit Address" className="mb-0" />
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="Home or office address"
                placeholderTextColor={Palette.inkMuted}
                className="min-h-[48px] rounded-2xl border border-border bg-surface px-4 font-sans text-[15px] text-ink"
              />
            </View>
          ) : null}

          <View className="gap-2">
            <SectionHeader title="Arrival Notes (Optional)" className="mb-0" />
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Gate code, concierge desk, or parking note"
              placeholderTextColor={Palette.inkMuted}
              multiline
              className="min-h-[76px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
              textAlignVertical="top"
            />
          </View>

          <Button
            label={editingVisitId ? 'Save Changes' : 'Confirm Visit'}
            fullWidth
            onPress={handleConfirmBooking}
          />
        </View>
      </DetailSheet>

      {/* REAL IN-APP CONCIERGE MESSAGE SHEET */}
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
