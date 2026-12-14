import { Image } from 'expo-image';
import {
  Calendar,
  Check,
  MapPin,
  MessageSquare,
  Star,
  Stethoscope,
  Syringe,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConciergeMessageSheet } from '@/components/ui/ConciergeMessageSheet';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { getNursePortrait } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import { triggerHaptic } from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';
import type { Appointment, AppointmentType, NurseProfile, ProgramTemplate } from '@/types/domain';

const DATE_PRESETS = ['Tomorrow', 'Thu, Dec 17', 'Fri, Dec 18', 'Sun, Dec 20', 'Mon, Dec 21'];
const TIME_PRESETS = ['7:30 AM', '10:30 AM', '2:00 PM', '6:00 PM'];

export interface DirectNurseBookingContext {
  compoundName?: string;
  dosage?: string;
  milestoneBlockId?: string;
  title?: string;
  visitType?: AppointmentType;
}

interface DirectNurseBookingSheetProps {
  visible: boolean;
  onClose: () => void;
  program: ProgramTemplate;
  enrollmentId?: string;
  context?: DirectNurseBookingContext | null;
  onBooked?: (appointment: Appointment) => void;
}

export function pickRecommendedNurseForProgram(
  program: ProgramTemplate,
  nurses: NurseProfile[],
): NurseProfile | undefined {
  const available = nurses.filter((n) => n.available);
  const pool = available.length > 0 ? available : nurses;
  const hay = `${program.id} ${program.title} ${program.category}`.toLowerCase();

  if (hay.includes('metabolic') || hay.includes('tirzepatide') || hay.includes('glp')) {
    return (
      pool.find((n) => n.specialty.toLowerCase().includes('metabolic')) ??
      pool[0]
    );
  }
  if (hay.includes('executive') || hay.includes('nad')) {
    return (
      pool.find((n) => n.specialty.toLowerCase().includes('nad')) ??
      pool[0]
    );
  }
  if (hay.includes('foundation') || hay.includes('sleep') || hay.includes('starter')) {
    return (
      pool.find((n) => n.specialty.toLowerCase().includes('onboarding')) ??
      pool[0]
    );
  }
  return pool[0];
}

export function DirectNurseBookingSheet(props: DirectNurseBookingSheetProps) {
  if (!props.visible) {
    return (
      <DetailSheet visible={false} onClose={props.onClose} title="">
        <View />
      </DetailSheet>
    );
  }
  const bodyKey = `${props.program.id}-${props.context?.milestoneBlockId ?? props.context?.compoundName ?? 'direct'}`;
  return <DirectNurseBookingSheetBody key={bodyKey} {...props} />;
}

