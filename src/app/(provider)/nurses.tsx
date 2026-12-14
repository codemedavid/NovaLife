import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  Calendar,
  ChevronRight,
  Edit3,
  Eye,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Star,
  Stethoscope,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScheduleVisitSheet } from '@/components/provider/ScheduleVisitSheet';
import { SearchInput } from '@/components/provider/SearchInput';
import { VisitManageSheet } from '@/components/provider/VisitManageSheet';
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
import {
  EditorialMedia,
  getClientPortrait,
  getNursePortrait,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { useResponsive } from '@/hooks/useResponsive';
import { cn } from '@/lib/cn';
import { dialCareContact, getCareContact } from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { NurseProfile } from '@/types/domain';

type DispatchTab = 'visits' | 'team';
type VisitFilter = 'upcoming' | 'completed' | 'cancelled';

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.045,
  shadowRadius: 8,
  elevation: 1,
} as const;

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export default function ProviderDispatchScreen() {
  const router = useRouter();
  const {
    state,
    addNurse,
    updateNurse,
    deleteNurse,
    toggleNurseAvailability,
    setRole,
    setActiveNurseId,
  } = useApp();
  const { tabBarBottomClearance } = useResponsive();

  const [tab, setTab] = useState<DispatchTab>('visits');
  const [visitFilter, setVisitFilter] = useState<VisitFilter>('upcoming');
  const [search, setSearch] = useState('');

  // Sheets
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [scheduleVisitOpen, setScheduleVisitOpen] = useState(false);
  const [selectedNurseId, setSelectedNurseId] = useState<string | null>(null);
  const [messageNurse, setMessageNurse] = useState<NurseProfile | null>(null);
  const [nurseFormOpen, setNurseFormOpen] = useState(false);
  const [editingNurseId, setEditingNurseId] = useState<string | null>(null);

  // Nurse form fields
  const [fullName, setFullName] = useState('');
  const [credentials, setCredentials] = useState('RN, BSN');
  const [specialty, setSpecialty] = useState('Mobile Peptide Injections & Onboarding');
  const [serviceArea, setServiceArea] = useState('');
  const [bio, setBio] = useState('');

  const upcomingVisitsCount = useMemo(
    () => state.appointments.filter((a) => a.status !== 'completed' && a.status !== 'cancelled').length,
    [state.appointments],
  );
  const completedVisitsCount = useMemo(
    () => state.appointments.filter((a) => a.status === 'completed').length,
    [state.appointments],
  );
  const cancelledVisitsCount = useMemo(
    () => state.appointments.filter((a) => a.status === 'cancelled').length,
    [state.appointments],
  );
  const availableNursesCount = useMemo(
    () => state.nurses.filter((n) => n.available).length,
    [state.nurses],
  );

  const filteredVisits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.appointments
      .filter((appt) => {
        if (visitFilter === 'upcoming') {
          if (appt.status === 'completed' || appt.status === 'cancelled') return false;
        } else if (appt.status !== visitFilter) {
          return false;
        }
        if (!q) return true;
        return (
          appt.clientName.toLowerCase().includes(q) ||
          appt.title.toLowerCase().includes(q) ||
          (appt.nurseName?.toLowerCase().includes(q) ?? false) ||
          (appt.peptideName?.toLowerCase().includes(q) ?? false) ||
          appt.locationOrLink.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const rank = (x: typeof a) =>
          x.status === 'en_route' ? 0 : x.dateLabel.toLowerCase() === 'today' ? 1 : 2;
        return rank(a) - rank(b);
      });
  }, [state.appointments, visitFilter, search]);

  const filteredNurses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.nurses.filter((nurse) => {
      if (!q) return true;
      return (
        nurse.fullName.toLowerCase().includes(q) ||
        nurse.specialty.toLowerCase().includes(q) ||
        nurse.serviceArea.toLowerCase().includes(q) ||
        nurse.credentials.toLowerCase().includes(q)
      );
    });
  }, [state.nurses, search]);

  const selectedNurse: NurseProfile | undefined = useMemo(
    () => state.nurses.find((n) => n.id === selectedNurseId),
    [state.nurses, selectedNurseId],
  );

  const selectedNurseVisits = useMemo(
    () =>
      selectedNurse
        ? state.appointments.filter(
            (a) =>
              a.nurseId === selectedNurse.id &&
              a.status !== 'completed' &&
              a.status !== 'cancelled',
          )
        : [],
    [state.appointments, selectedNurse],
  );

  const openAddNurse = () => {
    setEditingNurseId(null);
    setFullName('');
    setCredentials('RN, BSN');
    setSpecialty('Mobile Peptide Injections & Onboarding');
    setServiceArea('');
    setBio('');
    setNurseFormOpen(true);
  };

  const openEditNurse = (nurse: NurseProfile) => {
    setSelectedNurseId(null);
    setEditingNurseId(nurse.id);
    setFullName(nurse.fullName);
    setCredentials(nurse.credentials);
    setSpecialty(nurse.specialty);
    setServiceArea(nurse.serviceArea);
    setBio(nurse.bio);
    setNurseFormOpen(true);
  };

  const handleSaveNurse = () => {
    if (!fullName.trim()) return;
    if (editingNurseId) {
      updateNurse(editingNurseId, {
        fullName: fullName.trim(),
        credentials: credentials.trim() || 'RN',
        specialty: specialty.trim() || 'Mobile Peptide Injections',
        serviceArea: serviceArea.trim() || 'Metro Concierge Coverage',
        bio: bio.trim(),
      });
    } else {
      addNurse({
        fullName: fullName.trim(),
        credentials: credentials.trim() || 'RN',
        specialty: specialty.trim() || 'Mobile Peptide Injections',
        serviceArea: serviceArea.trim() || 'Metro Concierge Coverage',
        bio: bio.trim(),
      });
    }
    hapticSuccess();
    setNurseFormOpen(false);
    setEditingNurseId(null);
  };

  const confirmDeleteNurse = (nurse: NurseProfile) => {
    Alert.alert(
      'Remove Clinician',
      `Remove ${nurse.fullName} from your roster? Any assigned visits will become unassigned.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            deleteNurse(nurse.id);
            setSelectedNurseId(null);
          },
        },
      ],
    );
  };

  const handlePreviewNurse = (nurseId: string) => {
    setActiveNurseId(nurseId);
    setRole('nurse');
    setSelectedNurseId(null);
    router.replace('/(nurse)');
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
          eyebrow={`${upcomingVisitsCount} active visits · ${availableNursesCount}/${state.nurses.length} nurses ready`}
          title="Dispatch"
          containerVariant="wide"
          rightAction={
            <Pressable
              onPress={() => (tab === 'visits' ? setScheduleVisitOpen(true) : openAddNurse())}
              accessibilityRole="button"
              accessibilityLabel={tab === 'visits' ? 'Schedule a visit' : 'Add a nurse'}
              className="h-11 flex-row items-center gap-1.5 rounded-full bg-forest px-4 active:bg-forest-soft"
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text className="font-sans-semibold text-[14px] text-white">
                {tab === 'visits' ? 'Visit' : 'Nurse'}
              </Text>
            </Pressable>
          }
        />

        <ResponsiveContainer variant="wide" style={{ gap: 16, paddingTop: 4 }}>
          <SegmentedControl<DispatchTab>
            value={tab}
            onChange={(next) => {
              setTab(next);
              setSearch('');
            }}
            options={[
              { key: 'visits', label: `Visits (${upcomingVisitsCount})` },
              { key: 'team', label: `Care Team (${state.nurses.length})` },
            ]}
          />

          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              tab === 'visits'
                ? 'Search client, nurse, compound, or address…'
                : 'Search nurse name, specialty, or area…'
            }
          />

          {/* ==============================================================
              SEGMENT 1: VISITS DISPATCH BOARD
             ============================================================== */}
          {tab === 'visits' ? (
            <View className="gap-4">
              {/* Compact status filter chips (scrollable on narrow Slide Over / compact phones) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {(
                  [
                    { key: 'upcoming', label: `Upcoming (${upcomingVisitsCount})` },
                    { key: 'completed', label: `Completed (${completedVisitsCount})` },
                    { key: 'cancelled', label: `Cancelled (${cancelledVisitsCount})` },
                  ] as const
                ).map((item) => {
                  const active = visitFilter === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => setVisitFilter(item.key)}
                      className={cn(
                        'min-h-[36px] justify-center rounded-full border px-3.5',
                        active ? 'border-forest bg-forest' : 'border-border bg-white',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[13px]',
                          active ? 'text-white' : 'text-ink-secondary',
                        )}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {filteredVisits.length === 0 ? (
                <View
                  style={CARD_SHADOW}
                  className="items-center gap-3 rounded-[24px] border border-border/70 bg-white px-6 py-10"
                >
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-stone">
                    <Calendar size={20} color={Palette.forest} />
                  </View>
                  <Text className="font-serif text-[22px] text-ink">No {visitFilter} visits</Text>
                  <Text className="text-center font-sans text-[14px] leading-[21px] text-ink-secondary">
                    Dispatch a mobile nurse visit, telehealth review, or lab draw anytime.
                  </Text>
                  {visitFilter === 'upcoming' ? (
                    <View className="pt-1">
                      <Button
                        label="Dispatch Visit"
                        size="sm"
                        onPress={() => setScheduleVisitOpen(true)}
                      />
                    </View>
                  ) : null}
                </View>
              ) : (
                <ResponsiveGrid columns={2} gap={12}>
                  {filteredVisits.map((appt, index) => {
                    const isHero = visitFilter === 'upcoming' && index === 0 && !search.trim();
                    const isEnRoute = appt.status === 'en_route';
                    const isVideo = appt.type === 'telehealth_consult';
                    return (
                      <Pressable
                        key={appt.id}
                        onPress={() => setSelectedVisitId(appt.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Manage visit for ${appt.clientName}`}
                        style={isHero ? undefined : CARD_SHADOW}
                        className={cn(
                          'relative gap-3 overflow-hidden rounded-[22px] p-4',
                          isHero
                            ? 'bg-forest active:bg-forest-soft'
                            : 'border border-border/80 bg-white active:bg-stone/40',
                        )}
                      >
                        {isHero ? (
                          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                            <Image
                              source={EditorialMedia.programs.executive}
                              contentFit="cover"
                              style={[StyleSheet.absoluteFill, { opacity: 0.22 }]}
                            />
                            <ScrimOverlay variant="hero" tint="#0D2219" />
                          </View>
                        ) : null}

                        <View className="flex-row items-center justify-between gap-2">
                          <Text
                            className={cn(
                              'font-sans-semibold text-[13px]',
                              isHero ? 'text-brand-200' : 'text-brand-700',
                            )}
                          >
                            {appt.dateLabel} · {appt.timeSlot.split('–')[0].trim()}
                          </Text>

                          <View
                            className={cn(
                              'flex-row items-center gap-1.5 rounded-full px-2.5 py-0.5',
                              isHero
                                ? 'bg-white/15'
                                : isEnRoute
                                  ? 'bg-sky-50'
                                  : appt.status === 'cancelled'
                                    ? 'bg-rose-50'
                                    : appt.status === 'completed'
                                      ? 'bg-stone'
                                      : 'bg-brand-50',
                            )}
                          >
                            <Text
                              className={cn(
                                'font-sans-semibold text-[12px]',
                                isHero
                                  ? 'text-white'
                                  : isEnRoute
                                    ? 'text-sky-800'
                                    : appt.status === 'cancelled'
                                      ? 'text-rose-700'
                                      : appt.status === 'completed'
                                        ? 'text-ink-secondary'
                                        : 'text-brand-800',
                              )}
                            >
                              {isEnRoute
                                ? 'En Route'
                                : appt.status === 'completed'
                                  ? 'Completed'
                                  : appt.status === 'cancelled'
                                    ? 'Cancelled'
                                    : 'Scheduled'}
                            </Text>
                          </View>
                        </View>

                        <View className="flex-row items-center justify-between gap-3">
                          <View className="flex-1 flex-row items-center gap-3">
                            <View
                              className={cn(
                                'h-12 w-12 overflow-hidden rounded-full border',
                                isHero ? 'border-white/35 bg-forest-soft' : 'border-border bg-stone',
                              )}
                            >
                              <Image
                                source={getClientPortrait(appt.clientId, appt.clientName)}
                                contentFit="cover"
                                contentPosition="top"
                                style={{ width: '100%', height: '100%' }}
                              />
                            </View>
                            <View className="flex-1">
                              <Text
                                numberOfLines={1}
                                className={cn(
                                  'font-serif text-[18px] leading-[23px]',
                                  isHero ? 'text-white' : 'text-ink',
                                )}
                              >
                                {appt.clientName}
                              </Text>
                              <Text
                                numberOfLines={1}
                                className={cn(
                                  'mt-0.5 font-sans-medium text-[13.5px]',
                                  isHero ? 'text-white/90' : 'text-ink-secondary',
                                )}
                              >
                                {appt.title}
                              </Text>
                              <View className="mt-1 flex-row items-center gap-1.5">
                                <Image
                                  source={
                                    isVideo
                                      ? getSirLarryPortrait()
                                      : getNursePortrait(appt.nurseId, appt.nurseName)
                                  }
                                  contentFit="cover"
                                  contentPosition="top"
                                  style={{ width: 18, height: 18, borderRadius: 9 }}
                                />
                                <Text
                                  numberOfLines={1}
                                  className={cn(
                                    'flex-1 font-sans text-[12.5px]',
                                    isHero ? 'text-brand-200' : 'text-ink-muted',
                                  )}
                                >
                                  {appt.nurseName ?? 'Sir Larry · Video'} · {appt.locationOrLink}
                                </Text>
                              </View>
                            </View>
                          </View>
                          <ChevronRight
                            size={18}
                            color={isHero ? 'rgba(255,255,255,0.8)' : Palette.inkMuted}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </ResponsiveGrid>
              )}
            </View>
          ) : (
            /* ==============================================================
               SEGMENT 2: MOBILE CARE TEAM ROSTER
               ============================================================== */
            <View className="gap-4">
              {/* Compact 2-column team availability snapshot */}
              <View className="flex-row gap-3">
                <View
                  style={CARD_SHADOW}
                  className="flex-1 rounded-[20px] border border-border/70 bg-white px-4 py-3.5"
                >
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    On Duty Today
                  </Text>
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="mt-1 font-serif text-[26px] leading-[32px] text-ink"
                  >
                    {availableNursesCount}/{state.nurses.length}
                  </Text>
                </View>

                <View
                  style={CARD_SHADOW}
                  className="flex-1 rounded-[20px] border border-border/70 bg-white px-4 py-3.5"
                >
                  <Text className="font-sans-semibold text-[12px] text-ink-secondary">
                    Active Dispatches
                  </Text>
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="mt-1 font-serif text-[26px] leading-[32px] text-ink"
                  >
                    {upcomingVisitsCount}
                  </Text>
                </View>
              </View>

              {filteredNurses.length === 0 ? (
                <View
                  style={CARD_SHADOW}
                  className="items-center gap-3 rounded-[24px] border border-border/70 bg-white px-6 py-10"
                >
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-stone">
                    <Stethoscope size={20} color={Palette.forest} />
                  </View>
                  <Text className="font-serif text-[22px] text-ink">No clinicians found</Text>
                  <Button label="Add Nurse" size="sm" onPress={openAddNurse} />
                </View>
              ) : (
                <ResponsiveGrid columns={2} gap={14}>
                  {filteredNurses.map((nurse) => {
                    const assignedCount = state.appointments.filter(
                      (a) =>
                        a.nurseId === nurse.id &&
                        a.status !== 'completed' &&
                        a.status !== 'cancelled',
                    ).length;

                    return (
                      <Pressable
                        key={nurse.id}
                        onPress={() => setSelectedNurseId(nurse.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Manage ${nurse.fullName}`}
                        style={CARD_SHADOW}
                        className="gap-3 rounded-[22px] border border-border/80 bg-white p-4 active:bg-stone/40"
                      >
                        <View className="flex-row items-center gap-3">
                          <View className="relative">
                            <View className="h-14 w-14 overflow-hidden rounded-full border border-border bg-stone">
                              <Image
                                source={getNursePortrait(nurse.id, nurse.fullName)}
                                contentFit="cover"
                                contentPosition="top"
                                style={{ width: '100%', height: '100%' }}
                              />
                            </View>
                            <View
                              className={cn(
                                'absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-2 border-white',
                                nurse.available ? 'bg-brand-500' : 'bg-ink-muted',
                              )}
                            />
                          </View>

                          <View className="flex-1 pr-2">
                            <Text className="font-serif text-[18px] leading-[22px] text-ink">
                              {nurse.fullName}
                            </Text>
                            <Text className="mt-0.5 font-sans-medium text-[12.5px] text-brand-700">
                              {nurse.credentials}
                            </Text>
                          </View>

                          <Switch
                            value={nurse.available}
                            onValueChange={() => toggleNurseAvailability(nurse.id)}
                            trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                            thumbColor="#FFFFFF"
                          />
                        </View>

                        <View className="gap-1">
                          <Text className="font-sans-semibold text-[14px] text-ink">
                            {nurse.specialty}
                          </Text>
                          <View className="flex-row items-center gap-1.5">
                            <MapPin size={13} color={Palette.inkMuted} />
                            <Text numberOfLines={1} className="flex-1 font-sans text-[13px] text-ink-secondary">
                              {nurse.serviceArea}
                            </Text>
                          </View>
                        </View>

                        <View className="flex-row items-center justify-between border-t border-border/70 pt-3">
                          <View className="flex-row items-center gap-1.5">
                            <Star size={13} color="#B47214" fill="#B47214" />
                            <Text
                              style={{ fontVariant: ['tabular-nums'] }}
                              className="font-sans-bold text-[13px] text-ink"
                            >
                              {nurse.rating.toFixed(2)}
                            </Text>
                            <Text className="font-sans text-[13px] text-ink-muted">
                              · {nurse.completedVisits} visits
                            </Text>
                          </View>

                          <View className="flex-row items-center gap-2">
                            <Badge
                              label={`${assignedCount} upcoming`}
                              tone={nurse.available ? 'green' : 'neutral'}
                            />
                            <ChevronRight size={16} color={Palette.inkMuted} />
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </ResponsiveGrid>
              )}
            </View>
          )}
        </ResponsiveContainer>
      </ScrollView>

      {/* NURSE MANAGE SHEET WITH PORTRAIT & DIRECT CONTACT */}
      <DetailSheet
        visible={Boolean(selectedNurse)}
        onClose={() => setSelectedNurseId(null)}
        title={selectedNurse?.fullName ?? ''}
        subtitle={selectedNurse?.credentials}
        headerLeading={
          selectedNurse ? (
            <Image
              source={getNursePortrait(selectedNurse.id, selectedNurse.fullName)}
              contentFit="cover"
              contentPosition="top"
              style={{ width: 50, height: 50, borderRadius: 25 }}
            />
          ) : undefined
        }
      >
        {selectedNurse ? (
          <View className="gap-5 pb-3 pt-1">
            <View className="flex-row items-center justify-between px-1">
              <Badge
                label={selectedNurse.available ? 'Available for Dispatch' : 'Off Duty'}
                tone={selectedNurse.available ? 'green' : 'neutral'}
              />
              <Pressable
                onPress={() => handlePreviewNurse(selectedNurse.id)}
                className="flex-row items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-2 active:bg-brand-100"
              >
                <Eye size={14} color={Palette.brand700} />
                <Text className="font-sans-semibold text-[13px] text-brand-800">
                  Nurse Portal
                </Text>
              </Pressable>
            </View>

            {/* Real Direct Call + Message Strip */}
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => {
                  const nurse = selectedNurse;
                  setSelectedNurseId(null);
                  setMessageNurse(nurse);
                }}
                className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface active:bg-stone"
              >
                <MessageCircle size={14} color={Palette.forest} />
                <Text className="font-sans-semibold text-[13.5px] text-forest">Message</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const contact = getCareContact(selectedNurse.id);
                  void dialCareContact({
                    name: selectedNurse.fullName,
                    phone: contact.phone,
                  });
                }}
                className="min-h-[44px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface active:bg-stone"
              >
                <Phone size={14} color={Palette.forest} />
                <Text className="font-sans-semibold text-[13.5px] text-forest">Call</Text>
              </Pressable>
            </View>

            <Text className="font-sans text-[15px] leading-[22px] text-ink">
              {selectedNurse.bio}
            </Text>

            <InsetGroup>
              <ListRow title="Specialty" subtitle={selectedNurse.specialty} />
              <ListRow title="Service Area" subtitle={selectedNurse.serviceArea} />
              <ListRow
                title="Track Record"
                subtitle={`${selectedNurse.rating.toFixed(2)} rating · ${selectedNurse.completedVisits} completed visits`}
              />
            </InsetGroup>

            {/* Assigned active visits */}
            <View className="gap-2">
              <SectionHeader
                title={`Assigned Visits (${selectedNurseVisits.length})`}
                className="mb-0"
              />
              {selectedNurseVisits.length === 0 ? (
                <InsetGroup>
                  <ListRow
                    title="No upcoming visits assigned"
                    subtitle="Ready to accept new mobile dispatches"
                  />
                </InsetGroup>
              ) : (
                <InsetGroup dividerInset={46}>
                  {selectedNurseVisits.map((appt) => (
                    <ListRow
                      key={appt.id}
                      title={`${appt.clientName} · ${appt.title}`}
                      subtitle={`${appt.dateLabel} · ${appt.timeSlot}`}
                      leading={<Calendar size={16} color={Palette.brand700} />}
                      showChevron
                      onPress={() => {
                        setSelectedNurseId(null);
                        setSelectedVisitId(appt.id);
                      }}
                    />
                  ))}
                </InsetGroup>
              )}
            </View>

            <View className="gap-2.5">
              <Button
                label="Edit Clinician Profile"
                variant="secondary"
                fullWidth
                size="sm"
                icon={<Edit3 size={15} color={Palette.ink} />}
                onPress={() => openEditNurse(selectedNurse)}
              />
              <Button
                label="Remove from Roster"
                variant="danger"
                fullWidth
                size="sm"
                icon={<Trash2 size={15} color={Palette.roseText} />}
                onPress={() => confirmDeleteNurse(selectedNurse)}
              />
            </View>
          </View>
        ) : null}
      </DetailSheet>

      {/* ADD / EDIT NURSE SHEET */}
      <DetailSheet
        visible={nurseFormOpen}
        onClose={() => {
          setNurseFormOpen(false);
          setEditingNurseId(null);
        }}
        title={editingNurseId ? 'Edit Clinician' : 'Add Concierge Nurse'}
        subtitle={
          editingNurseId
            ? 'Updates availability, coverage area, and bio immediately'
            : 'Nurses added here become immediately bookable by approved clients'
        }
      >
        <View className="gap-4 pb-3 pt-1">
          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Full Name *
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="e.g. Elena Cruz, RN"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Credentials
            </Text>
            <TextInput
              value={credentials}
              onChangeText={setCredentials}
              placeholder="RN, BSN · Mobile Concierge"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Specialty
            </Text>
            <TextInput
              value={specialty}
              onChangeText={setSpecialty}
              placeholder="Peptide Injections, NAD+, Baseline Labs"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Service Coverage Area
            </Text>
            <TextInput
              value={serviceArea}
              onChangeText={setServiceArea}
              placeholder="e.g. Downtown, Midtown & Eastside"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Short Clinical Bio
            </Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={3}
              placeholder="Experience with peptide onboarding, IV therapy, or executive care…"
              placeholderTextColor={Palette.inkMuted}
              className="min-h-[80px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <Button
            label={editingNurseId ? 'Save Changes' : 'Add Nurse to Roster'}
            fullWidth
            disabled={!fullName.trim()}
            onPress={handleSaveNurse}
          />
        </View>
      </DetailSheet>

      {/* VISIT MANAGE & SCHEDULE SHEETS */}
      <VisitManageSheet
        appointmentId={selectedVisitId}
        onClose={() => setSelectedVisitId(null)}
      />

      <ScheduleVisitSheet
        visible={scheduleVisitOpen}
        onClose={() => setScheduleVisitOpen(false)}
      />

      <ConciergeMessageSheet
        visible={Boolean(messageNurse)}
        onClose={() => setMessageNurse(null)}
        recipientId={messageNurse?.id ?? 'nurse-maya'}
        recipientName={messageNurse?.fullName}
        contextSubtitle={messageNurse?.credentials}
        clientFirstName="Sir Larry"
      />
    </SafeAreaView>
  );
}
