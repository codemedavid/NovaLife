import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  CalendarRange,
  Edit3,
  Eye,
  FolderPlus,
  Layers,
  LineChart,
  Rocket,
  Settings2,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlockEditorSheet } from '@/components/provider/program-studio/BlockEditorSheet';
import { BlockTypePickerSheet } from '@/components/provider/program-studio/BlockTypePickerSheet';
import { ClientPreviewPane } from '@/components/provider/program-studio/ClientPreviewPane';
import { PhaseDrawerSheet } from '@/components/provider/program-studio/PhaseDrawerSheet';
import { SectionEditorSheet } from '@/components/provider/program-studio/SectionEditorSheet';
import { StudioSectionGroup } from '@/components/provider/program-studio/StudioSectionGroup';
import { TabEditorSheet } from '@/components/provider/program-studio/TabEditorSheet';
import { TabStripBar } from '@/components/provider/program-studio/TabStripBar';
import { ProgramEditorSheet } from '@/components/provider/ProgramEditorSheet';
import { Button } from '@/components/ui/Button';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { Palette } from '@/constants/palette';
import {
  deleteBlockInVersion,
  deletePhaseSafely,
  deleteSectionSafely,
  deleteTabSafely,
  duplicateBlockInVersion,
  moveBlockInSection,
  reorderSectionInTab,
  reorderTabInVersion,
  toggleBlockRequiredInVersion,
  upsertBlockInVersion,
  upsertPhaseInVersion,
  upsertSectionInVersion,
  upsertTabInVersion,
} from '@/engine/programAuthoring';
import {
  getBlocksForSection,
  getBlocksForTab,
  resolveProgramTabs,
  resolveTabSections,
} from '@/engine/programEngine';
import { cn } from '@/lib/cn';
import { useApp } from '@/store/AppContext';
import type {
  ProgramBlock,
  ProgramBlockType,
  ProgramSection,
  ProgramTab,
  ProgramTabLayout,
  ProgramVersion,
} from '@/types/programOs';

function hapticTap() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
}

