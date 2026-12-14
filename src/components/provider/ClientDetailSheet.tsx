import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Droplets,
  Edit3,
  Eye,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type {
  AdministrationRoute,
  ClientProfile,
  PeptideItem,
  QualificationStatus,
} from '@/types/domain';

type DetailTab = 'protocol' | 'care' | 'profile';

interface ClientDetailSheetProps {
  clientId: string | null;
  onClose: () => void;
  onOpenVisit: (appointmentId: string) => void;
  onScheduleVisit: (clientId: string) => void;
  onOpenCustomProgram: (clientId: string) => void;
}

const STATUS_BADGE: Record<QualificationStatus, { label: string; tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'green' },
  approved_onboarding: { label: 'Onboarding', tone: 'blue' },
  pending_review: { label: 'Pending Review', tone: 'amber' },
};

const ROUTES: AdministrationRoute[] = ['SubQ Injection', 'IM Injection', 'Oral / Sublingual'];

function hapticLight() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function ClientDetailSheet({
  clientId,
  onClose,
  onOpenVisit,
  onScheduleVisit,
  onOpenCustomProgram,
}: ClientDetailSheetProps) {
  const { state } = useApp();
  const client = state.clients.find((c) => c.id === clientId);
  if (!client) return null;
  return (
    <ClientDetailSheetContent
      key={client.id}
      client={client}
      onClose={onClose}
      onOpenVisit={onOpenVisit}
      onScheduleVisit={onScheduleVisit}
      onOpenCustomProgram={onOpenCustomProgram}
    />
  );
}