function DirectNurseBookingSheetBody({
  visible,
  onClose,
  program,
  enrollmentId,
  context,
  onBooked,
}: DirectNurseBookingSheetProps) {
  const { state, activeClient, bookAppointment } = useApp();

  const recommendedNurse = useMemo(
    () => pickRecommendedNurseForProgram(program, state.nurses),
    [program, state.nurses],
  );

  const compoundChoices = useMemo(() => {
    const items: { label: string; compoundName: string; dosage?: string }[] = [];
    if (context?.compoundName) {
      items.push({
        label: context.dosage ? `${context.compoundName} · ${context.dosage}` : context.compoundName,
        compoundName: context.compoundName,
        dosage: context.dosage,
      });
    }
    for (const pep of program.peptides) {
      if (!items.some((i) => i.compoundName.toLowerCase() === pep.name.toLowerCase())) {
        items.push({
          label: `${pep.name} · ${pep.dosage}`,
          compoundName: pep.name,
          dosage: pep.dosage,
        });
      }
    }
    items.push({
      label: 'Concierge Vitals & Injection Support',
      compoundName: `${program.title} Support`,
    });
    return items;
  }, [context, program]);

  const [visitType, setVisitType] = useState<AppointmentType>(
    context?.visitType ?? 'home_nurse_injection',
  );
  const [messageNurseOpen, setMessageNurseOpen] = useState(false);
  const [selectedNurseId, setSelectedNurseId] = useState<string>(
    recommendedNurse?.id ?? state.nurses[0]?.id ?? '',
  );
  const [selectedCompoundIndex, setSelectedCompoundIndex] = useState<number>(0);
  const [selectedDate, setSelectedDate] = useState<string>(DATE_PRESETS[0]);
  const [selectedTime, setSelectedTime] = useState<string>(TIME_PRESETS[0]);
  const [location, setLocation] = useState<string>(activeClient.location);
  const [notes, setNotes] = useState<string>('');

  const chosenCompound = compoundChoices[selectedCompoundIndex] ?? compoundChoices[0];
  const chosenNurse = state.nurses.find((n) => n.id === selectedNurseId) ?? recommendedNurse;

  const handleConfirm = () => {
    const isLab = visitType === 'lab_baseline';
    const title = isLab
      ? `In-Home Lab Draw · ${program.title}`
      : context?.title ||
        `Home Nurse Visit · ${chosenCompound?.compoundName ?? program.title}`;

    const created = bookAppointment({
      clientId: activeClient.id,
      type: visitType,
      title,
      dateLabel: selectedDate,
      timeSlot: selectedTime,
      locationOrLink: location.trim() || activeClient.location,
      nurseId: chosenNurse?.id,
      peptideName: !isLab ? chosenCompound?.compoundName : undefined,
      dosage: !isLab ? chosenCompound?.dosage : undefined,
      notes: notes.trim() || `Booked directly from ${program.title}`,
      enrollmentId,
      milestoneBlockId: context?.milestoneBlockId,
    });

    triggerHaptic('success');
    onBooked?.(created);
    onClose();
  };

  return (
    <DetailSheet
      visible={visible}
      onClose={onClose}
      title="Book Direct Concierge Nurse"
      subtitle={`${program.title} · In-home or office RN dispatch`}
    >
      <View className="gap-4 pb-3 pt-1">
        {/* Visit Type Selector */}
        <View className="flex-row gap-2">
          {(
            [
              { key: 'home_nurse_injection', label: 'Home RN Injection', icon: Syringe },
              { key: 'lab_baseline', label: 'In-Home Lab Draw', icon: Stethoscope },
            ] as const
          ).map((opt) => {
            const active = visitType === opt.key;
            const Icon = opt.icon;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  triggerHaptic('selection');
                  setVisitType(opt.key);
                }}
                className={cn(
                  'flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border py-3',
                  active ? 'border-forest bg-forest' : 'border-border bg-white',
                )}
              >
                <Icon size={14} color={active ? '#C2E3D0' : Palette.brand700} />
                <Text
                  className={cn(
                    'font-sans-semibold text-[12.5px]',
                    active ? 'text-white' : 'text-ink',
                  )}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Compound / Protocol Focus */}
        {visitType === 'home_nurse_injection' ? (
          <View className="gap-2">
            <Text className="font-sans-bold text-[13px] text-ink">
              Medication / Visit Focus
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {compoundChoices.map((choice, idx) => {
                const active = selectedCompoundIndex === idx;
                return (
                  <Pressable
                    key={choice.label}
                    onPress={() => {
                      triggerHaptic('selection');
                      setSelectedCompoundIndex(idx);
                    }}
                    className={cn(
                      'rounded-full border px-3.5 py-2',
                      active ? 'border-forest bg-forest' : 'border-border bg-white',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[12px]',
                        active ? 'text-white' : 'text-ink-secondary',
                      )}
                    >
                      {choice.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Nurse Selection */}
        <View className="gap-2">
          <Text className="font-sans-bold text-[13px] text-ink">Select Your Concierge Nurse</Text>
          <View className="gap-2">
            {state.nurses.map((nurse) => {
              const active = nurse.id === selectedNurseId;
              const isRec = nurse.id === recommendedNurse?.id;
              return (
                <Pressable
                  key={nurse.id}
                  onPress={() => {
                    triggerHaptic('selection');
                    setSelectedNurseId(nurse.id);
                  }}
                  className={cn(
                    'flex-row items-center gap-3 rounded-2xl border p-3',
                    active ? 'border-forest bg-brand-50/70' : 'border-border bg-white',
                  )}
                >
                  <View className="h-12 w-12 overflow-hidden rounded-full border border-border bg-stone">
                    <Image
                      source={getNursePortrait(nurse.id, nurse.fullName)}
                      contentFit="cover"
                      contentPosition="top"
                      style={{ width: '100%', height: '100%' }}
                    />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <View className="flex-row items-center gap-1.5">
                      <Text className="font-sans-bold text-[14px] text-ink">{nurse.fullName}</Text>
                      {isRec ? <Badge label="Best Match" tone="green" /> : null}
                    </View>
                    <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
                      {nurse.specialty}
                    </Text>
                    <View className="flex-row items-center gap-2 pt-0.5">
                      <View className="flex-row items-center gap-0.5">
                        <Star size={11} color="#B47214" fill="#B47214" />
                        <Text className="font-sans-semibold text-[11px] text-ink">
                          {nurse.rating.toFixed(2)}
                        </Text>
                      </View>
                      <Text className="font-sans text-[11px] text-ink-muted">
                        · {nurse.available ? 'Available today' : 'Next opening'}
                      </Text>
                    </View>
                  </View>
                  <View
                    className={cn(
                      'h-6 w-6 items-center justify-center rounded-full border',
                      active ? 'border-forest bg-forest' : 'border-border bg-white',
                    )}
                  >
                    {active ? <Check size={13} color="#FFFFFF" strokeWidth={2.8} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Date & Time */}
        <View className="gap-2">
          <Text className="font-sans-bold text-[13px] text-ink">Preferred Day</Text>
          <View className="flex-row flex-wrap gap-2">
            {DATE_PRESETS.map((day) => {
              const active = selectedDate === day;
              return (
                <Pressable
                  key={day}
                  onPress={() => {
                    triggerHaptic('selection');
                    setSelectedDate(day);
                  }}
                  className={cn(
                    'rounded-full border px-3.5 py-2',
                    active ? 'border-forest bg-forest' : 'border-border bg-white',
                  )}
                >
                  <Text
                    className={cn(
                      'font-sans-semibold text-[12px]',
                      active ? 'text-white' : 'text-ink-secondary',
                    )}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="gap-2">
          <Text className="font-sans-bold text-[13px] text-ink">Arrival Window</Text>
          <View className="flex-row gap-2">
            {TIME_PRESETS.map((slot) => {
              const active = selectedTime === slot;
              return (
                <Pressable
                  key={slot}
                  onPress={() => {
                    triggerHaptic('selection');
                    setSelectedTime(slot);
                  }}
                  className={cn(
                    'flex-1 items-center rounded-xl border py-2.5',
                    active ? 'border-forest bg-forest' : 'border-border bg-white',
                  )}
                >
                  <Text
                    className={cn(
                      'font-sans-semibold text-[12px]',
                      active ? 'text-white' : 'text-ink-secondary',
                    )}
                  >
                    {slot}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Address & Notes */}
        <View className="gap-2">
          <View className="flex-row items-center gap-1.5">
            <MapPin size={13} color={Palette.brand700} />
            <Text className="font-sans-bold text-[13px] text-ink">Visit Location</Text>
          </View>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="Home, office, or hotel suite"
            placeholderTextColor={Palette.inkMuted}
            className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[13px] text-ink"
          />
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional gate code, concierge desk note, or site preference..."
            placeholderTextColor={Palette.inkMuted}
            className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[13px] text-ink"
          />
        </View>

        <Button
          label={`Confirm Nurse Visit · ${selectedDate} at ${selectedTime}`}
          fullWidth
          icon={<Calendar size={15} color="#FFFFFF" />}
          onPress={handleConfirm}
        />

        {chosenNurse ? (
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setMessageNurseOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Message ${chosenNurse.fullName} before requesting`}
            className="flex-row items-center justify-center gap-2 rounded-full border border-border bg-white py-3 active:bg-surface"
          >
            <MessageSquare size={15} color={Palette.forest} />
            <Text className="font-sans-semibold text-[13.5px] text-forest">
              Message {chosenNurse.fullName.split(',')[0]} Before Requesting
            </Text>
          </Pressable>
        ) : null}
      </View>

      {chosenNurse ? (
        <ConciergeMessageSheet
          visible={messageNurseOpen}
          onClose={() => setMessageNurseOpen(false)}
          recipientId={chosenNurse.id}
          recipientName={chosenNurse.fullName}
          clientId={activeClient.id}
          contextSubtitle={`${chosenNurse.credentials} · ${program.title}`}
          viewerRole="client"
          viewerActorId={activeClient.id}
        />
      ) : null}
    </DetailSheet>
  );
}
