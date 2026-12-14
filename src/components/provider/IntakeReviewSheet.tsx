import * as Haptics from 'expo-haptics';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Pill,
  ShieldAlert,
  Stethoscope,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Palette } from '@/constants/palette';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { ClientProfile } from '@/types/domain';

interface IntakeReviewSheetProps {
  clientId: string | null;
  onClose: () => void;
}

export function IntakeReviewSheet({ clientId, onClose }: IntakeReviewSheetProps) {
  const { state } = useApp();
  const client = state.clients.find((c) => c.id === clientId);
  if (!client) return null;
  return <IntakeReviewSheetContent key={client.id} client={client} onClose={onClose} />;
}

function IntakeReviewSheetContent({
  client,
  onClose,
}: {
  client: ClientProfile;
  onClose: () => void;
}) {
  const { state, approveClientQualification, deleteClient } = useApp();

  const structured = client.intake.structuredQualification;

  const starterPrograms = useMemo(
    () => state.programs.filter((p) => p.kind !== 'custom'),
    [state.programs],
  );

  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(() => {
    if (
      structured?.recommendedProgramId &&
      starterPrograms.some((p) => p.id === structured.recommendedProgramId)
    ) {
      return structured.recommendedProgramId;
    }
    return starterPrograms.find((p) => p.kind === 'basic_template')?.id ?? null;
  });

  const [welcomeNote, setWelcomeNote] = useState(
    () =>
      `Welcome ${client.fullName.split(' ')[0]}! Approved by Sir Larry — complete your onboarding checklist and book your kickoff session.`,
  );

  const hasAllergyFlag =
    client.intake.allergies.trim().length > 0 &&
    !/^(none|none reported|n\/a)$/i.test(client.intake.allergies.trim());

  const disqualifyFlags = (structured?.clinicalFlags ?? []).filter(
    (f) => f.severity === 'disqualify',
  );
  const reviewFlags = (structured?.clinicalFlags ?? []).filter((f) => f.severity === 'review');

  const handleApprove = () => {
    approveClientQualification(client.id, {
      programId: selectedProgramId,
      providerNote: welcomeNote.trim(),
    });
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    onClose();
  };

  const handleDecline = () => {
    Alert.alert(
      'Decline & Remove Applicant',
      `Remove ${client.fullName}'s intake submission? This cannot be undone.`,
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

  return (
    <DetailSheet
      visible
      onClose={onClose}
      title={client.fullName}
      subtitle={`${client.occupation} · ${client.location}`}
    >
      <View className="gap-5 pb-3 pt-1">
        {/* Flow & Eligibility badges */}
        <View className="flex-row flex-wrap items-center gap-1.5">
          {structured ? (
            <>
              <Badge label={structured.flowTitle} tone="dark" />
              <Badge
                label={
                  structured.eligibilityResult === 'ineligible'
                    ? 'Contraindication Flagged'
                    : structured.eligibilityResult === 'needs_review'
                      ? 'Needs Clinician Review'
                      : 'Pre-Qualified'
                }
                tone={
                  structured.eligibilityResult === 'ineligible'
                    ? 'rose'
                    : structured.eligibilityResult === 'needs_review'
                      ? 'amber'
                      : 'green'
                }
              />
            </>
          ) : (
            <Badge label={`Invite: ${client.intake.inviteCode}`} tone="dark" />
          )}
          {client.intake.primaryGoals.slice(0, 3).map((goal) => (
            <Badge key={goal} label={goal} tone="green" />
          ))}
        </View>

        {/* Contraindication / Clinical Safety Flags */}
        {disqualifyFlags.length > 0 ? (
          <View className="gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <View className="flex-row items-center gap-2">
              <ShieldAlert size={17} color={Palette.roseText} />
              <Text className="font-sans-bold text-[13px] text-rose-900">
                Clinical Contraindication Alert ({disqualifyFlags.length})
              </Text>
            </View>
            {disqualifyFlags.map((flag, idx) => (
              <Text key={`${flag.stepId}-${idx}`} className="font-sans text-[13px] leading-[19px] text-rose-900">
                • {flag.reason}
              </Text>
            ))}
          </View>
        ) : null}

        {reviewFlags.length > 0 ? (
          <View className="gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <View className="flex-row items-center gap-2">
              <AlertTriangle size={17} color={Palette.amberText} />
              <Text className="font-sans-bold text-[13px] text-amber-900">
                Clinician Review Notes ({reviewFlags.length})
              </Text>
            </View>
            {reviewFlags.map((flag, idx) => (
              <Text key={`${flag.stepId}-${idx}`} className="font-sans text-[13px] leading-[19px] text-amber-900">
                • {flag.reason}
              </Text>
            ))}
          </View>
        ) : null}

        {/* Biometrics Snapshot if captured */}
        {structured?.biometrics ? (
          <View className="flex-row items-center justify-between rounded-2xl border border-brand-200 bg-brand-50 p-4">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-forest">
                <Activity size={18} color="#FFFFFF" />
              </View>
              <View>
                <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.7px] text-brand-800">
                  Biometrics & BMI
                </Text>
                <Text className="font-serif text-[20px] text-forest">
                  BMI {structured.biometrics.bmi.toFixed(1)}{' '}
                  <Text className="font-sans text-[13px] text-ink-secondary">
                    · {structured.biometrics.bmiCategory}
                  </Text>
                </Text>
                <Text className="font-sans text-[12px] text-ink-secondary">
                  {Math.round(structured.biometrics.heightCm)} cm ·{' '}
                  {Math.round(structured.biometrics.weightKg)} kg
                  {structured.biometrics.targetWeightKg
                    ? ` → Goal ${Math.round(structured.biometrics.targetWeightKg)} kg`
                    : ''}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Allergy flag if relevant */}
        {hasAllergyFlag ? (
          <View className="flex-row items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <AlertTriangle size={17} color={Palette.amberText} />
            <View className="flex-1">
              <Text className="font-sans-bold text-[13px] text-amber-900">
                Reported Allergies
              </Text>
              <Text className="mt-0.5 font-sans text-[14px] text-amber-900">
                {client.intake.allergies}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Structured Qualification Q&A Summary (if submitted via customizable flow) */}
        {structured && structured.answeredSummary.length > 0 ? (
          <View className="gap-2">
            <SectionHeader
              title="Qualification Responses"
              meta={`${structured.answeredSummary.length} answers`}
              className="mb-0"
            />
            <InsetGroup dividerInset={16}>
              {structured.answeredSummary.map((item) => (
                <View key={item.stepId} className="gap-1 px-4 py-3">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.6px] text-ink-muted">
                      {item.section || 'Response'}
                    </Text>
                    {item.flagged ? (
                      <Badge
                        label={item.flagged === 'disqualify' ? 'Contraindication' : 'Review'}
                        tone={item.flagged === 'disqualify' ? 'rose' : 'amber'}
                      />
                    ) : null}
                  </View>
                  <Text className="font-sans-medium text-[13px] text-ink-secondary">
                    {item.question}
                  </Text>
                  <Text className="font-sans-semibold text-[14px] text-ink">
                    {item.displayValue}
                  </Text>
                </View>
              ))}
            </InsetGroup>
          </View>
        ) : (
          /* Fallback legacy intake summary */
          <InsetGroup dividerInset={46}>
            <ListRow
              title="Schedule & Lifestyle"
              subtitle={client.intake.scheduleStyle || 'Not specified'}
              leading={<MapPin size={17} color={Palette.inkMuted} />}
            />
            <ListRow
              title="Current Medications"
              subtitle={client.intake.currentMedications || 'None reported'}
              leading={<Pill size={17} color={Palette.inkMuted} />}
            />
            <ListRow
              title="Allergies"
              subtitle={client.intake.allergies || 'None reported'}
              leading={
                <AlertTriangle
                  size={17}
                  color={hasAllergyFlag ? Palette.amberText : Palette.inkMuted}
                />
              }
            />
            <ListRow
              title="Nurse Support Preference"
              subtitle={
                client.intake.preferHomeNurse
                  ? 'Prefers home / office mobile nurse visits'
                  : 'Comfortable with self-administration'
              }
              leading={<Stethoscope size={17} color={Palette.brand700} />}
            />
          </InsetGroup>
        )}

        {structured ? (
          <InsetGroup dividerInset={46}>
            <ListRow
              title="Nurse Support Preference"
              subtitle={
                client.intake.preferHomeNurse
                  ? 'Requests mobile home / office nurse visits'
                  : 'Comfortable with self-administration'
              }
              leading={<Stethoscope size={17} color={Palette.brand700} />}
            />
            <ListRow
              title="Invite Code & Submitted"
              subtitle={`${client.intake.inviteCode} · ${client.intake.submittedAt}`}
              leading={<ClipboardList size={17} color={Palette.inkMuted} />}
            />
          </InsetGroup>
        ) : null}

        {client.intake.notes ? (
          <View className="gap-1 rounded-2xl bg-surface p-4">
            <Text className="font-sans-semibold text-[13px] text-ink-secondary">
              Applicant Notes
            </Text>
            <Text className="font-sans text-[14px] leading-[21px] text-ink">
              “{client.intake.notes}”
            </Text>
          </View>
        ) : null}

        {/* Choose starter template */}
        <View className="gap-2">
          <SectionHeader
            title="Attach Starter Protocol"
            meta={structured?.recommendedProgramId ? 'Suggested pre-selected' : 'Optional'}
            className="mb-0"
          />
          <View className="gap-2">
            <Pressable
              onPress={() => setSelectedProgramId(null)}
              className={cn(
                'flex-row items-center justify-between rounded-2xl border px-4 py-3',
                selectedProgramId === null
                  ? 'border-forest bg-brand-50'
                  : 'border-border bg-white',
              )}
            >
              <View className="flex-1 pr-3">
                <Text className="font-sans-semibold text-[14px] text-ink">
                  Approve Without Template
                </Text>
                <Text className="font-sans text-[12px] text-ink-secondary">
                  Unlock onboarding now, attach peptides later
                </Text>
              </View>
              {selectedProgramId === null ? <Check size={17} color={Palette.forest} /> : null}
            </Pressable>

            {starterPrograms.map((prog) => {
              const selected = selectedProgramId === prog.id;
              const isSuggested = structured?.recommendedProgramId === prog.id;
              return (
                <Pressable
                  key={prog.id}
                  onPress={() => setSelectedProgramId(prog.id)}
                  className={cn(
                    'flex-row items-center justify-between rounded-2xl border px-4 py-3',
                    selected ? 'border-forest bg-brand-50' : 'border-border bg-white',
                  )}
                >
                  <View className="flex-1 pr-3">
                    <View className="flex-row items-center gap-2">
                      <Text className="font-sans-semibold text-[14px] text-ink">
                        {prog.title}
                      </Text>
                      {isSuggested ? <Badge label="Matched" tone="green" /> : null}
                    </View>
                    <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
                      {prog.peptides.map((p) => `${p.name} (${p.dosage})`).join(' · ')}
                    </Text>
                  </View>
                  {selected ? <Check size={17} color={Palette.forest} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Clinical welcome note */}
        <View className="gap-1.5">
          <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
            Clinical Welcome Note (Visible to Client)
          </Text>
          <TextInput
            value={welcomeNote}
            onChangeText={setWelcomeNote}
            multiline
            placeholder="Personal welcome & first-week guidance…"
            placeholderTextColor={Palette.inkMuted}
            className="min-h-[76px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
          />
        </View>

        <View className="gap-2.5 pt-1">
          <Button
            label="Approve & Unlock Onboarding"
            fullWidth
            icon={<CheckCircle2 size={17} color="#FFFFFF" />}
            onPress={handleApprove}
          />
          <Button
            label="Decline & Remove Applicant"
            variant="danger"
            fullWidth
            size="sm"
            icon={<Trash2 size={15} color={Palette.roseText} />}
            onPress={handleDecline}
          />
        </View>
      </View>
    </DetailSheet>
  );
}