function hapticSuccess() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export default function ProviderProgramStudioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    state,
    forkPublishedVersionToDraft,
    saveDraftVersion,
    publishDraftVersion,
  } = useApp();

  const [mode, setMode] = useState<'builder' | 'preview'>('builder');
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);

  // Sheet states
  const [tabSheetOpen, setTabSheetOpen] = useState(false);
  const [editingTab, setEditingTab] = useState<ProgramTab | null>(null);
  const [sectionSheetOpen, setSectionSheetOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<ProgramSection | null>(null);
  const [pickerTargetSection, setPickerTargetSection] = useState<ProgramSection | null>(null);
  const [blockSheetOpen, setBlockSheetOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<ProgramBlock | null>(null);
  const [newBlockType, setNewBlockType] = useState<ProgramBlockType>('medication_protocol');
  const [targetSectionId, setTargetSectionId] = useState<string | undefined>(undefined);
  const [phaseSheetOpen, setPhaseSheetOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);

  const program = useMemo(
    () => state.programs.find((p) => p.id === id),
    [state.programs, id],
  );

  const versionsForProgram = useMemo(
    () =>
      state.programVersions
        .filter((v) => v.programId === id)
        .sort((a, b) => b.versionNumber - a.versionNumber),
    [state.programVersions, id],
  );

  const draftVersion = useMemo(
    () => versionsForProgram.find((v) => v.status === 'draft'),
    [versionsForProgram],
  );

  const publishedVersion = useMemo(
    () =>
      versionsForProgram.find((v) => v.id === program?.latestVersionId) ??
      versionsForProgram.find((v) => v.status === 'published'),
    [versionsForProgram, program?.latestVersionId],
  );

  const activeVersion: ProgramVersion | undefined = draftVersion ?? publishedVersion;
  const isDraftEditable = activeVersion?.status === 'draft';

  const resolvedTabs = useMemo<ProgramTab[]>(
    () => (activeVersion ? resolveProgramTabs(activeVersion) : []),
    [activeVersion],
  );

  const activeTab = useMemo<ProgramTab | undefined>(() => {
    if (resolvedTabs.length === 0) return undefined;
    if (selectedTabId) {
      const found = resolvedTabs.find((t) => t.id === selectedTabId);
      if (found) return found;
    }
    return resolvedTabs[0];
  }, [resolvedTabs, selectedTabId]);

  const blockCountsByTab = useMemo<Record<string, number>>(() => {
    if (!activeVersion) return {};
    const effective = activeVersion.blocks.map((block) => ({ block, isOverridden: false }));
    const counts: Record<string, number> = {};
    for (const tab of resolvedTabs) {
      counts[tab.id] = getBlocksForTab(activeVersion, effective, tab).length;
    }
    return counts;
  }, [activeVersion, resolvedTabs]);

  const sectionsInActiveTab = useMemo<ProgramSection[]>(() => {
    if (!activeVersion || !activeTab) return [];
    return resolveTabSections(activeVersion, activeTab);
  }, [activeVersion, activeTab]);

  const sectionBlockGroups = useMemo(() => {
    if (!activeVersion || !activeTab) return [];
    const effective = activeVersion.blocks.map((block) => ({ block, isOverridden: false }));
    let runningStep = 1;
    return sectionsInActiveTab.map((section) => {
      const blocks = getBlocksForSection(activeVersion, effective, activeTab, section).map(
        (e) => e.block,
      );
      const stepStartNumber = runningStep;
      runningStep += blocks.length;
      return { section, blocks, stepStartNumber };
    });
  }, [activeVersion, activeTab, sectionsInActiveTab]);

  const activeCohortCount = useMemo(
    () => state.enrollments.filter((e) => e.programId === id && e.status === 'active').length,
    [state.enrollments, id],
  );

  if (!program || !activeVersion) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-surface px-6">
        <Text className="font-serif text-[22px] text-ink">Program not found</Text>
        <View className="mt-4">
          <Button label="Back" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const nonLogTabs = resolvedTabs.filter((t) => t.layout !== 'logs');
  const editingTabIdx = editingTab
    ? resolvedTabs.findIndex((t) => t.id === editingTab.id)
    : 0;
  const editingSectionIdx = editingSection
    ? sectionsInActiveTab.findIndex((s) => s.id === editingSection.id)
    : 0;

  const authoringContext = {
    programVersionId: activeVersion.id,
    durationDays: activeVersion.durationDays,
    activeTab,
    activeSectionId: targetSectionId,
    defaultPhase: activeVersion.phases[0],
    fallbackTabId: nonLogTabs[0]?.id ?? resolvedTabs[0]?.id,
  };

  const commitDraft = (nextVersion: ProgramVersion) => {
    saveDraftVersion(program.id, nextVersion);
  };

  const handleForkDraft = () => {
    hapticSuccess();
    const forked = forkPublishedVersionToDraft(program.id);
    if (forked?.tabs?.[0]) {
      setSelectedTabId(forked.tabs[0].id);
    }
  };

  const handlePublish = () => {
    if (!draftVersion) return;
    Alert.alert(
      `Publish v${draftVersion.versionNumber}?`,
      `New enrollments will receive v${draftVersion.versionNumber} with ${resolvedTabs.length} tabs and ${draftVersion.blocks.length} items. Existing clients (${activeCohortCount}) stay safely on their enrolled version.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Publish Version',
          onPress: () => {
            hapticSuccess();
            publishDraftVersion(program.id, draftVersion.id);
          },
        },
      ],
    );
  };

  // ─── Tab Handlers ───
  const handleSaveTab = (input: {
    id?: string;
    title: string;
    subtitle?: string;
    layout: ProgramTabLayout;
  }) => {
    if (!draftVersion) return;
    const { version, tab } = upsertTabInVersion(draftVersion, input);
    commitDraft(version);
    setSelectedTabId(tab.id);
    setTabSheetOpen(false);
    hapticSuccess();
  };

  const handleReorderEditingTab = (direction: -1 | 1) => {
    if (!draftVersion || !editingTab) return;
    hapticTap();
    commitDraft(reorderTabInVersion(draftVersion, editingTab.id, direction));
  };

  const handleDeleteEditingTab = () => {
    if (!draftVersion || !editingTab) return;
    const preview = deleteTabSafely(draftVersion, editingTab.id);
    if (!preview) {
      Alert.alert('Cannot Delete Last Tab', 'A program must keep at least one tab.');
      return;
    }
    Alert.alert(
      `Delete “${editingTab.title}” tab?`,
      `Any items inside will move safely to “${preview.fallbackTab.title}”.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Tab',
          style: 'destructive',
          onPress: () => {
            commitDraft(preview.version);
            setSelectedTabId(preview.fallbackTab.id);
            setTabSheetOpen(false);
            hapticSuccess();
          },
        },
      ],
    );
  };

  // ─── Section Handlers ───
  const handleSaveSection = (input: { id?: string; title: string; subtitle?: string }) => {
    if (!draftVersion || !activeTab) return;
    const { version } = upsertSectionInVersion(draftVersion, {
      ...input,
      tabId: activeTab.id,
    });
    commitDraft(version);
    setSectionSheetOpen(false);
    hapticSuccess();
  };

  const handleReorderEditingSection = (direction: -1 | 1) => {
    if (!draftVersion || !activeTab || !editingSection) return;
    hapticTap();
    commitDraft(reorderSectionInTab(draftVersion, activeTab.id, editingSection.id, direction));
  };

  const handleDeleteEditingSection = () => {
    if (!draftVersion || !activeTab || !editingSection) return;
    Alert.alert(
      `Remove “${editingSection.title}”?`,
      'Items in this section will stay safe and move into the remaining section.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Section',
          style: 'destructive',
          onPress: () => {
            commitDraft(deleteSectionSafely(draftVersion, activeTab.id, editingSection.id));
            setSectionSheetOpen(false);
            hapticSuccess();
          },
        },
      ],
    );
  };

  // ─── Item (Block) Handlers ───
  const handleSelectBlockType = (type: ProgramBlockType) => {
    const sec = pickerTargetSection;
    setPickerTargetSection(null);
    setEditingBlock(null);
    setNewBlockType(type);
    setTargetSectionId(sec && !sec.id.endsWith(':sec-default') ? sec.id : undefined);
    setBlockSheetOpen(true);
  };

  const openEditBlock = (block: ProgramBlock) => {
    if (!isDraftEditable) return;
    hapticTap();
    setEditingBlock(block);
    setNewBlockType(block.blockType);
    setTargetSectionId(block.sectionId);
    setBlockSheetOpen(true);
  };

  const handleSaveBlock = (block: ProgramBlock) => {
    if (!draftVersion) return;
    commitDraft(upsertBlockInVersion(draftVersion, block));
    if (block.tabId) {
      setSelectedTabId(block.tabId);
    }
    setBlockSheetOpen(false);
    hapticSuccess();
  };

  const handleMoveBlock = (section: ProgramSection, blockId: string, direction: -1 | 1) => {
    if (!draftVersion || !activeTab) return;
    hapticTap();
    commitDraft(moveBlockInSection(draftVersion, activeTab, section, blockId, direction));
  };

  const handleDuplicateBlock = (blockId: string) => {
    if (!draftVersion) return;
    const result = duplicateBlockInVersion(draftVersion, blockId);
    if (!result) return;
    commitDraft(result.version);
    hapticSuccess();
  };

  const handleToggleRequired = (blockId: string) => {
    if (!draftVersion) return;
    hapticTap();
    commitDraft(toggleBlockRequiredInVersion(draftVersion, blockId));
  };

  const handleDeleteBlock = (block: ProgramBlock) => {
    if (!draftVersion) return;
    Alert.alert(
      `Remove “${block.title}”?`,
      'This removes the item from your draft version.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            commitDraft(deleteBlockInVersion(draftVersion, block.id));
            hapticSuccess();
          },
        },
      ],
    );
  };

  // ─── Phase Handlers ───
  const handleSavePhase = (input: {
    id?: string;
    title: string;
    goal: string;
    startDay: number;
    endDay: number;
  }) => {
    if (!draftVersion) return;
    commitDraft(upsertPhaseInVersion(draftVersion, input));
    hapticSuccess();
  };

  const handleDeletePhase = (phaseId: string) => {
    if (!draftVersion) return;
    const next = deletePhaseSafely(draftVersion, phaseId);
    if (!next) return;
    commitDraft(next);
    hapticSuccess();
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      {/* Compact Top Header */}
      <View className="border-b border-border/70 bg-white pb-3.5 pt-2">
        <ResponsiveContainer variant="wide" style={{ gap: 12 }}>
        <View className="flex-row items-center justify-between gap-2">
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            className="h-10 w-10 items-center justify-center rounded-full bg-surface active:bg-stone"
          >
            <ArrowLeft size={18} color={Palette.ink} />
          </Pressable>

          <View className="flex-1 px-1">
            <View className="flex-row items-center gap-1.5">
              <View
                className={cn(
                  'rounded-full px-2 py-0.5',
                  isDraftEditable ? 'bg-amber-soft' : 'bg-brand-50',
                )}
              >
                <Text
                  className={cn(
                    'font-sans-semibold text-[10px] uppercase tracking-[0.6px]',
                    isDraftEditable ? 'text-amber-text' : 'text-brand-800',
                  )}
                >
                  v{activeVersion.versionNumber} {isDraftEditable ? 'Draft' : 'Live'}
                </Text>
              </View>
              <Text className="font-sans text-[11px] text-ink-muted">
                {activeVersion.blocks.length} items · {activeCohortCount} enrolled
              </Text>
            </View>
            <Text className="font-serif-medium text-[20px] leading-[24px] text-ink" numberOfLines={1}>
              {program.title}
            </Text>
          </View>

          {isDraftEditable ? (
            <Pressable
              onPress={handlePublish}
              accessibilityRole="button"
              className="h-10 flex-row items-center gap-1.5 rounded-full bg-forest px-4 active:bg-forest-soft"
            >
              <Rocket size={14} color="#FFFFFF" />
              <Text className="font-sans-semibold text-[13px] text-white">Publish</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleForkDraft}
              accessibilityRole="button"
              className="h-10 flex-row items-center gap-1.5 rounded-full bg-forest px-4 active:bg-forest-soft"
            >
              <Edit3 size={14} color="#FFFFFF" />
              <Text className="font-sans-semibold text-[13px] text-white">Edit</Text>
            </Pressable>
          )}
        </View>

        {/* Secondary Controls: Builder / Preview + Phases + Settings */}
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row rounded-full bg-surface p-1">
            <Pressable
              onPress={() => setMode('builder')}
              className={cn(
                'flex-row items-center gap-1.5 rounded-full px-3.5 py-1.5',
                mode === 'builder' ? 'bg-white' : 'bg-transparent',
              )}
            >
              <Layers size={13} color={mode === 'builder' ? Palette.forest : Palette.inkMuted} />
              <Text
                className={cn(
                  'font-sans-semibold text-[12px]',
                  mode === 'builder' ? 'text-ink' : 'text-ink-muted',
                )}
              >
                Builder
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('preview')}
              className={cn(
                'flex-row items-center gap-1.5 rounded-full px-3.5 py-1.5',
                mode === 'preview' ? 'bg-white' : 'bg-transparent',
              )}
            >
              <Eye size={13} color={mode === 'preview' ? Palette.forest : Palette.inkMuted} />
              <Text
                className={cn(
                  'font-sans-semibold text-[12px]',
                  mode === 'preview' ? 'text-ink' : 'text-ink-muted',
                )}
              >
                Preview
              </Text>
            </Pressable>
          </View>

          <View className="flex-row items-center gap-1.5">
            <Pressable
              onPress={() => setPhaseSheetOpen(true)}
              className="flex-row items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 active:bg-stone"
            >
              <CalendarRange size={13} color={Palette.brand700} />
              <Text className="font-sans-semibold text-[12px] text-ink">
                Phases ({activeVersion.phases.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setSettingsSheetOpen(true)}
              className="flex-row items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 active:bg-stone"
            >
              <Settings2 size={13} color={Palette.inkSecondary} />
              <Text className="font-sans-semibold text-[12px] text-ink">Settings</Text>
            </Pressable>
          </View>
        </View>
        </ResponsiveContainer>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ResponsiveContainer variant="wide" style={{ gap: 20 }}>
        {/* Read-only banner when viewing live published version */}
        {!isDraftEditable && mode === 'builder' ? (
          <View className="flex-row items-center justify-between gap-3 rounded-[20px] border border-brand-200 bg-brand-50/70 px-4 py-3">
            <View className="flex-1">
              <Text className="font-sans-semibold text-[13px] text-brand-900">
                Viewing Live v{activeVersion.versionNumber}
              </Text>
              <Text className="font-sans text-[12px] text-brand-800/80">
                Tap Edit to open a safe v{activeVersion.versionNumber + 1} draft.
              </Text>
            </View>
            <Button label="Edit Draft" size="sm" onPress={handleForkDraft} />
          </View>
        ) : null}

        {mode === 'preview' ? (
          <ClientPreviewPane program={program} version={activeVersion} />
        ) : (
          <>
            {/* Clean Single-Row Tab Strip */}
            <TabStripBar
              tabs={resolvedTabs}
              activeTab={activeTab}
              blockCountsByTab={blockCountsByTab}
              editable={isDraftEditable}
              onSelectTab={(tid) => {
                hapticTap();
                setSelectedTabId(tid);
              }}
              onAddTab={() => {
                setEditingTab(null);
                setTabSheetOpen(true);
              }}
              onEditTab={(tab) => {
                setEditingTab(tab);
                setTabSheetOpen(true);
              }}
            />

            {/* Tab Canvas: Auto Logs OR Sections → Items */}
            {activeTab?.layout === 'logs' ? (
              <View className="items-center gap-3 rounded-[24px] border border-border/80 bg-white px-6 py-10">
                <View className="h-12 w-12 items-center justify-center rounded-full bg-brand-50">
                  <LineChart size={22} color={Palette.brand700} />
                </View>
                <Text className="font-serif text-[20px] text-ink">Progress & Logs</Text>
                <Text className="text-center font-sans text-[13px] leading-[20px] text-ink-secondary">
                  Adherence scores, outcome trends, and check-in history appear here automatically.
                </Text>
                {isDraftEditable && nonLogTabs[0] ? (
                  <View className="pt-1">
                    <Button
                      label={`Add Check-In to ${nonLogTabs[0].title}`}
                      size="sm"
                      onPress={() => {
                        setSelectedTabId(nonLogTabs[0].id);
                        setEditingBlock(null);
                        setNewBlockType('structured_checkin_log');
                        setTargetSectionId(undefined);
                        setBlockSheetOpen(true);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : (
              <View className="gap-5">
                {sectionBlockGroups.map(({ section, blocks, stepStartNumber }) => (
                  <StudioSectionGroup
                    key={section.id}
                    section={section}
                    blocks={blocks}
                    allBlocks={activeVersion.blocks}
                    tabLayout={activeTab?.layout ?? 'flow'}
                    stepStartNumber={stepStartNumber}
                    editable={isDraftEditable}
                    onEditSection={(sec) => {
                      setEditingSection(sec);
                      setSectionSheetOpen(true);
                    }}
                    onAddItem={(sec) => {
                      hapticTap();
                      setPickerTargetSection(sec);
                    }}
                    onEditBlock={openEditBlock}
                    onMoveBlock={handleMoveBlock}
                    onDuplicateBlock={handleDuplicateBlock}
                    onToggleRequired={handleToggleRequired}
                    onDeleteBlock={handleDeleteBlock}
                  />
                ))}

                {isDraftEditable ? (
                  <Pressable
                    onPress={() => {
                      hapticTap();
                      setEditingSection(null);
                      setSectionSheetOpen(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Add new section"
                    className="flex-row items-center justify-center gap-2 rounded-[20px] border border-dashed border-border bg-white/60 py-3.5 active:bg-brand-50/60"
                  >
                    <FolderPlus size={15} color={Palette.brand700} />
                    <Text className="font-sans-semibold text-[13px] text-brand-800">
                      Add Section
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </>
        )}
        </ResponsiveContainer>
      </ScrollView>

      {/* Sheets */}
      <TabEditorSheet
        visible={tabSheetOpen}
        editingTab={editingTab}
        tabIndex={editingTabIdx}
        totalTabs={resolvedTabs.length}
        onClose={() => setTabSheetOpen(false)}
        onSave={handleSaveTab}
        onReorder={handleReorderEditingTab}
        onDelete={handleDeleteEditingTab}
      />

      <SectionEditorSheet
        visible={sectionSheetOpen}
        editingSection={editingSection}
        sectionIndex={editingSectionIdx}
        totalSections={sectionsInActiveTab.length}
        canDelete={sectionsInActiveTab.length > 1}
        onClose={() => setSectionSheetOpen(false)}
        onSave={handleSaveSection}
        onReorder={handleReorderEditingSection}
        onDelete={handleDeleteEditingSection}
      />

      <BlockTypePickerSheet
        visible={Boolean(pickerTargetSection)}
        sectionTitle={pickerTargetSection?.title}
        onClose={() => setPickerTargetSection(null)}
        onSelectType={handleSelectBlockType}
      />

      <BlockEditorSheet
        visible={blockSheetOpen}
        initialBlockType={newBlockType}
        editingBlock={editingBlock}
        context={authoringContext}
        tabs={resolvedTabs}
        sections={activeVersion.sections ?? []}
        phases={activeVersion.phases}
        allBlocks={activeVersion.blocks}
        onClose={() => setBlockSheetOpen(false)}
        onSave={handleSaveBlock}
      />

      <PhaseDrawerSheet
        visible={phaseSheetOpen}
        phases={activeVersion.phases}
        durationDays={activeVersion.durationDays}
        editable={isDraftEditable}
        onClose={() => setPhaseSheetOpen(false)}
        onSavePhase={handleSavePhase}
        onDeletePhase={handleDeletePhase}
      />

      <ProgramEditorSheet
        visible={settingsSheetOpen}
        editingProgram={program}
        onClose={() => setSettingsSheetOpen(false)}
      />
    </SafeAreaView>
  );
}
