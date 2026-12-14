import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { AppointmentType } from '@/types/domain';

interface ScheduleVisitSheetProps {
  visible: boolean;
  onClose: () => void;
  initialClientId?: string;
}

const DATE_PRESETS = ['Today', 'Tomorrow', 'Thu, Dec 17', 'Fri, Dec 18', 'Mon, Dec 21'];
const TIME_PRESETS = [
  '8:00 AM – 8:30 AM',
  '10:30 AM – 11:15 AM',
  '2:00 PM – 2:30 PM',
  '5:00 PM – 5:30 PM',
];

export function ScheduleVisitSheet({
  visible,
  onClose,
  initialClientId,
}: ScheduleVisitSheetProps) {
  if (!visible) return null;
  return (
    <ScheduleVisitSheetContent
      key={initialClientId ?? 'any'}
      onClose={onClose}
      initialClientId={initialClientId}
    />
  );
}

function ScheduleVisitSheetContent({
  onClose,
  initialClientId,
}: {
  onClose: () => void;
  initialClientId?: string;
}) {
  const { state, bookAppointment } = useApp();

  const initialClient =
    (initialClientId ? state.clients.find((c) => c.id === initialClientId) : undefined) ??
    state.clients[0];

  const [clientId, setClientId] = useState(initialClient?.id ?? '');
  const [apptType, setApptType] = useState<AppointmentType>('home_nurse_injection');
  const [nurseId, setNurseId] = useState(
    state.nurses.find((n) => n.available)?.id ?? state.nurses[0]?.id ?? '',
  );
  const [dateLabel, setDateLabel] = useState(DATE_PRESETS[0]);
  const [timeSlot, setTimeSlot] = useState(TIME_PRESETS[0]);
  const [peptideName, setPeptideName] = useState(
    initialClient?.activePeptides[0]?.name ?? 'BPC-157',
  );
  const [address, setAddress] = useState(initialClient?.location ?? '');
  const [notes, setNotes] = useState('');

  const selectedClient = useMemo(
    () => state.clients.find((c) => c.id === clientId) ?? state.clients[0],
    [state.clients, clientId],
  );

  const handleSelectClient = (nextId: string) => {
    setClientId(nextId);
    const nextClient = state.clients.find((c) => c.id === nextId);
    if (nextClient) {
      setAddress(nextClient.location);
      setPeptideName(nextClient.activePeptides[0]?.name ?? 'BPC-157');
    }
  };

  const peptideChoices =
    selectedClient && selectedClient.activePeptides.length > 0
      ? selectedClient.activePeptides.map((p) => p.name)
      : ['BPC-157', 'NAD+ Clinical Protocol', 'CJC-1295 / Ipamorelin', 'Tirzepatide'];

  const handleConfirm = () => {
    if (!selectedClient) return;
    const matchedPeptide = selectedClient.activePeptides.find((p) => p.name === peptideName);

    const title =
      apptType === 'home_nurse_injection'
        ? `Home Nurse Visit · ${peptideName}`
        : apptType === 'telehealth_consult'
          ? 'Telehealth Review w/ Sir Larry'
          : 'Baseline Biomarker Lab Draw';

    bookAppointment({
      clientId: selectedClient.id,
      type: apptType,
      title,
      dateLabel: dateLabel.trim() || 'Tomorrow',
      timeSlot: timeSlot.trim() || '10:00 AM',
      locationOrLink:
        apptType === 'telehealth_consult'
          ? 'NovaLife Secure Video Room'
          : address.trim() || selectedClient.location,
      nurseId: apptType !== 'telehealth_consult' ? nurseId || undefined : undefined,
      peptideName: apptType === 'home_nurse_injection' ? peptideName : undefined,
      dosage: matchedPeptide?.dosage,
      notes: notes.trim() || undefined,
    });

    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    onClose();
  };

  return (
    <DetailSheet
      visible
      onClose={onClose}
      title="Dispatch a Visit"
      subtitle="Schedule mobile nurse, video consult, or lab draw"
    >
      <View className="gap-5 pb-3 pt-1">
        {/* Client picker (hidden if locked to a specific client) */}
        {!initialClientId ? (
          <View className="gap-2">
            <SectionHeader title="Client" className="mb-0" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {state.clients.map((client) => {
                const active = client.id === selectedClient?.id;
                return (
                  <Pressable
                    key={client.id}
                    onPress={() => handleSelectClient(client.id)}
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
                      {client.fullName}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <SegmentedControl
          value={apptType}
          onChange={setApptType}
          options={[
            { key: 'home_nurse_injection', label: 'Nurse Visit' },
            { key: 'telehealth_consult', label: 'Video' },
            { key: 'lab_baseline', label: 'Lab Draw' },
          ]}
        />

        {apptType !== 'telehealth_consult' ? (
          <View className="gap-2">
            <SectionHeader title="Assign Nurse" className="mb-0" />
            <InsetGroup>
              {state.nurses.map((nurse) => {
                const selected = nurseId === nurse.id;
                const activeCount = state.appointments.filter(
                  (a) =>
                    a.nurseId === nurse.id &&
                    a.status !== 'completed' &&
                    a.status !== 'cancelled',
                ).length;
                return (
                  <ListRow
                    key={nurse.id}
                    title={nurse.fullName}
                    subtitle={`${nurse.available ? 'Available' : 'Off duty'} · ${activeCount} active · ${nurse.serviceArea}`}
                    onPress={() => setNurseId(nurse.id)}
                    trailing={
                      <View
                        className={cn(
                          'h-5 w-5 rounded-full border-[1.5px]',
                          selected ? 'border-forest bg-forest' : 'border-border bg-white',
                        )}
                      />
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
                const active = peptideName === name;
                return (
                  <Pressable
                    key={name}
                    onPress={() => setPeptideName(name)}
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
          <SectionHeader title="Day & Window" className="mb-0" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {DATE_PRESETS.map((date) => {
              const active = dateLabel === date;
              return (
                <Pressable
                  key={date}
                  onPress={() => setDateLabel(date)}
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
            {TIME_PRESETS.map((slot) => {
              const active = timeSlot === slot;
              return (
                <Pressable
                  key={slot}
                  onPress={() => setTimeSlot(slot)}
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
                    {slot.split('–')[0].trim()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {apptType !== 'telehealth_consult' ? (
          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Visit Address
            </Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder="Home, hotel, or office address"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>
        ) : null}

        <View className="gap-1.5">
          <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
            Dispatch Notes (Optional)
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Access code, first-time walkthrough, or lab kit instructions…"
            placeholderTextColor={Palette.inkMuted}
            className="min-h-[72px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
          />
        </View>

        <Button
          label={selectedClient ? `Dispatch for ${selectedClient.fullName.split(' ')[0]}` : 'Dispatch Visit'}
          fullWidth
          disabled={!selectedClient}
          onPress={handleConfirm}
        />
      </View>
    </DetailSheet>
  );
}
