import { CalendarRange, Edit3, Plus, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DetailSheet } from '@/components/ui/DetailSheet';
import { Palette } from '@/constants/palette';
import type { ProgramPhase } from '@/types/programOs';

interface PhaseDrawerSheetProps {
  visible: boolean;
  phases: ProgramPhase[];
  durationDays: number;
  editable: boolean;
  onClose: () => void;
  onSavePhase: (input: {
    id?: string;
    title: string;
    goal: string;
    startDay: number;
    endDay: number;
  }) => void;
  onDeletePhase: (phaseId: string) => void;
}

export function PhaseDrawerSheet({
  visible,
  phases,
  durationDays,
  editable,
  onClose,
  onSavePhase,
  onDeletePhase,
}: PhaseDrawerSheetProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [startDay, setStartDay] = useState('1');
  const [endDay, setEndDay] = useState('21');

  const openAdd = () => {
    const lastPhase = phases[phases.length - 1];
    const nextStart = lastPhase ? lastPhase.endDay + 1 : 1;
    const nextEnd = Math.max(nextStart + 20, durationDays);
    setEditingId(undefined);
    setTitle(`Phase ${phases.length + 1}: `);
    setGoal('');
    setStartDay(String(nextStart));
    setEndDay(String(nextEnd));
    setFormOpen(true);
  };

  const openEdit = (phase: ProgramPhase) => {
    setEditingId(phase.id);
    setTitle(phase.title);
    setGoal(phase.goal);
    setStartDay(String(phase.startDay));
    setEndDay(String(phase.endDay));
    setFormOpen(true);
  };

  const handleSave = () => {
    if (!title.trim()) return;
    const s = Math.max(1, Number.parseInt(startDay, 10) || 1);
    const e = Math.max(s, Number.parseInt(endDay, 10) || s + 20);
    onSavePhase({
      id: editingId,
      title: title.trim(),
      goal: goal.trim(),
      startDay: s,
      endDay: e,
    });
    setFormOpen(false);
  };

  const confirmDelete = (phase: ProgramPhase) => {
    Alert.alert(
      `Remove “${phase.title}”?`,
      'Blocks assigned to this phase will move safely to Phase 1.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Phase',
          style: 'destructive',
          onPress: () => onDeletePhase(phase.id),
        },
      ],
    );
  };

  return (
    <DetailSheet
      visible={visible}
      onClose={() => {
        setFormOpen(false);
        onClose();
      }}
      title="Program Phases"
      subtitle={`${durationDays} total days · Phases set default day ranges for blocks.`}
      footer={
        editable && !formOpen ? (
          <Button
            label="Add Phase"
            fullWidth
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={openAdd}
          />
        ) : undefined
      }
    >
      <View className="gap-3.5 pb-4">
        {formOpen ? (
          <View className="gap-3.5 rounded-[22px] border border-forest/30 bg-surface p-4">
            <Text className="font-sans-semibold text-[14px] text-ink">
              {editingId ? 'Edit Phase' : 'New Phase'}
            </Text>

            <View className="gap-1">
              <Text className="font-sans-semibold text-[12px] text-ink">Phase Title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Phase 2: Peptide Titration"
                placeholderTextColor="#9CA3AF"
                className="rounded-2xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
              />
            </View>

            <View className="gap-1">
              <Text className="font-sans-semibold text-[12px] text-ink">Clinical Goal</Text>
              <TextInput
                value={goal}
                onChangeText={setGoal}
                placeholder="What should the client achieve in this phase?"
                placeholderTextColor="#9CA3AF"
                className="rounded-2xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
              />
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="font-sans-semibold text-[12px] text-ink">Start Day</Text>
                <TextInput
                  value={startDay}
                  onChangeText={setStartDay}
                  keyboardType="number-pad"
                  className="rounded-2xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>
              <View className="flex-1 gap-1">
                <Text className="font-sans-semibold text-[12px] text-ink">End Day</Text>
                <TextInput
                  value={endDay}
                  onChangeText={setEndDay}
                  keyboardType="number-pad"
                  className="rounded-2xl border border-border bg-white px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
              </View>
            </View>

            <View className="flex-row gap-2 pt-1">
              <View className="flex-1">
                <Button
                  label="Cancel"
                  variant="outline"
                  size="sm"
                  fullWidth
                  onPress={() => setFormOpen(false)}
                />
              </View>
              <View className="flex-[1.5]">
                <Button
                  label={editingId ? 'Save Phase' : 'Create Phase'}
                  size="sm"
                  fullWidth
                  disabled={!title.trim()}
                  onPress={handleSave}
                />
              </View>
            </View>
          </View>
        ) : null}

        {phases.map((phase) => (
          <View
            key={phase.id}
            className="gap-2 rounded-[20px] border border-border/80 bg-white px-4 py-3.5"
          >
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <View className="h-7 w-7 items-center justify-center rounded-full bg-brand-50">
                  <CalendarRange size={13} color={Palette.brand700} />
                </View>
                <Text className="font-sans-semibold text-[12px] uppercase tracking-[0.6px] text-brand-700">
                  Days {phase.startDay}–{phase.endDay}
                </Text>
              </View>

              {editable ? (
                <View className="flex-row items-center gap-1.5">
                  <Pressable
                    onPress={() => openEdit(phase)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${phase.title}`}
                    className="h-8 w-8 items-center justify-center rounded-full border border-border bg-surface"
                  >
                    <Edit3 size={13} color={Palette.ink} />
                  </Pressable>
                  {phases.length > 1 ? (
                    <Pressable
                      onPress={() => confirmDelete(phase)}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${phase.title}`}
                      className="h-8 w-8 items-center justify-center rounded-full border border-rose-border/70 bg-rose-soft/60"
                    >
                      <Trash2 size={13} color={Palette.roseText} />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>

            <Text className="font-sans-semibold text-[15px] text-ink">{phase.title}</Text>
            {phase.goal ? (
              <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                {phase.goal}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </DetailSheet>
  );
}
