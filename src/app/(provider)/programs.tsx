import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  Check,
  ChevronRight,
  Copy,
  Edit3,
  Layers,
  Link2,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Syringe,
  Trash2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProgramEditorSheet } from '@/components/provider/ProgramEditorSheet';
import { SearchInput } from '@/components/provider/SearchInput';
import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { ResponsiveContainer, ResponsiveGrid } from '@/components/ui/ResponsiveContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TodayHeader } from '@/components/ui/TodayHeader';
import { Palette } from '@/constants/palette';
import { resolveProgramTabs } from '@/engine/programEngine';
import { useResponsive } from '@/hooks/useResponsive';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type { ProgramKind, ProgramTemplate } from '@/types/domain';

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

export default function ProviderProgramsScreen() {
  const router = useRouter();
  const {
    state,
    assignProgramToClient,
    unassignProgramFromClient,
    updateProgramTemplate,
    duplicateProgramTemplate,
    deleteProgramTemplate,
  } = useApp();
  const { tabBarBottomClearance } = useResponsive();

  const [segment, setSegment] = useState<ProgramKind>('open_lifestyle');
  const [search, setSearch] = useState('');
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<ProgramTemplate | null>(null);

  const counts = useMemo(
    () => ({
      basic_template: state.programs.filter((p) => p.kind === 'basic_template').length,
      open_lifestyle: state.programs.filter((p) => p.kind === 'open_lifestyle').length,
      custom: state.programs.filter((p) => p.kind === 'custom').length,
    }),
    [state.programs],
  );

  const visiblePrograms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.programs.filter((prog) => {
      if (prog.kind !== segment) return false;
      if (!q) return true;
      return (
        prog.title.toLowerCase().includes(q) ||
        prog.subtitle.toLowerCase().includes(q) ||
        prog.targetAudience.toLowerCase().includes(q) ||
        prog.peptides.some((p) => p.name.toLowerCase().includes(q))
      );
    });
  }, [state.programs, segment, search]);

  const selectedProgram = useMemo(
    () => state.programs.find((p) => p.id === selectedProgramId) ?? null,
    [state.programs, selectedProgramId],
  );

  const assignableClients = useMemo(
    () => state.clients.filter((c) => c.status !== 'pending_review'),
    [state.clients],
  );

  const openCreateNew = () => {
    setEditingProgram(null);
    setEditorOpen(true);
  };

  const openEdit = (prog: ProgramTemplate) => {
    setSelectedProgramId(null);
    setEditingProgram(prog);
    setEditorOpen(true);
  };

  const handleDuplicate = (prog: ProgramTemplate) => {
    const copy = duplicateProgramTemplate(prog.id);
    hapticSuccess();
    setSelectedProgramId(null);
    if (copy) {
      setSegment(copy.kind);
    }
  };

  const confirmDelete = (prog: ProgramTemplate) => {
    Alert.alert(
      'Delete Program',
      `Remove "${prog.title}" from your program library? Clients keep their active peptides.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteProgramTemplate(prog.id);
            setSelectedProgramId(null);
          },
        },
      ],
    );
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
          eyebrow={`${state.programs.length} total protocols`}
          title="Programs"
          containerVariant="wide"
          rightAction={
            <Pressable
              onPress={openCreateNew}
              accessibilityRole="button"
              accessibilityLabel="Create new program"
              className="h-11 flex-row items-center gap-1.5 rounded-full bg-forest px-4 active:bg-forest-soft"
            >
              <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
              <Text className="font-sans-semibold text-[14px] text-white">New</Text>
            </Pressable>
          }
        />

        <ResponsiveContainer variant="wide" style={{ gap: 16, paddingTop: 4 }}>
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search programs, compounds, or audience…"
          />

          <SegmentedControl<ProgramKind>
            value={segment}
            onChange={setSegment}
            options={[
              { key: 'basic_template', label: `Templates (${counts.basic_template})` },
              { key: 'open_lifestyle', label: `Lifestyle (${counts.open_lifestyle})` },
              { key: 'custom', label: `Custom (${counts.custom})` },
            ]}
          />

          {visiblePrograms.length === 0 ? (
            <View
              style={CARD_SHADOW}
              className="mt-2 items-center gap-3 rounded-[24px] border border-border/70 bg-white px-6 py-10"
            >
              <View className="h-12 w-12 items-center justify-center rounded-full bg-stone">
                <Layers size={22} color={Palette.forest} />
              </View>
              <Text className="font-serif text-[22px] text-ink">
                {search.trim() ? 'No matching programs' : 'Nothing here yet'}
              </Text>
              <Text className="text-center font-sans text-[14px] leading-[21px] text-ink-secondary">
                {segment === 'custom'
                  ? 'Custom plans created for individual clients appear here.'
                  : 'Build once with multiple compounds & kit items, then assign in one tap.'}
              </Text>
              {segment !== 'custom' ? (
                <View className="pt-1">
                  <Button label="Create Program" size="sm" onPress={openCreateNew} />
                </View>
              ) : null}
            </View>
          ) : (
            <View className="pt-1">
              <ResponsiveGrid columns={2} gap={14}>
                {visiblePrograms.map((prog, index) => {
                const enrolledCount = state.clients.filter((c) =>
                  c.assignedProgramIds.includes(prog.id),
                ).length;
                const featured = index === 0 && !search.trim();
                const latestVer =
                  state.programVersions.find((v) => v.id === prog.latestVersionId) ??
                  state.programVersions.find((v) => v.programId === prog.id && v.status === 'published');
                const hasDraft = state.programVersions.some(
                  (v) => v.programId === prog.id && v.status === 'draft',
                );

                return (
                  <Pressable
                    key={prog.id}
                    onPress={() => setSelectedProgramId(prog.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Manage program ${prog.title}`}
                    style={featured ? undefined : CARD_SHADOW}
                    className={cn(
                      'gap-3.5 rounded-[24px] p-5',
                      featured
                        ? 'bg-forest active:bg-forest-soft'
                        : 'border border-border/80 bg-white active:bg-stone/40',
                    )}
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px] uppercase tracking-[0.8px]',
                          featured ? 'text-brand-200' : 'text-brand-700',
                        )}
                      >
                        {prog.durationWeeks} {prog.durationWeeks === 1 ? 'Week' : 'Weeks'}
                        {latestVer ? ` · v${latestVer.versionNumber}` : ''}
                        {hasDraft ? ' · Draft Open' : ''}
                        {prog.includesNurseSupport ? ' · RN' : ''}
                        {prog.requiresQualification ? ' · Qualification' : ''}
                      </Text>

                      <View
                        className={cn(
                          'rounded-full px-3 py-1',
                          featured ? 'bg-white/15' : 'bg-brand-50',
                        )}
                      >
                        <Text
                          style={{ fontVariant: ['tabular-nums'] }}
                          className={cn(
                            'font-sans-semibold text-[12px]',
                            featured ? 'text-brand-100' : 'text-brand-800',
                          )}
                        >
                          {enrolledCount} enrolled
                        </Text>
                      </View>
                    </View>

                    <View className="gap-1">
                      <Text
                        numberOfLines={2}
                        className={cn(
                          'font-serif-medium text-[21px] leading-[27px]',
                          featured ? 'text-white' : 'text-ink',
                        )}
                      >
                        {prog.title}
                      </Text>
                      <Text
                        numberOfLines={2}
                        className={cn(
                          'font-sans text-[14px] leading-[20px]',
                          featured ? 'text-white/85' : 'text-ink-secondary',
                        )}
                      >
                        {prog.subtitle}
                      </Text>
                    </View>

                    <View className="flex-row flex-wrap gap-1.5">
                      {prog.peptides.map((pep) => (
                        <View
                          key={pep.name}
                          className={cn(
                            'flex-row items-center gap-1 rounded-full px-2.5 py-1',
                            featured ? 'bg-white/12' : 'bg-surface',
                          )}
                        >
                          <Syringe size={11} color={featured ? '#C2E3D0' : Palette.brand700} />
                          <Text
                            className={cn(
                              'font-sans-semibold text-[12px]',
                              featured ? 'text-white' : 'text-ink',
                            )}
                          >
                            {pep.name}
                          </Text>
                        </View>
                      ))}
                    </View>

                    <View
                      className={cn(
                        'flex-row items-center justify-between border-t pt-3',
                        featured ? 'border-white/15' : 'border-border/80',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-medium text-[13px]',
                          featured ? 'text-white/80' : 'text-ink-secondary',
                        )}
                      >
                        {latestVer
                          ? `${resolveProgramTabs(latestVer).length} custom tabs · ${latestVer.blocks.length} flow blocks`
                          : `${prog.peptides.length} compounds · ${prog.products.length} kit items`}
                      </Text>
                      <View className="flex-row items-center gap-0.5">
                        <Text
                          className={cn(
                            'font-sans-semibold text-[13px]',
                            featured ? 'text-brand-200' : 'text-brand-700',
                          )}
                        >
                          Manage
                        </Text>
                        <ChevronRight size={15} color={featured ? '#C2E3D0' : Palette.brand700} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
              </ResponsiveGrid>
            </View>
          )}
        </ResponsiveContainer>
      </ScrollView>

      {/* PROGRAM MANAGE & ASSIGN SHEET */}
      <DetailSheet
        visible={Boolean(selectedProgram)}
        onClose={() => setSelectedProgramId(null)}
        title={selectedProgram?.title ?? ''}
        subtitle={
          selectedProgram
            ? `${selectedProgram.durationWeeks} weeks · ${selectedProgram.targetAudience}`
            : undefined
        }
      >
        {selectedProgram ? (
          <View className="gap-5 pb-3 pt-1">
            <Text className="font-sans text-[15px] leading-[22px] text-ink">
              {selectedProgram.summary}
            </Text>

            {/* Explore Enrollment Qualification Requirement Toggle */}
            <View className="gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5">
              <View className="flex-row items-center justify-between">
                <View className="flex-1 flex-row items-center gap-3 pr-3">
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-100">
                    <ShieldCheck size={16} color={Palette.brand800} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-sans-semibold text-[14px] text-ink">
                      Require Qualification to Join
                    </Text>
                    <Text className="font-sans text-[12px] text-ink-secondary">
                      {selectedProgram.requiresQualification
                        ? 'Clients must pass screening before joining from Explore'
                        : 'Clients can activate directly from Explore'}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={Boolean(selectedProgram.requiresQualification)}
                  onValueChange={(next) => {
                    hapticSuccess();
                    updateProgramTemplate(selectedProgram.id, {
                      requiresQualification: next,
                      qualificationFlowId: next
                        ? selectedProgram.qualificationFlowId ?? null
                        : null,
                    });
                  }}
                  trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {selectedProgram.requiresQualification ? (
                <View className="gap-1.5 border-t border-border/70 pt-2.5">
                  <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.6px] text-ink-muted">
                    Required Qualification Flow
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    <Pressable
                      onPress={() => {
                        hapticSuccess();
                        updateProgramTemplate(selectedProgram.id, {
                          qualificationFlowId: null,
                        });
                      }}
                      className={cn(
                        'rounded-full border px-3 py-1.5',
                        !selectedProgram.qualificationFlowId
                          ? 'border-forest bg-forest'
                          : 'border-border bg-white active:bg-surface',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-semibold text-[12px]',
                          !selectedProgram.qualificationFlowId
                            ? 'text-white'
                            : 'text-ink-secondary',
                        )}
                      >
                        Auto-match
                      </Text>
                    </Pressable>
                    {state.qualificationFlows
                      .filter((f) => f.status !== 'archived')
                      .map((flow) => {
                        const active = selectedProgram.qualificationFlowId === flow.id;
                        return (
                          <Pressable
                            key={flow.id}
                            onPress={() => {
                              hapticSuccess();
                              updateProgramTemplate(selectedProgram.id, {
                                qualificationFlowId: flow.id,
                              });
                            }}
                            className={cn(
                              'rounded-full border px-3 py-1.5',
                              active
                                ? 'border-forest bg-forest'
                                : 'border-border bg-white active:bg-surface',
                            )}
                          >
                            <Text
                              className={cn(
                                'font-sans-semibold text-[12px]',
                                active ? 'text-white' : 'text-ink-secondary',
                              )}
                            >
                              {flow.title}
                            </Text>
                          </Pressable>
                        );
                      })}
                  </ScrollView>
                </View>
              ) : null}
            </View>

            {/* Open Full Composable Program Studio */}
            <Button
              label="Open Program Studio"
              fullWidth
              icon={<Sparkles size={15} color="#FFFFFF" />}
              onPress={() => {
                const targetId = selectedProgram.id;
                setSelectedProgramId(null);
                router.push(`/provider-studio/${targetId}`);
              }}
            />

            <Button
              label="Customize Qualification Flow"
              variant="outline"
              fullWidth
              size="sm"
              icon={<Link2 size={14} color={Palette.forest} />}
              onPress={() => {
                const linkedFlow = state.qualificationFlows.find(
                  (f) =>
                    f.linkedProgramIds.includes(selectedProgram.id) ||
                    f.defaultRecommendedProgramId === selectedProgram.id,
                );
                setSelectedProgramId(null);
                if (linkedFlow) {
                  router.push(`/qualification-studio/${linkedFlow.id}`);
                } else {
                  router.push('/qualification-studio');
                }
              }}
            />

            {/* Quick management actions */}
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button
                  label="Settings"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  icon={<Edit3 size={14} color={Palette.ink} />}
                  onPress={() => openEdit(selectedProgram)}
                />
              </View>
              <View className="flex-1">
                <Button
                  label="Duplicate"
                  variant="outline"
                  size="sm"
                  fullWidth
                  icon={<Copy size={14} color={Palette.ink} />}
                  onPress={() => handleDuplicate(selectedProgram)}
                />
              </View>
            </View>

            {/* 1-Tap Assign to Clients Matrix */}
            <View className="gap-2">
              <SectionHeader
                title="Assign to Clients"
                meta="1-tap syncs peptides"
                className="mb-0"
              />
              {assignableClients.length === 0 ? (
                <InsetGroup>
                  <ListRow
                    title="No approved clients yet"
                    subtitle="Approve a client first to assign programs"
                  />
                </InsetGroup>
              ) : (
                <InsetGroup>
                  {assignableClients.map((client) => {
                    const isAssigned = client.assignedProgramIds.includes(selectedProgram.id);
                    return (
                      <ListRow
                        key={client.id}
                        title={client.fullName}
                        subtitle={`${client.occupation} · ${client.activePeptides.length} compounds`}
                        onPress={() => {
                          if (isAssigned) {
                            unassignProgramFromClient(client.id, selectedProgram.id);
                          } else {
                            assignProgramToClient(client.id, selectedProgram.id);
                          }
                          hapticSuccess();
                        }}
                        trailing={
                          isAssigned ? (
                            <View className="flex-row items-center gap-1 rounded-full bg-brand-100 px-3 py-1.5">
                              <Check size={13} color={Palette.brand800} strokeWidth={2.6} />
                              <Text className="font-sans-semibold text-[12px] text-brand-800">
                                Enrolled
                              </Text>
                            </View>
                          ) : (
                            <View className="rounded-full bg-forest px-3.5 py-1.5">
                              <Text className="font-sans-semibold text-[12px] text-white">
                                Assign
                              </Text>
                            </View>
                          )
                        }
                      />
                    );
                  })}
                </InsetGroup>
              )}
            </View>

            {/* Compounds */}
            <View className="gap-2">
              <SectionHeader title="Included Compounds" className="mb-0" />
              <InsetGroup dividerInset={46}>
                {selectedProgram.peptides.map((pep) => (
                  <ListRow
                    key={pep.name}
                    title={pep.name}
                    subtitle={`${pep.dosage} · ${pep.frequency} · ${
                      pep.administeredBy === 'nurse' ? 'Nurse visit' : 'Self'
                    }`}
                    leading={<Syringe size={16} color={Palette.brand700} />}
                  />
                ))}
              </InsetGroup>
            </View>

            {/* Kit Items */}
            {selectedProgram.products.length > 0 ? (
              <View className="gap-2">
                <SectionHeader title="Concierge Kit & Supplements" className="mb-0" />
                <InsetGroup dividerInset={46}>
                  {selectedProgram.products.map((prod) => (
                    <ListRow
                      key={prod.id}
                      title={prod.name}
                      subtitle={`${prod.category} · ${prod.cadence}`}
                      leading={<Package size={16} color={Palette.inkMuted} />}
                    />
                  ))}
                </InsetGroup>
              </View>
            ) : null}

            <Button
              label="Delete Program"
              variant="danger"
              size="sm"
              fullWidth
              icon={<Trash2 size={15} color={Palette.roseText} />}
              onPress={() => confirmDelete(selectedProgram)}
            />
          </View>
        ) : null}
      </DetailSheet>

      {/* CREATE / EDIT PROGRAM SHEET */}
      <ProgramEditorSheet
        visible={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingProgram(null);
        }}
        editingProgram={editingProgram}
        defaultKind={segment === 'custom' ? 'basic_template' : segment}
        onCreated={(created, options) => {
          setSegment(created.kind);
          setSearch('');
          if (options?.openStudio) {
            router.push(`/provider-studio/${created.id}`);
          }
        }}
        onOpenStudio={(prog) => {
          router.push(`/provider-studio/${prog.id}`);
        }}
      />
    </SafeAreaView>
  );
}
