import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  KeyRound,
  LogIn,
  LogOut,
  Pencil,
  ShieldCheck,
  UserPlus,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { ModalSheet } from '@/components/ui/ModalSheet';
import {
  getClientPortrait,
  getNursePortrait,
  getSirLarryPortrait,
} from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { resolveClientForAuthUser } from '@/engine/authEngine';
import { useApp } from '@/store/AppContext';
import type { AppRole } from '@/types/domain';

interface RoleSwitcherModalProps {
  visible: boolean;
  onClose: () => void;
}

const ROLE_LABEL: Record<AppRole, string> = {
  client: 'Member',
  provider: 'CEO · Admin',
  nurse: 'Mobile RN',
};

const ROLE_TITLE: Record<AppRole, string> = {
  client: 'NovaLife Member',
  provider: 'CEO · Lead Nutritionist, Dietitian & Trainer',
  nurse: 'Mobile Registered Nurse',
};

export function RoleSwitcherModal({ visible, onClose }: RoleSwitcherModalProps) {
  const router = useRouter();
  const {
    state,
    isAuthenticated,
    authUser,
    userProfile,
    activeNurse,
    signOutAccount,
    updateAccountProfile,
  } = useApp();

  const [editingProfile, setEditingProfile] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const signedInClient = isAuthenticated
    ? resolveClientForAuthUser(state.clients, {
        userId: authUser?.id,
        email: authUser?.email,
        profile: userProfile,
      })
    : undefined;

  const [editName, setEditName] = useState(
    userProfile?.fullName ?? signedInClient?.fullName ?? '',
  );
  const [editPhone, setEditPhone] = useState(signedInClient?.phone ?? '');
  const [editLocation, setEditLocation] = useState(signedInClient?.location ?? '');
  const [editOccupation, setEditOccupation] = useState(signedInClient?.occupation ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedNote, setProfileSavedNote] = useState<string | null>(null);

  const handleOpenEdit = () => {
    setEditName(userProfile?.fullName ?? signedInClient?.fullName ?? '');
    setEditPhone(signedInClient?.phone ?? '');
    setEditLocation(signedInClient?.location ?? '');
    setEditOccupation(signedInClient?.occupation ?? '');
    setProfileSavedNote(null);
    setEditingProfile((prev) => !prev);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) return;
    setSavingProfile(true);
    setProfileSavedNote(null);
    try {
      const res = await updateAccountProfile({
        fullName: editName,
        phone: editPhone,
        location: editLocation,
        occupation: editOccupation,
      });
      if (res.ok) {
        setProfileSavedNote('Account details saved.');
        setEditingProfile(false);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOutAccount();
      onClose();
      router.replace('/welcome');
    } finally {
      setSigningOut(false);
    }
  };

  const accountDisplayName =
    userProfile?.fullName || signedInClient?.fullName || authUser?.email || 'NovaLife Member';
  const accountEmail = authUser?.email || userProfile?.email || '';
  const accountRole = userProfile?.role ?? 'client';

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Account"
      subtitle={
        isAuthenticated
          ? accountEmail || 'Signed in to your NovaLife account'
          : 'Sign in or create your NovaLife account'
      }
    >
      <View className="gap-5 pb-4">
        {isAuthenticated ? (
          <View className="gap-3 rounded-[22px] border border-brand-200 bg-brand-50/65 p-4">
            <View className="flex-row items-center gap-3">
              <View className="h-12 w-12 overflow-hidden rounded-full border border-brand-200 bg-white">
                <Image
                  source={
                    accountRole === 'provider'
                      ? getSirLarryPortrait()
                      : accountRole === 'nurse'
                        ? getNursePortrait(userProfile?.nurseId ?? activeNurse?.id, accountDisplayName)
                        : getClientPortrait(signedInClient?.id, accountDisplayName)
                  }
                  contentFit="cover"
                  contentPosition="top"
                  style={{ width: '100%', height: '100%' }}
                />
              </View>
              <View className="flex-1">
                <View className="flex-row flex-wrap items-center gap-1.5">
                  <Text className="font-sans-bold text-[15.5px] text-ink" numberOfLines={1}>
                    {accountDisplayName}
                  </Text>
                  <Badge label={ROLE_LABEL[accountRole]} tone="green" />
                </View>
                <Text className="mt-0.5 font-sans-medium text-[12.5px] text-brand-800" numberOfLines={1}>
                  {ROLE_TITLE[accountRole]}
                </Text>
                <Text className="mt-0.5 font-sans text-[12.5px] text-ink-secondary" numberOfLines={1}>
                  {accountEmail}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-1.5 px-0.5">
              <ShieldCheck size={14} color={Palette.brand700} />
              <Text className="font-sans-medium text-[12px] text-brand-800">
                Signed in · Synced with NovaLife Cloud
              </Text>
            </View>

            {profileSavedNote ? (
              <Text className="px-0.5 font-sans-semibold text-[12.5px] text-brand-700">
                {profileSavedNote}
              </Text>
            ) : null}

            {editingProfile ? (
              <View className="gap-2.5 rounded-2xl border border-border bg-white p-3.5">
                <TextInput
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Full Name"
                  placeholderTextColor={Palette.inkMuted}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                />
                {signedInClient ? (
                  <>
                    <View className="flex-row gap-2">
                      <TextInput
                        value={editPhone}
                        onChangeText={setEditPhone}
                        keyboardType="phone-pad"
                        placeholder="Phone"
                        placeholderTextColor={Palette.inkMuted}
                        className="flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 font-sans text-[13.5px] text-ink"
                      />
                      <TextInput
                        value={editLocation}
                        onChangeText={setEditLocation}
                        placeholder="City / Area"
                        placeholderTextColor={Palette.inkMuted}
                        className="flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 font-sans text-[13.5px] text-ink"
                      />
                    </View>
                    <TextInput
                      value={editOccupation}
                      onChangeText={setEditOccupation}
                      placeholder="Role / Occupation"
                      placeholderTextColor={Palette.inkMuted}
                      className="rounded-xl border border-border bg-surface px-3.5 py-2.5 font-sans text-[14px] text-ink"
                    />
                  </>
                ) : null}
                <View className="flex-row gap-2 pt-1">
                  <Pressable
                    onPress={() => setEditingProfile(false)}
                    className="flex-1 items-center rounded-full border border-border bg-surface py-2.5"
                  >
                    <Text className="font-sans-semibold text-[13px] text-ink-secondary">
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSaveProfile}
                    disabled={savingProfile || !editName.trim()}
                    className="flex-1 items-center rounded-full bg-forest py-2.5"
                  >
                    {savingProfile ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text className="font-sans-semibold text-[13px] text-white">Save</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : null}

            <View className="flex-row gap-2">
              <Pressable
                onPress={handleOpenEdit}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-white py-2.5 active:bg-surface"
              >
                <Pencil size={13} color={Palette.forest} />
                <Text className="font-sans-semibold text-[12.5px] text-ink">Edit Profile</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/auth?mode=reset-password');
                }}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-white py-2.5 active:bg-surface"
              >
                <KeyRound size={13} color={Palette.forest} />
                <Text className="font-sans-semibold text-[12.5px] text-ink">Password</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={handleSignOut}
              disabled={signingOut}
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              className="flex-row items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 py-3 active:bg-rose-100"
            >
              {signingOut ? (
                <ActivityIndicator size="small" color={Palette.roseText} />
              ) : (
                <>
                  <LogOut size={14} color={Palette.roseText} />
                  <Text className="font-sans-semibold text-[13.5px] text-rose-800">Sign Out</Text>
                </>
              )}
            </Pressable>
          </View>
        ) : (
          <View className="gap-3 rounded-[22px] border border-border bg-white p-4">
            <View className="gap-1">
              <Text className="font-sans-semibold text-[11px] uppercase tracking-[0.9px] text-brand-700">
                NovaLife Account
              </Text>
              <Text className="font-serif text-[21px] leading-[26px] text-ink">
                Sign in or create your account
              </Text>
              <Text className="font-sans text-[13px] leading-[19px] text-ink-secondary">
                Sign in to access your NovaLife workspace, programs, and care records.
              </Text>
            </View>
            <View className="flex-row gap-2.5 pt-1">
              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/auth?mode=sign-up');
                }}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-forest py-3 active:bg-forest-soft"
              >
                <UserPlus size={14} color="#FFFFFF" />
                <Text className="font-sans-semibold text-[13.5px] text-white">Create Account</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/auth?mode=sign-in');
                }}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-surface py-3 active:bg-stone"
              >
                <LogIn size={14} color={Palette.forest} />
                <Text className="font-sans-semibold text-[13.5px] text-ink">Sign in</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </ModalSheet>
  );
}
