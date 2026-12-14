import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Share2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, Share, Switch, Text, TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Palette } from '@/constants/palette';
import { buildQualificationShareUrl } from '@/engine/qualificationEngine';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { QualificationInvite, QualificationStatus } from '@/types/domain';
import { QUALIFICATION_CATEGORY_META } from '@/types/qualification';

interface AddClientSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreated?: (clientId: string) => void;
  initialMode?: 'invite_link' | 'direct_enroll';
  initialFlowId?: string;
}

const GOAL_OPTIONS = [
  'Executive Energy',
  'Deep Sleep',
  'Recovery & Joints',
  'Metabolic Reset',
  'Longevity',
];

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

function getRuntimeWebOrigin(): string | undefined {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return undefined;
}

export function AddClientSheet({
  visible,
  onClose,
  onCreated,
  initialMode = 'invite_link',
  initialFlowId,
}: AddClientSheetProps) {
  if (!visible) return null;
  return (
    <AddClientSheetContent
      onClose={onClose}
      onCreated={onCreated}
      initialMode={initialMode}
      initialFlowId={initialFlowId}
    />
  );
}

function AddClientSheetContent({
  onClose,
  onCreated,
  initialMode,
  initialFlowId,
}: {
  onClose: () => void;
  onCreated?: (clientId: string) => void;
  initialMode: 'invite_link' | 'direct_enroll';
  initialFlowId?: string;
}) {
  const router = useRouter();
  const {
    state,
    createClientByAdmin,
    assignProgramToClient,
    createQualificationInvite,
  } = useApp();

  const [mode, setMode] = useState<'invite_link' | 'direct_enroll'>(initialMode);

  // --- Invite Link Mode State ---
  const availableFlows = useMemo(
    () =>
      state.qualificationFlows.filter((f) => f.status !== 'archived'),
    [state.qualificationFlows],
  );
  const [selectedFlowId, setSelectedFlowId] = useState<string>(
    () =>
      initialFlowId ??
      availableFlows.find((f) => f.status === 'published')?.id ??
      availableFlows[0]?.id ??
      '',
  );
  const selectedFlow = useMemo(
    () => availableFlows.find((f) => f.id === selectedFlowId),
    [availableFlows, selectedFlowId],
  );
  const [inviteProgramId, setInviteProgramId] = useState<string | null>(
    () => selectedFlow?.defaultRecommendedProgramId ?? null,
  );
  const [prospectName, setProspectName] = useState('');
  const [prospectEmail, setProspectEmail] = useState('');
  const [prospectPhone, setProspectPhone] = useState('');
  const [personalNote, setPersonalNote] = useState(
    'Complete this private clinical qualification so I can review your goals and build your tailored protocol.',
  );
  const [generatedInvite, setGeneratedInvite] = useState<QualificationInvite | null>(null);
  const [copied, setCopied] = useState(false);

  // --- Direct Enroll Mode State ---
  const templates = useMemo(
    () => state.programs.filter((p) => p.kind !== 'custom'),
    [state.programs],
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [occupation, setOccupation] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<QualificationStatus>('approved_onboarding');
  const [selectedGoals, setSelectedGoals] = useState<string[]>(['Executive Energy']);
  const [preferHomeNurse, setPreferHomeNurse] = useState(true);
  const [starterProgramId, setStarterProgramId] = useState<string | null>(
    () => templates.find((p) => p.kind === 'basic_template')?.id ?? null,
  );

  const toggleGoal = (goal: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal],
    );
  };

  const handleSelectFlow = (flowId: string) => {
    setSelectedFlowId(flowId);
    const nextFlow = availableFlows.find((f) => f.id === flowId);
    setInviteProgramId(nextFlow?.defaultRecommendedProgramId ?? null);
  };

  const handleGenerateInvite = () => {
    if (!selectedFlowId) return;
    const created = createQualificationInvite({
      flowId: selectedFlowId,
      programId: inviteProgramId ?? undefined,
      recipientName: prospectName.trim() || undefined,
      recipientEmail: prospectEmail.trim() || undefined,
      recipientPhone: prospectPhone.trim() || undefined,
      personalNote: personalNote.trim() || undefined,
    });
    setGeneratedInvite(created);
    setCopied(false);
    hapticSuccess();
  };

  const shareUrl = generatedInvite
    ? buildQualificationShareUrl(generatedInvite.token, getRuntimeWebOrigin())
    : '';

  const handleCopyUrl = async () => {
    if (!shareUrl) return;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        await Share.share({
          message: shareUrl,
          url: shareUrl,
        });
      }
      setCopied(true);
      hapticSuccess();
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard/share dismissed
    }
  };

  const handleShareUrl = async () => {
    if (!generatedInvite || !shareUrl) return;
    const greeting = generatedInvite.recipientName
      ? `Hi ${generatedInvite.recipientName}, `
      : '';
    const flowLabel = selectedFlow?.title ?? 'NovaLife Qualification';
    try {
      await Share.share({
        message: `${greeting}you're invited to complete your private ${flowLabel} with Sir Larry's medical team at NovaLife: ${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleCreateDirect = () => {
    if (!fullName.trim()) return;
    const created = createClientByAdmin({
      fullName: fullName.trim(),
      email:
        email.trim() ||
        `${fullName.trim().toLowerCase().replace(/\s+/g, '.')}@novalife.client`,
      phone: phone.trim(),
      location: location.trim() || 'Metro Area',
      occupation: occupation.trim() || 'Private Client',
      status,
      intake: {
        inviteCode: 'DIRECT-ADMIN',
        primaryGoals: selectedGoals.length > 0 ? selectedGoals : ['Executive Energy'],
        scheduleStyle: 'Direct concierge enrollment',
        allergies: 'None reported',
        currentMedications: 'None reported',
        preferHomeNurse,
        notes: 'Added directly by Sir Larry via Admin Portal.',
      },
    });

    if (starterProgramId) {
      assignProgramToClient(created.id, starterProgramId);
    }

    hapticSuccess();
    onClose();
    onCreated?.(created.id);
  };

  return (
    <DetailSheet
      visible
      onClose={onClose}
      title="Add Client"
      subtitle={
        mode === 'invite_link'
          ? 'Send a tailored Hims/Hers-style qualification link to onboard prospects'
          : 'Enroll a private client directly with optional starter protocol'
      }
    >
      <View className="gap-4 pb-3 pt-1">
        <SegmentedControl<'invite_link' | 'direct_enroll'>
          value={mode}
          onChange={(next) => {
            setMode(next);
            setGeneratedInvite(null);
          }}
          options={[
            { key: 'invite_link', label: 'Qualification Link' },
            { key: 'direct_enroll', label: 'Direct Enroll' },
          ]}
        />

        {mode === 'invite_link' ? (
          generatedInvite ? (
            /* GENERATED SHAREABLE LINK VIEW */
            <View className="gap-4">
              <View className="gap-3 rounded-[24px] bg-forest p-5">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-1.5">
                    <Sparkles size={14} color={Palette.champagne} />
                    <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-brand-200">
                      Qualification Link Ready
                    </Text>
                  </View>
                  <View className="rounded-full bg-white/15 px-2.5 py-1">
                    <Text className="font-sans-bold text-[11px] text-white">
                      {generatedInvite.token}
                    </Text>
                  </View>
                </View>

                <Text className="font-serif text-[22px] leading-[28px] text-white">
                  {selectedFlow?.title ?? 'Client Qualification'}
                </Text>

                {generatedInvite.recipientName ? (
                  <Text className="font-sans text-[13px] text-brand-100">
                    Personalized for {generatedInvite.recipientName}
                    {generatedInvite.recipientEmail ? ` · ${generatedInvite.recipientEmail}` : ''}
                  </Text>
                ) : (
                  <Text className="font-sans text-[13px] text-white/80">
                    Anyone with this link can complete the assessment and land in your review queue.
                  </Text>
                )}

                <View className="rounded-2xl bg-white/10 px-3.5 py-3">
                  <Text selectable className="font-sans-semibold text-[13px] text-white">
                    {shareUrl}
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <Button
                    label="Share Link"
                    fullWidth
                    icon={<Share2 size={15} color="#FFFFFF" />}
                    onPress={handleShareUrl}
                  />
                </View>
                <View className="flex-1">
                  <Button
                    label={copied ? 'Copied!' : 'Copy Link'}
                    variant="secondary"
                    fullWidth
                    icon={
                      copied ? (
                        <Check size={15} color={Palette.brand700} />
                      ) : (
                        <Copy size={15} color={Palette.ink} />
                      )
                    }
                    onPress={handleCopyUrl}
                  />
                </View>
              </View>

              <Button
                label="Open & Test Link as Client"
                variant="outline"
                fullWidth
                icon={<ExternalLink size={15} color={Palette.forest} />}
                onPress={() => {
                  const tok = generatedInvite.token;
                  onClose();
                  router.push(`/qualify/${tok}`);
                }}
              />

              <Pressable
                onPress={() => {
                  setGeneratedInvite(null);
                  setProspectName('');
                  setProspectEmail('');
                  setProspectPhone('');
                }}
                className="items-center py-2"
              >
                <Text className="font-sans-semibold text-[13px] text-brand-700">
                  + Generate Another Qualification Link
                </Text>
              </Pressable>
            </View>
          ) : (
            /* CONFIGURE QUALIFICATION LINK VIEW */
            <View className="gap-4">
              <View className="gap-2">
                <SectionHeader
                  title="Choose Qualification Flow"
                  actionLabel="Customize Flows"
                  onActionPress={() => {
                    onClose();
                    router.push('/qualification-studio');
                  }}
                  className="mb-0"
                />

                <View className="gap-2">
                  {availableFlows.map((flow) => {
                    const selected = selectedFlowId === flow.id;
                    return (
                      <Pressable
                        key={flow.id}
                        onPress={() => handleSelectFlow(flow.id)}
                        className={cn(
                          'gap-2 rounded-2xl border p-3.5',
                          selected ? 'border-forest bg-brand-50' : 'border-border bg-white',
                        )}
                      >
                        <View className="flex-row items-start justify-between gap-2">
                          <View className="flex-1 gap-0.5">
                            <View className="flex-row items-center gap-2">
                              <Text className="font-sans-bold text-[14px] text-ink">
                                {flow.title}
                              </Text>
                              {flow.status === 'draft' ? <Badge label="Draft" tone="amber" /> : null}
                            </View>
                            <Text numberOfLines={2} className="font-sans text-[12px] text-ink-secondary">
                              {flow.subtitle}
                            </Text>
                          </View>
                          {selected ? (
                            <View className="h-6 w-6 items-center justify-center rounded-full bg-forest">
                              <Check size={13} color="#FFFFFF" strokeWidth={3} />
                            </View>
                          ) : null}
                        </View>

                        <View className="flex-row flex-wrap items-center gap-1.5">
                          <View className="flex-row items-center gap-1 rounded-full bg-white px-2.5 py-0.5">
                            <Clock size={11} color={Palette.inkMuted} />
                            <Text className="font-sans-medium text-[11px] text-ink-secondary">
                              ~{flow.estimatedMinutes} min · {flow.steps.length} steps
                            </Text>
                          </View>
                          <View className="rounded-full bg-white px-2.5 py-0.5">
                            <Text className="font-sans-medium text-[11px] text-brand-800">
                              {QUALIFICATION_CATEGORY_META[flow.category]?.shortLabel ?? 'Custom'}
                            </Text>
                          </View>
                          {flow.linkedMedications.slice(0, 2).map((med) => (
                            <View key={med} className="rounded-full bg-stone px-2 py-0.5">
                              <Text className="font-sans text-[10px] text-ink-secondary">{med}</Text>
                            </View>
                          ))}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Optional Pre-fill Prospect Details */}
              <View className="gap-2.5">
                <SectionHeader
                  title="Personalize for Prospect"
                  meta="Optional"
                  className="mb-0"
                />
                <TextInput
                  value={prospectName}
                  onChangeText={setProspectName}
                  placeholder="Client Name (optional — leave blank for reusable link)"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[14px] text-ink"
                />
                <View className="flex-row gap-2.5">
                  <TextInput
                    value={prospectEmail}
                    onChangeText={setProspectEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="Email (optional)"
                    placeholderTextColor={Palette.inkMuted}
                    className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                  />
                  <TextInput
                    value={prospectPhone}
                    onChangeText={setProspectPhone}
                    keyboardType="phone-pad"
                    placeholder="Phone (optional)"
                    placeholderTextColor={Palette.inkMuted}
                    className="flex-1 rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                  />
                </View>
              </View>

              {/* Optional Target Program */}
              <View className="gap-2">
                <SectionHeader title="Suggested Program Match" meta="Optional" className="mb-0" />
                <View className="flex-row flex-wrap gap-2">
                  <Pressable
                    onPress={() => setInviteProgramId(null)}
                    className={cn(
                      'rounded-full border px-3 py-1.5',
                      inviteProgramId === null
                        ? 'border-forest bg-forest'
                        : 'border-border bg-white',
                    )}
                  >
                    <Text
                      className={cn(
                        'font-sans-semibold text-[12px]',
                        inviteProgramId === null ? 'text-white' : 'text-ink-secondary',
                      )}
                    >
                      Auto-Match from Answers
                    </Text>
                  </Pressable>
                  {templates.slice(0, 4).map((prog) => {
                    const active = inviteProgramId === prog.id;
                    return (
                      <Pressable
                        key={prog.id}
                        onPress={() => setInviteProgramId(prog.id)}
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
                          {prog.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Personal greeting note shown on welcome screen */}
              <View className="gap-1.5">
                <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                  Personal Welcome Note (Shown on Client Screen)
                </Text>
                <TextInput
                  value={personalNote}
                  onChangeText={setPersonalNote}
                  multiline
                  placeholder="Optional welcome message from Sir Larry…"
                  placeholderTextColor={Palette.inkMuted}
                  className="min-h-[68px] rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[13px] text-ink"
                />
              </View>

              <Button
                label="Generate Qualification Link"
                fullWidth
                disabled={!selectedFlowId}
                icon={<Link2 size={16} color="#FFFFFF" />}
                onPress={handleGenerateInvite}
              />

              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/qualification-studio');
                }}
                className="flex-row items-center justify-center gap-1.5 py-1.5"
              >
                <SlidersHorizontal size={13} color={Palette.brand700} />
                <Text className="font-sans-semibold text-[13px] text-brand-700">
                  Build or Customize Qualification Flows
                </Text>
              </Pressable>
            </View>
          )
        ) : (
          /* DIRECT ENROLLMENT FORM (EXISTING WORKFLOW PRESERVED) */
          <View className="gap-4">
            <View className="gap-1.5">
              <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                Full Name *
              </Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g. Sophia Laurent"
                placeholderTextColor={Palette.inkMuted}
                className="rounded-2xl border border-border bg-surface px-4 py-3 font-sans text-[15px] text-ink"
              />
            </View>

            <View className="flex-row gap-2.5">
              <View className="flex-1 gap-1.5">
                <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">Email</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="name@company.com"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                />
              </View>
              <View className="flex-1 gap-1.5">
                <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">Phone</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder="+1 (415) 555-..."
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </View>

            <View className="flex-row gap-2.5">
              <View className="flex-1 gap-1.5">
                <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                  Occupation
                </Text>
                <TextInput
                  value={occupation}
                  onChangeText={setOccupation}
                  placeholder="Founder / Executive"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                />
              </View>
              <View className="flex-1 gap-1.5">
                <Text className="px-1 font-sans-semibold text-[13px] text-ink-secondary">
                  Location
                </Text>
                <TextInput
                  value={location}
                  onChangeText={setLocation}
                  placeholder="Home / office area"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-2xl border border-border bg-surface px-3.5 py-3 font-sans text-[14px] text-ink"
                />
              </View>
            </View>

            <View className="gap-2">
              <SectionHeader title="Initial Stage" className="mb-0" />
              <SegmentedControl
                value={status}
                onChange={setStatus}
                options={[
                  { key: 'approved_onboarding', label: 'Onboarding' },
                  { key: 'active', label: 'Active Now' },
                  { key: 'pending_review', label: 'Pending' },
                ]}
              />
            </View>

            <View className="gap-2">
              <SectionHeader title="Primary Goals" className="mb-0" />
              <View className="flex-row flex-wrap gap-2">
                {GOAL_OPTIONS.map((goal) => {
                  const active = selectedGoals.includes(goal);
                  return (
                    <Pressable
                      key={goal}
                      onPress={() => toggleGoal(goal)}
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
                        {goal}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="gap-2">
              <SectionHeader title="Starter Protocol" meta="Optional" className="mb-0" />
              <View className="gap-2">
                <Pressable
                  onPress={() => setStarterProgramId(null)}
                  className={cn(
                    'flex-row items-center justify-between rounded-2xl border px-3.5 py-2.5',
                    starterProgramId === null
                      ? 'border-forest bg-brand-50'
                      : 'border-border bg-white',
                  )}
                >
                  <Text className="font-sans-semibold text-[13px] text-ink">None for now</Text>
                  {starterProgramId === null ? <Check size={16} color={Palette.forest} /> : null}
                </Pressable>
                {templates.slice(0, 4).map((prog) => {
                  const selected = starterProgramId === prog.id;
                  return (
                    <Pressable
                      key={prog.id}
                      onPress={() => setStarterProgramId(prog.id)}
                      className={cn(
                        'flex-row items-center justify-between rounded-2xl border px-3.5 py-2.5',
                        selected ? 'border-forest bg-brand-50' : 'border-border bg-white',
                      )}
                    >
                      <View className="flex-1 pr-2">
                        <Text className="font-sans-semibold text-[13px] text-ink">
                          {prog.title}
                        </Text>
                        <Text numberOfLines={1} className="font-sans text-[12px] text-ink-secondary">
                          {prog.peptides.map((p) => p.name).join(' · ')}
                        </Text>
                      </View>
                      {selected ? <Check size={16} color={Palette.forest} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="flex-row items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3">
              <Text className="font-sans-semibold text-[14px] text-ink">
                Prefers Mobile Home Nurse
              </Text>
              <Switch
                value={preferHomeNurse}
                onValueChange={setPreferHomeNurse}
                trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                thumbColor="#FFFFFF"
              />
            </View>

            <Button
              label="Enroll Client"
              fullWidth
              disabled={!fullName.trim()}
              onPress={handleCreateDirect}
            />
          </View>
        )}
      </View>
    </DetailSheet>
  );
}