function ClientDetailSheetContent({
  client,
  onClose,
  onOpenVisit,
  onScheduleVisit,
  onOpenCustomProgram,
}: {
  client: ClientProfile;
  onClose: () => void;
  onOpenVisit: (appointmentId: string) => void;
  onScheduleVisit: (clientId: string) => void;
  onOpenCustomProgram: (clientId: string) => void;
}) {
  const router = useRouter();
  const {
    state,
    setRole,
    setActiveClientId,
    updateClient,
    deleteClient,
    completeAllOnboardingSteps,
    toggleOnboardingStep,
    addClientPeptide,
    updateClientPeptide,
    deleteClientPeptide,
    refillClientPeptideVial,
    assignProgramToClient,
    unassignProgramFromClient,
  } = useApp();

  const [tab, setTab] = useState<DetailTab>('protocol');
  const [pasteDrawerOpen, setPasteDrawerOpen] = useState(false);

  // Provider clinical note
  const [noteDraft, setNoteDraft] = useState(client.providerNote);
  const [noteSaved, setNoteSaved] = useState(false);

  // Peptide add/edit inline state
  const [peptideFormOpen, setPeptideFormOpen] = useState(false);
  const [editingPeptideId, setEditingPeptideId] = useState<string | null>(null);
  const [pepName, setPepName] = useState('');
  const [pepCategory, setPepCategory] = useState('Clinical Protocol');
  const [pepDosage, setPepDosage] = useState('250 mcg');
  const [pepFreq, setPepFreq] = useState('Daily (Mon–Fri)');
  const [pepTiming, setPepTiming] = useState('Morning · Fasted');
  const [pepRoute, setPepRoute] = useState<AdministrationRoute>('SubQ Injection');
  const [pepAdminBy, setPepAdminBy] = useState<'self' | 'nurse'>('self');
  const [pepInstructions, setPepInstructions] = useState('');

  // Profile edit state
  const [fullName, setFullName] = useState(client.fullName);
  const [occupation, setOccupation] = useState(client.occupation);
  const [location, setLocation] = useState(client.location);
  const [phone, setPhone] = useState(client.phone);
  const [email, setEmail] = useState(client.email);
  const [status, setStatus] = useState<QualificationStatus>(client.status);
  const [profileSaved, setProfileSaved] = useState(false);

  const clientVisits = useMemo(
    () => state.appointments.filter((a) => a.clientId === client.id),
    [state.appointments, client.id],
  );

  const assignedPrograms = useMemo(
    () => state.programs.filter((p) => client.assignedProgramIds.includes(p.id)),
    [state.programs, client.assignedProgramIds],
  );

  const availableTemplates = useMemo(
    () =>
      state.programs.filter(
        (p) => p.kind !== 'custom' && !client.assignedProgramIds.includes(p.id),
      ),
    [state.programs, client.assignedProgramIds],
  );

  const statusMeta = STATUS_BADGE[client.status];
  const onboardingDone = client.onboardingSteps.filter((s) => s.completed).length;

  const openAddPeptide = () => {
    setEditingPeptideId(null);
    setPepName('');
    setPepCategory('Clinical Protocol');
    setPepDosage('250 mcg');
    setPepFreq('Daily (Mon–Fri)');
    setPepTiming('Morning · Fasted');
    setPepRoute('SubQ Injection');
    setPepAdminBy(client.intake.preferHomeNurse ? 'nurse' : 'self');
    setPepInstructions('');
    setPeptideFormOpen(true);
  };

  const openEditPeptide = (pep: PeptideItem) => {
    setEditingPeptideId(pep.id);
    setPepName(pep.name);
    setPepCategory(pep.category);
    setPepDosage(pep.dosage);
    setPepFreq(pep.frequency);
    setPepTiming(pep.timing);
    setPepRoute(pep.route);
    setPepAdminBy(pep.administeredBy);
    setPepInstructions(pep.instructions);
    setPeptideFormOpen(true);
  };

  const handleSavePeptide = () => {
    if (!pepName.trim()) return;
    if (editingPeptideId) {
      updateClientPeptide(client.id, editingPeptideId, {
        name: pepName.trim(),
        category: pepCategory.trim() || 'Clinical Protocol',
        dosage: pepDosage.trim() || '250 mcg',
        frequency: pepFreq.trim() || 'Daily',
        timing: pepTiming.trim() || 'Morning',
        route: pepRoute,
        administeredBy: pepAdminBy,
        instructions: pepInstructions.trim(),
      });
    } else {
      addClientPeptide(client.id, {
        name: pepName.trim(),
        category: pepCategory.trim() || 'Clinical Protocol',
        dosage: pepDosage.trim() || '250 mcg',
        frequency: pepFreq.trim() || 'Daily',
        timing: pepTiming.trim() || 'Morning',
        route: pepRoute,
        administeredBy: pepAdminBy,
        instructions: pepInstructions.trim(),
      });
    }
    hapticSuccess();
    setPeptideFormOpen(false);
    setEditingPeptideId(null);
  };

  const handleConfirmDeletePeptide = (pep: PeptideItem) => {
    Alert.alert('Remove Compound', `Remove ${pep.name} from ${client.fullName}'s protocol?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => deleteClientPeptide(client.id, pep.id),
      },
    ]);
  };

  const handleSaveNote = () => {
    updateClient(client.id, { providerNote: noteDraft.trim() });
    hapticSuccess();
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 1800);
  };

  const handleSaveProfile = () => {
    if (!fullName.trim()) return;
    updateClient(client.id, {
      fullName: fullName.trim(),
      occupation: occupation.trim(),
      location: location.trim(),
      phone: phone.trim(),
      email: email.trim(),
      status,
    });
    hapticSuccess();
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 1800);
  };

  const handleConfirmDeleteClient = () => {
    Alert.alert(
      'Remove Client',
      `Permanently remove ${client.fullName} and their scheduled visits?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            deleteClient(client.id);
            onClose();
          },
        },
      ],
    );
  };

  const handlePreviewAsClient = () => {
    setActiveClientId(client.id);
    setRole('client');
    onClose();
    router.replace('/(client)');
  };

  return (
    <DetailSheet
      visible
      onClose={onClose}
      title={client.fullName}
      subtitle={`${client.occupation} · ${client.location}`}
    >
      <View className="gap-5 pb-3 pt-1">
        {/* Status strip + preview button */}
        <View className="flex-row items-center justify-between px-1">
          <Badge label={statusMeta.label} tone={statusMeta.tone} />
          <Pressable
            onPress={handlePreviewAsClient}
            accessibilityRole="button"
            accessibilityLabel={`Preview app as ${client.fullName}`}
            className="flex-row items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-2 active:bg-brand-100"
          >
            <Eye size={14} color={Palette.brand700} />
            <Text className="font-sans-semibold text-[13px] text-brand-800">Preview App</Text>
          </Pressable>
        </View>

        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { key: 'protocol', label: 'Protocol' },
            { key: 'care', label: 'Care & Visits' },
            { key: 'profile', label: 'Profile' },
          ]}
        />

        {/* ================================================================
            TAB 1: PROTOCOL (PEPTIDES + PROGRAMS + CLINICAL NOTE)
           ================================================================ */}
        {tab === 'protocol' ? (
          <View className="gap-5">
            {/* Active Peptides CRUD */}
            <View className="gap-2.5">
              <SectionHeader
                title={`Compounds (${client.activePeptides.length})`}
                actionLabel={peptideFormOpen ? 'Close' : '+ Add'}
                onActionPress={() => {
                  if (peptideFormOpen) {
                    setPeptideFormOpen(false);
                  } else {
                    openAddPeptide();
                  }
                }}
                className="mb-0"
              />

              {peptideFormOpen ? (
                <View className="gap-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
                  <Text className="font-sans-bold text-[14px] text-forest">
                    {editingPeptideId ? 'Edit Compound' : 'Add Compound to Protocol'}
                  </Text>

                  <TextInput
                    value={pepName}
                    onChangeText={setPepName}
                    placeholder="Compound name (e.g. BPC-157, NAD+, Semax)"
                    placeholderTextColor={Palette.inkMuted}
                    className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />

                  <View className="flex-row gap-2">
                    <TextInput
                      value={pepDosage}
                      onChangeText={setPepDosage}
                      placeholder="Dosage (250 mcg)"
                      placeholderTextColor={Palette.inkMuted}
                      className="flex-1 rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                    />
                    <TextInput
                      value={pepFreq}
                      onChangeText={setPepFreq}
                      placeholder="Frequency"
                      placeholderTextColor={Palette.inkMuted}
                      className="flex-1 rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                    />
                  </View>

                  <TextInput
                    value={pepTiming}
                    onChangeText={setPepTiming}
                    placeholder="Timing (e.g. Morning · Fasted)"
                    placeholderTextColor={Palette.inkMuted}
                    className="rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />

                  <View className="flex-row flex-wrap gap-1.5">
                    {ROUTES.map((r) => {
                      const active = pepRoute === r;
                      return (
                        <Pressable
                          key={r}
                          onPress={() => setPepRoute(r)}
                          className={cn(
                            'rounded-full border px-3 py-1.5',
                            active ? 'border-forest bg-forest' : 'border-border bg-white',
                          )}
                        >
                          <Text
                            className={cn(
                              'font-sans-semibold text-[12px]',
                              active ? 'text-white' : 'text-ink-secondary',
                            )}
                          >
                            {r}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <SegmentedControl
                    value={pepAdminBy}
                    onChange={setPepAdminBy}
                    options={[
                      { key: 'self', label: 'Self-Administered' },
                      { key: 'nurse', label: 'Mobile Nurse' },
                    ]}
                  />

                  <TextInput
                    value={pepInstructions}
                    onChangeText={setPepInstructions}
                    multiline
                    placeholder="Clinical dosing instructions…"
                    placeholderTextColor={Palette.inkMuted}
                    className="min-h-[64px] rounded-xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                  />

                  <View className="flex-row gap-2">
                    <View className="flex-1">
                      <Button
                        label="Cancel"
                        variant="outline"
                        size="sm"
                        fullWidth
                        onPress={() => setPeptideFormOpen(false)}
                      />
                    </View>
                    <View className="flex-1">
                      <Button
                        label={editingPeptideId ? 'Save Compound' : 'Add Compound'}
                        size="sm"
                        fullWidth
                        disabled={!pepName.trim()}
                        onPress={handleSavePeptide}
                      />
                    </View>
                  </View>
                </View>
              ) : null}

              {client.activePeptides.length === 0 ? (
                <View className="rounded-2xl border border-border bg-surface p-4">
                  <Text className="font-sans text-[14px] text-ink-secondary">
                    No active compounds yet. Add one above or paste a template below.
                  </Text>
                </View>
              ) : (
                <View className="gap-2.5">
                  {client.activePeptides.map((pep) => {
                    const isLow = pep.vialRemainingPct <= 30;
                    const isPaused = pep.status === 'paused';
                    return (
                      <View
                        key={pep.id}
                        className={cn(
                          'gap-3 rounded-2xl border p-3.5',
                          isPaused
                            ? 'border-border bg-surface/80'
                            : 'border-border/80 bg-white',
                        )}
                      >
                        <View className="flex-row items-start justify-between gap-2">
                          <View className="flex-1">
                            <View className="flex-row items-center gap-2">
                              <Text
                                className={cn(
                                  'font-sans-semibold text-[15px]',
                                  isPaused ? 'text-ink-muted' : 'text-ink',
                                )}
                              >
                                {pep.name}
                              </Text>
                              {isPaused ? <Badge label="Paused" tone="neutral" /> : null}
                            </View>
                            <Text className="mt-0.5 font-sans text-[13px] text-ink-secondary">
                              {pep.dosage} · {pep.frequency} ·{' '}
                              {pep.administeredBy === 'nurse' ? 'Nurse' : 'Self'}
                            </Text>
                          </View>
                          <Text
                            style={{ fontVariant: ['tabular-nums'] }}
                            className={cn(
                              'font-sans-bold text-[13px]',
                              isLow ? 'text-amber-800' : 'text-brand-700',
                            )}
                          >
                            {pep.vialRemainingPct}% vial
                          </Text>
                        </View>

                        {/* Compact quick actions row */}
                        <View className="flex-row flex-wrap items-center gap-2 border-t border-border/70 pt-2.5">
                          <Pressable
                            onPress={() => openEditPeptide(pep)}
                            className="flex-row items-center gap-1 rounded-full bg-stone px-3 py-1.5 active:bg-border"
                          >
                            <Edit3 size={12} color={Palette.ink} />
                            <Text className="font-sans-semibold text-[12px] text-ink">Edit</Text>
                          </Pressable>

                          <Pressable
                            onPress={() => {
                              hapticLight();
                              updateClientPeptide(client.id, pep.id, {
                                status: isPaused ? 'active' : 'paused',
                              });
                            }}
                            className="flex-row items-center gap-1 rounded-full bg-stone px-3 py-1.5 active:bg-border"
                          >
                            {isPaused ? (
                              <Play size={12} color={Palette.brand700} />
                            ) : (
                              <Pause size={12} color={Palette.inkSecondary} />
                            )}
                            <Text className="font-sans-semibold text-[12px] text-ink">
                              {isPaused ? 'Resume' : 'Pause'}
                            </Text>
                          </Pressable>

                          {pep.vialRemainingPct < 100 ? (
                            <Pressable
                              onPress={() => {
                                hapticSuccess();
                                refillClientPeptideVial(client.id, pep.id);
                              }}
                              className="flex-row items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 active:bg-brand-100"
                            >
                              <Droplets size={12} color={Palette.brand700} />
                              <Text className="font-sans-semibold text-[12px] text-brand-800">
                                Refill 100%
                              </Text>
                            </Pressable>
                          ) : null}

                          <Pressable
                            onPress={() => handleConfirmDeletePeptide(pep)}
                            className="ml-auto h-8 w-8 items-center justify-center rounded-full bg-rose-50 active:bg-rose-100"
                            accessibilityRole="button"
                            accessibilityLabel={`Delete ${pep.name}`}
                          >
                            <Trash2 size={13} color={Palette.roseText} />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Assigned Programs + 1-Tap Paste */}
            <View className="gap-2.5">
              <SectionHeader
                title={`Assigned Programs (${assignedPrograms.length})`}
                className="mb-0"
              />

              {assignedPrograms.length > 0 ? (
                <View className="flex-row flex-wrap gap-2">
                  {assignedPrograms.map((prog) => (
                    <View
                      key={prog.id}
                      className="flex-row items-center gap-2 rounded-full border border-brand-200 bg-brand-50 py-1.5 pl-3.5 pr-2"
                    >
                      <Text className="font-sans-semibold text-[13px] text-brand-900">
                        {prog.title}
                      </Text>
                      <Pressable
                        onPress={() => {
                          hapticLight();
                          unassignProgramFromClient(client.id, prog.id);
                        }}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={`Unassign ${prog.title}`}
                        className="h-6 w-6 items-center justify-center rounded-full bg-brand-100"
                      >
                        <X size={12} color={Palette.brand800} strokeWidth={2.5} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : (
                <Text className="px-1 font-sans text-[13px] text-ink-secondary">
                  No programs attached yet.
                </Text>
              )}

              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button
                    label={pasteDrawerOpen ? 'Hide Templates' : 'Paste Template'}
                    size="sm"
                    fullWidth
                    icon={<ClipboardPaste size={14} color="#FFFFFF" />}
                    onPress={() => setPasteDrawerOpen((v) => !v)}
                  />
                </View>
                <View className="flex-1">
                  <Button
                    label="Custom Plan"
                    variant="secondary"
                    size="sm"
                    fullWidth
                    icon={<Sparkles size={14} color={Palette.ink} />}
                    onPress={() => {
                      onClose();
                      onOpenCustomProgram(client.id);
                    }}
                  />
                </View>
              </View>

              {pasteDrawerOpen ? (
                <InsetGroup>
                  {availableTemplates.length === 0 ? (
                    <ListRow
                      title="All library templates attached"
                      subtitle="Create a custom plan or build a new template in Programs"
                    />
                  ) : (
                    availableTemplates.map((prog) => (
                      <ListRow
                        key={prog.id}
                        title={prog.title}
                        subtitle={prog.peptides.map((p) => `${p.name} (${p.dosage})`).join(' · ')}
                        onPress={() => {
                          assignProgramToClient(client.id, prog.id);
                          hapticSuccess();
                        }}
                        trailing={
                          <View className="rounded-full bg-forest px-3 py-1.5">
                            <Text className="font-sans-semibold text-[12px] text-white">Paste</Text>
                          </View>
                        }
                      />
                    ))
                  )}
                </InsetGroup>
              ) : null}
            </View>

            {/* Editable Clinical Note */}
            <View className="gap-2">
              <SectionHeader title="Clinical Note for Client" meta="Shown on client home" className="mb-0" />
              <TextInput
                value={noteDraft}
                onChangeText={setNoteDraft}
                multiline
                placeholder="Guidance, titration reminders, or follow-up notes…"
                placeholderTextColor={Palette.inkMuted}
                className="min-h-[82px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] leading-[21px] text-ink"
              />
              <Button
                label={noteSaved ? 'Note Synced to Client!' : 'Save Clinical Note'}
                variant={noteSaved ? 'secondary' : 'outline'}
                size="sm"
                fullWidth
                icon={noteSaved ? <Check size={15} color={Palette.brand700} /> : undefined}
                onPress={handleSaveNote}
              />
            </View>
          </View>
        ) : null}

        {/* ================================================================
            TAB 2: CARE & VISITS (ONBOARDING + SCHEDULED APPOINTMENTS)
           ================================================================ */}
        {tab === 'care' ? (
          <View className="gap-5">
            {/* Onboarding checklist control */}
            <View className="gap-2.5">
              <SectionHeader
                title="Onboarding Checklist"
                meta={`${onboardingDone}/${client.onboardingSteps.length} done`}
                className="mb-0"
              />
              <InsetGroup>
                {client.onboardingSteps.map((step) => (
                  <ListRow
                    key={step.id}
                    title={step.title}
                    dimmed={step.completed}
                    onPress={() => {
                      hapticLight();
                      toggleOnboardingStep(client.id, step.id);
                    }}
                    trailing={
                      <View
                        className={cn(
                          'h-6 w-6 items-center justify-center rounded-full border-[1.5px]',
                          step.completed
                            ? 'border-brand-600 bg-brand-600'
                            : 'border-border bg-surface',
                        )}
                      >
                        {step.completed ? (
                          <Check size={13} color="#FFFFFF" strokeWidth={2.8} />
                        ) : null}
                      </View>
                    }
                  />
                ))}
              </InsetGroup>

              {client.status !== 'active' ? (
                <Button
                  label="Complete Onboarding & Activate Client"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  icon={<CheckCircle2 size={15} color={Palette.brand700} />}
                  onPress={() => {
                    completeAllOnboardingSteps(client.id);
                    hapticSuccess();
                  }}
                />
              ) : null}
            </View>

            {/* Client visits */}
            <View className="gap-2.5">
              <SectionHeader
                title={`Visits (${clientVisits.length})`}
                actionLabel="+ Dispatch"
                onActionPress={() => {
                  onClose();
                  onScheduleVisit(client.id);
                }}
                className="mb-0"
              />

              {clientVisits.length === 0 ? (
                <View className="items-center gap-3 rounded-2xl border border-border bg-surface p-5">
                  <Text className="font-sans text-[14px] text-ink-secondary">
                    No visits scheduled for {client.fullName.split(' ')[0]} yet.
                  </Text>
                  <Button
                    label="Schedule Nurse or Video Visit"
                    size="sm"
                    icon={<Plus size={15} color="#FFFFFF" />}
                    onPress={() => {
                      onClose();
                      onScheduleVisit(client.id);
                    }}
                  />
                </View>
              ) : (
                <InsetGroup dividerInset={46}>
                  {clientVisits.map((appt) => (
                    <ListRow
                      key={appt.id}
                      title={appt.title}
                      subtitle={`${appt.dateLabel} · ${appt.timeSlot} · ${
                        appt.nurseName ?? 'Sir Larry · Video'
                      }`}
                      leading={<Calendar size={17} color={Palette.brand700} />}
                      showChevron
                      dimmed={appt.status === 'completed' || appt.status === 'cancelled'}
                      onPress={() => {
                        onClose();
                        onOpenVisit(appt.id);
                      }}
                    />
                  ))}
                </InsetGroup>
              )}
            </View>
          </View>
        ) : null}

        {/* ================================================================
            TAB 3: PROFILE & INTAKE (EDITABLE CONTACT + STATUS + DANGER ZONE)
           ================================================================ */}
        {tab === 'profile' ? (
          <View className="gap-5">
            <View className="gap-2">
              <SectionHeader title="Account Stage" className="mb-0" />
              <SegmentedControl
                value={status}
                onChange={setStatus}
                options={[
                  { key: 'pending_review', label: 'Pending' },
                  { key: 'approved_onboarding', label: 'Onboarding' },
                  { key: 'active', label: 'Active' },
                ]}
              />
            </View>

            <View className="gap-3">
              <SectionHeader title="Client Details" className="mb-0" />

              <View className="gap-1.5">
                <Text className="px-1 font-sans-semibold text-[12px] text-ink-secondary">
                  Full Name
                </Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="px-1 font-sans-semibold text-[12px] text-ink-secondary">
                  Occupation / Role
                </Text>
                <TextInput
                  value={occupation}
                  onChangeText={setOccupation}
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="gap-1.5">
                <Text className="px-1 font-sans-semibold text-[12px] text-ink-secondary">
                  Primary Location / Address
                </Text>
                <TextInput
                  value={location}
                  onChangeText={setLocation}
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
                />
              </View>

              <View className="flex-row gap-2.5">
                <View className="flex-1 gap-1.5">
                  <Text className="px-1 font-sans-semibold text-[12px] text-ink-secondary">
                    Email
                  </Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    className="rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                  />
                </View>
                <View className="flex-1 gap-1.5">
                  <Text className="px-1 font-sans-semibold text-[12px] text-ink-secondary">
                    Phone
                  </Text>
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    className="rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                  />
                </View>
              </View>

              <Button
                label={profileSaved ? 'Profile Updated!' : 'Save Profile Changes'}
                fullWidth
                size="sm"
                disabled={!fullName.trim()}
                onPress={handleSaveProfile}
              />
            </View>

            {/* Clinical Intake Summary */}
            <View className="gap-2">
              <SectionHeader title="Intake Record" meta={`Joined ${client.joinedAt}`} className="mb-0" />
              <InsetGroup>
                <ListRow
                  title="Primary Goals"
                  subtitle={client.intake.primaryGoals.join(' · ') || 'None specified'}
                />
                <ListRow
                  title="Allergies"
                  subtitle={client.intake.allergies || 'None reported'}
                  leading={
                    client.intake.allergies &&
                    !/^(none|none reported|n\/a)$/i.test(client.intake.allergies.trim()) ? (
                      <AlertTriangle size={16} color={Palette.amberText} />
                    ) : undefined
                  }
                />
                <ListRow
                  title="Current Medications"
                  subtitle={client.intake.currentMedications || 'None reported'}
                />
                <ListRow
                  title="Lifestyle & Schedule"
                  subtitle={client.intake.scheduleStyle || 'Not specified'}
                />
                <ListRow
                  title="Nurse Preference"
                  subtitle={
                    client.intake.preferHomeNurse
                      ? 'Requests home/office nurse visits'
                      : 'Self-administered preferred'
                  }
                />
              </InsetGroup>
            </View>

            <Button
              label="Remove Client"
              variant="danger"
              size="sm"
              fullWidth
              icon={<Trash2 size={15} color={Palette.roseText} />}
              onPress={handleConfirmDeleteClient}
            />
          </View>
        ) : null}
      </View>
    </DetailSheet>
  );
}
