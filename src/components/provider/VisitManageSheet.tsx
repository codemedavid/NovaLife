import * as Haptics from 'expo-haptics';
import {
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  Navigation,
  Stethoscope,
  Syringe,
  Trash2,
  User,
  XCircle,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { Appointment, AppointmentStatus } from '@/types/domain';

interface VisitManageSheetProps {
  appointmentId: string | null;
  onClose: () => void;
}

const STATUS_META: Record<AppointmentStatus, { label: string; tone: BadgeTone }> = {
  scheduled: { label: 'Scheduled', tone: 'green' },
  en_route: { label: 'En Route', tone: 'blue' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'rose' },
};

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function VisitManageSheet({ appointmentId, onClose }: VisitManageSheetProps) {
  const { state } = useApp();
  const appointment = state.appointments.find((a) => a.id === appointmentId);
  if (!appointment) return null;
  return <VisitManageSheetContent key={appointment.id} appointment={appointment} onClose={onClose} />;
}

function VisitManageSheetContent({
  appointment,
  onClose,
}: {
  appointment: Appointment;
  onClose: () => void;
}) {
  const { state, updateAppointment, updateAppointmentStatus, deleteAppointment } = useApp();

  const [editing, setEditing] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [clinicalNote, setClinicalNote] = useState(
    appointment.clinicalVisitNote ?? 'Visit completed cleanly; client tolerated protocol well.',
  );

  // Edit fields
  const [title, setTitle] = useState(appointment.title);
  const [dateLabel, setDateLabel] = useState(appointment.dateLabel);
  const [timeSlot, setTimeSlot] = useState(appointment.timeSlot);
  const [locationOrLink, setLocationOrLink] = useState(appointment.locationOrLink);
  const [nurseId, setNurseId] = useState<string>(appointment.nurseId ?? '');
  const [notes, setNotes] = useState(appointment.notes ?? '');

  const statusMeta = STATUS_META[appointment.status];
  const isActive = appointment.status === 'scheduled' || appointment.status === 'en_route';

  const handleSaveEdits = () => {
    if (!title.trim()) return;
    updateAppointment(appointment.id, {
      title: title.trim(),
      dateLabel: dateLabel.trim() || appointment.dateLabel,
      timeSlot: timeSlot.trim() || appointment.timeSlot,
      locationOrLink: locationOrLink.trim() || appointment.locationOrLink,
      nurseId: appointment.type === 'telehealth_consult' ? null : nurseId || null,
      notes: notes.trim() || null,
    });
    hapticSuccess();
    setEditing(false);
  };

  const handleQuickAssignNurse = (nextNurseId: string) => {
    updateAppointment(appointment.id, { nurseId: nextNurseId });
    hapticSuccess();
  };

  const handleComplete = () => {
    updateAppointmentStatus(
      appointment.id,
      'completed',
      clinicalNote.trim() || 'Visit completed cleanly.',
    );
    hapticSuccess();
    setCompleting(false);
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete Visit',
      `Remove "${appointment.title}" for ${appointment.clientName}?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteAppointment(appointment.id);
            onClose();
          },
        },
      ],
    );
  };

  return (
    <DetailSheet
      visible
      onClose={onClose}
      title={editing ? 'Edit Visit' : appointment.title}
      subtitle={`${appointment.clientName} · ${appointment.dateLabel} · ${appointment.timeSlot}`}
    >
      {editing ? (
        <View className="gap-4 pb-3 pt-1">
          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Visit Title
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. NAD+ 50 mg Home Visit"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <View className="flex-row gap-2.5">
            <View className="flex-1 gap-1.5">
              <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">Day</Text>
              <TextInput
                value={dateLabel}
                onChangeText={setDateLabel}
                placeholder="Today / Tomorrow"
                placeholderTextColor={Palette.inkMuted}
                className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                Time Slot
              </Text>
              <TextInput
                value={timeSlot}
                onChangeText={setTimeSlot}
                placeholder="8:00 AM – 8:30 AM"
                placeholderTextColor={Palette.inkMuted}
                className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
              />
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              {appointment.type === 'telehealth_consult' ? 'Video Room / Link' : 'Visit Address'}
            </Text>
            <TextInput
              value={locationOrLink}
              onChangeText={setLocationOrLink}
              placeholder="Address or telehealth link"
              placeholderTextColor={Palette.inkMuted}
              className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          {appointment.type !== 'telehealth_consult' ? (
            <View className="gap-2">
              <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                Assigned Nurse
              </Text>
              <InsetGroup>
                {state.nurses.map((nurse) => {
                  const selected = nurseId === nurse.id;
                  return (
                    <ListRow
                      key={nurse.id}
                      title={nurse.fullName}
                      subtitle={
                        nurse.available ? nurse.serviceArea : `${nurse.serviceArea} · Off duty`
                      }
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

          <View className="gap-1.5">
            <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
              Arrival / Dispatch Notes
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Gate code, kit prep, or special instructions…"
              placeholderTextColor={Palette.inkMuted}
              className="min-h-[76px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
            />
          </View>

          <View className="flex-row gap-2.5 pt-1">
            <View className="flex-1">
              <Button
                label="Cancel"
                variant="secondary"
                fullWidth
                onPress={() => setEditing(false)}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Save Changes"
                fullWidth
                disabled={!title.trim()}
                onPress={handleSaveEdits}
              />
            </View>
          </View>
        </View>
      ) : (
        <View className="gap-5 pb-3 pt-1">
          {/* Status bar + edit trigger */}
          <View className="flex-row items-center justify-between px-1">
            <Badge label={statusMeta.label} tone={statusMeta.tone} />
            <Pressable
              onPress={() => setEditing(true)}
              accessibilityRole="button"
              accessibilityLabel="Edit visit details"
              className="flex-row items-center gap-1.5 rounded-full bg-stone px-3.5 py-2 active:bg-border"
            >
              <Edit3 size={14} color={Palette.ink} />
              <Text className="font-sans-semibold text-[13px] text-ink">Edit</Text>
            </Pressable>
          </View>

          {/* Details */}
          <InsetGroup dividerInset={46}>
            <ListRow
              title="Client"
              subtitle={appointment.clientName}
              leading={<User size={17} color={Palette.brand700} />}
            />
            <ListRow
              title="Schedule"
              subtitle={`${appointment.dateLabel} · ${appointment.timeSlot}`}
              leading={<Clock size={17} color={Palette.inkMuted} />}
            />
            <ListRow
              title="Clinician"
              subtitle={appointment.nurseName ?? 'Sir Larry · Telehealth Video'}
              leading={<Stethoscope size={17} color={Palette.brand700} />}
            />
            <ListRow
              title="Location"
              subtitle={appointment.locationOrLink}
              leading={<MapPin size={17} color={Palette.inkMuted} />}
            />
            {appointment.peptideName ? (
              <ListRow
                title="Compound"
                subtitle={`${appointment.peptideName}${
                  appointment.dosage ? ` · ${appointment.dosage}` : ''
                }`}
                leading={<Syringe size={17} color={Palette.inkMuted} />}
              />
            ) : null}
          </InsetGroup>

          {appointment.notes ? (
            <View className="gap-1 rounded-2xl bg-surface p-4">
              <Text className="font-sans-semibold text-[13px] text-ink-secondary">
                Dispatch Notes
              </Text>
              <Text className="font-sans text-[14px] leading-[21px] text-ink">
                {appointment.notes}
              </Text>
            </View>
          ) : null}

          {appointment.clinicalVisitNote ? (
            <View className="gap-1 rounded-2xl bg-brand-50 p-4">
              <Text className="font-sans-semibold text-[13px] text-brand-800">
                Clinical Visit Summary
              </Text>
              <Text className="font-sans text-[14px] leading-[21px] text-brand-900">
                {appointment.clinicalVisitNote}
              </Text>
            </View>
          ) : null}

          {/* Quick Nurse Reassignment for active non-telehealth visits */}
          {isActive && appointment.type !== 'telehealth_consult' ? (
            <View className="gap-2">
              <SectionHeader title="Quick Reassign Nurse" className="mb-0" />
              <View className="flex-row flex-wrap gap-2">
                {state.nurses.map((nurse) => {
                  const selected = appointment.nurseId === nurse.id;
                  return (
                    <Pressable
                      key={nurse.id}
                      onPress={() => handleQuickAssignNurse(nurse.id)}
                      className={cn(
                        'min-h-[38px] flex-row items-center gap-1.5 rounded-full border px-3.5',
                        selected ? 'border-forest bg-forest' : 'border-border bg-white',
                      )}
                    >
                      <View
                        className={cn(
                          'h-2 w-2 rounded-full',
                          nurse.available ? 'bg-brand-400' : 'bg-ink-muted',
                        )}
                      />
                      <Text
                        className={cn(
                          'font-sans-semibold text-[13px]',
                          selected ? 'text-white' : 'text-ink',
                        )}
                      >
                        {nurse.fullName.split(',')[0]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Complete Visit Inline Composer */}
          {completing ? (
            <View className="gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
              <Text className="font-sans-semibold text-[14px] text-brand-900">
                Clinical Completion Note
              </Text>
              <TextInput
                value={clinicalNote}
                onChangeText={setClinicalNote}
                multiline
                placeholder="Injection site, client tolerance, coaching notes…"
                placeholderTextColor={Palette.inkMuted}
                className="min-h-[76px] rounded-xl border border-border bg-white px-3.5 py-3 font-sans text-[14px] text-ink"
              />
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button
                    label="Back"
                    variant="outline"
                    size="sm"
                    fullWidth
                    onPress={() => setCompleting(false)}
                  />
                </View>
                <View className="flex-1">
                  <Button
                    label="Confirm Complete"
                    size="sm"
                    fullWidth
                    onPress={handleComplete}
                  />
                </View>
              </View>
            </View>
          ) : (
            <View className="gap-2.5">
              {appointment.status === 'scheduled' ? (
                <View className="flex-row gap-2.5">
                  <View className="flex-1">
                    <Button
                      label="Mark En Route"
                      variant="secondary"
                      fullWidth
                      size="sm"
                      icon={<Navigation size={15} color={Palette.ink} />}
                      onPress={() => {
                        updateAppointmentStatus(appointment.id, 'en_route');
                        hapticSuccess();
                      }}
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Complete"
                      fullWidth
                      size="sm"
                      icon={<CheckCircle2 size={15} color="#FFFFFF" />}
                      onPress={() => setCompleting(true)}
                    />
                  </View>
                </View>
              ) : null}

              {appointment.status === 'en_route' ? (
                <Button
                  label="Complete & Log Clinical Note"
                  fullWidth
                  icon={<CheckCircle2 size={16} color="#FFFFFF" />}
                  onPress={() => setCompleting(true)}
                />
              ) : null}

              {isActive ? (
                <Button
                  label="Cancel Visit"
                  variant="outline"
                  fullWidth
                  size="sm"
                  icon={<XCircle size={15} color={Palette.inkSecondary} />}
                  onPress={() => {
                    updateAppointmentStatus(appointment.id, 'cancelled');
                    hapticSuccess();
                  }}
                />
              ) : (
                <Button
                  label="Reopen as Scheduled"
                  variant="secondary"
                  fullWidth
                  size="sm"
                  onPress={() => {
                    updateAppointmentStatus(appointment.id, 'scheduled');
                    hapticSuccess();
                  }}
                />
              )}

              <Button
                label="Delete Visit"
                variant="danger"
                fullWidth
                size="sm"
                icon={<Trash2 size={15} color={Palette.roseText} />}
                onPress={confirmDelete}
              />
            </View>
          )}
        </View>
      )}
    </DetailSheet>
  );
}
