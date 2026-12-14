import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, ArrowLeft } from 'lucide-react-native';
import React, { useEffect, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QualificationRunner } from '@/components/qualification/QualificationRunner';
import { Button } from '@/components/ui/Button';
import { Palette } from '@/constants/palette';
import { useApp } from '@/store/AppContext';

export default function QualifyByLinkScreen() {
  const { token, preview, programId, mode } = useLocalSearchParams<{
    token: string;
    preview?: string;
    programId?: string;
    mode?: string;
  }>();
  const router = useRouter();
  const { state, activeClient, completeWelcome, markQualificationInviteOpened, setRole } = useApp();

  const isPreview = preview === '1' || preview === 'true';
  const isProgramJoin = mode === 'program_join';
  const normalizedToken = (token ?? '').trim();

  const targetProgram = useMemo(
    () => (programId ? state.programs.find((p) => p.id === programId) : undefined),
    [state.programs, programId],
  );

  // Resolve either an exact invite token OR a flow slug / flow id
  const matchedInvite = useMemo(
    () =>
      state.qualificationInvites.find(
        (inv) => inv.token.toLowerCase() === normalizedToken.toLowerCase(),
      ),
    [state.qualificationInvites, normalizedToken],
  );

  const matchedFlow = useMemo(() => {
    if (matchedInvite) {
      return state.qualificationFlows.find((f) => f.id === matchedInvite.flowId);
    }
    return state.qualificationFlows.find(
      (f) =>
        f.slug.toLowerCase() === normalizedToken.toLowerCase() ||
        f.id.toLowerCase() === normalizedToken.toLowerCase(),
    );
  }, [matchedInvite, state.qualificationFlows, normalizedToken]);

  useEffect(() => {
    if (matchedInvite && !isPreview && matchedInvite.status === 'sent') {
      markQualificationInviteOpened(matchedInvite.id);
    }
  }, [matchedInvite, isPreview, markQualificationInviteOpened]);

  if (!matchedFlow) {
    return (
      <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom', 'left', 'right']}>
        <View className="mx-auto w-full max-w-[480px] flex-1 items-center justify-center gap-4 px-6">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-amber-50">
            <AlertCircle size={26} color={Palette.amberText} />
          </View>
          <Text className="text-center font-serif text-[26px] leading-[32px] text-ink">
            Qualification link not found
          </Text>
          <Text className="text-center font-sans text-[14px] leading-[21px] text-ink-secondary">
            This invite link ({normalizedToken || 'empty'}) may have expired or been removed. You
            can choose from our available assessments instead.
          </Text>
          <View className="mt-2 w-full gap-2.5">
            <Button
              label="Browse Qualification Tracks"
              fullWidth
              onPress={() => router.replace('/onboarding-intake')}
            />
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              className="flex-row items-center justify-center gap-1.5 py-3"
            >
              <ArrowLeft size={15} color={Palette.inkSecondary} />
              <Text className="font-sans-semibold text-[14px] text-ink-secondary">Return</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <QualificationRunner
      flow={matchedFlow}
      invite={matchedInvite}
      previewMode={isPreview}
      existingClient={isProgramJoin ? activeClient : undefined}
      targetProgram={isProgramJoin ? targetProgram : undefined}
      onClose={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/');
        }
      }}
      onCompleteNavigate={() => {
        if (isPreview) {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(provider)');
          }
          return;
        }
        if (isProgramJoin && targetProgram) {
          router.replace(`/program/${targetProgram.id}`);
          return;
        }
        completeWelcome();
        setRole('client');
        router.replace('/(client)');
      }}
    />
  );
}
