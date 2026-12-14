import { Image } from 'expo-image';
import {
  CheckCircle2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConciergeMessageSheet } from '@/components/ui/ConciergeMessageSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { ScrimOverlay } from '@/components/ui/ScrimOverlay';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { TodayHeader } from '@/components/ui/TodayHeader';
import { getNursePortrait, getSirLarryPortrait } from '@/constants/mediaCatalog';
import { Palette } from '@/constants/palette';
import { useResponsive } from '@/hooks/useResponsive';
import { dialCareContact, getCareContact, triggerHaptic } from '@/lib/conciergeActions';
import { useApp } from '@/store/AppContext';

const FIELD_CHECKLIST = [
  'Verify client name, approved peptide vial & dosage before drawing',
  'Confirm cold-chain temperature (2–8 °C) during transit',
  'Rotate subcutaneous injection site and sanitize with alcohol swab',
  'Document site & tolerance note immediately to sync Sir Larry’s record',
];

const CARD_SHADOW = {
  shadowColor: '#0F1A14',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 16,
  elevation: 3,
} as const;

export default function NurseProfileScreen() {
  const { activeNurse, toggleNurseAvailability } = useApp();
  const { isTablet, tabBarBottomClearance } = useResponsive();
  const [messageOpen, setMessageOpen] = useState(false);

  const sirLarryContact = getCareContact('sir-larry');

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: tabBarBottomClearance }}
        showsVerticalScrollIndicator={false}
      >
        <TodayHeader eyebrow="Concierge Clinician" title="Nurse Profile" />

        <ResponsiveContainer style={{ gap: isTablet ? 28 : 24, paddingTop: 4 }}>
          {/* TOP PROFILE BAND: 2-Column Side-by-Side on iPad so portrait never over-stretches */}
          <View
            style={
              isTablet
                ? { flexDirection: 'row', gap: 20, alignItems: 'stretch' }
                : { gap: 24 }
            }
          >
            {/* FULL-BLEED EDITORIAL PORTRAIT HERO */}
            <View
              style={[
                CARD_SHADOW,
                isTablet ? { width: 310, minHeight: 320 } : { height: 296 },
              ]}
              className="relative overflow-hidden rounded-[28px] bg-stone"
            >
              <Image
                source={getNursePortrait(activeNurse.id, activeNurse.fullName)}
                contentFit="cover"
                contentPosition="top"
                transition={240}
                style={StyleSheet.absoluteFill}
              />
              <ScrimOverlay variant="portrait" tint="#0A1B14" />

              <View className="flex-1 justify-between p-5">
                <View className="flex-row items-center justify-between gap-2">
                  {activeNurse.licenseNumber ? (
                    <View
                      style={{ backgroundColor: 'rgba(246, 244, 239, 0.92)' }}
                      className="flex-row items-center gap-1.5 rounded-full px-3 py-1"
                    >
                      <ShieldCheck size={12} color={Palette.brand700} />
                      <Text className="font-sans-bold text-[11px] text-forest">
                        {activeNurse.licenseNumber}
                      </Text>
                    </View>
                  ) : (
                    <View />
                  )}

                  <View
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
                    className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                  >
                    <Star size={11} color="#B47214" fill="#B47214" />
                    <Text
                      style={{ fontVariant: ['tabular-nums'] }}
                      className="font-sans-bold text-[12px] text-ink"
                    >
                      {activeNurse.rating.toFixed(2)}
                    </Text>
                    <Text className="font-sans text-[11px] text-ink-secondary">
                      · {activeNurse.completedVisits}
                    </Text>
                  </View>
                </View>

                <View className="gap-1">
                  <View className="flex-row items-center gap-1.5">
                    <View
                      className={`h-2 w-2 rounded-full ${
                        activeNurse.available ? 'bg-brand-300' : 'bg-white/50'
                      }`}
                    />
                    <Text className="font-sans-semibold text-[11.5px] uppercase tracking-[0.8px] text-brand-200">
                      {activeNurse.available ? 'On Duty · Accepting Visits' : 'Off Duty'}
                    </Text>
                  </View>
                  <Text className="font-serif text-[28px] leading-[33px] text-white">
                    {activeNurse.fullName}
                  </Text>
                  <Text className="font-sans text-[13.5px] text-white/85">
                    {activeNurse.credentials}
                  </Text>
                </View>
              </View>
            </View>

            {/* AVAILABILITY & COVERAGE */}
            <View style={isTablet ? { flex: 1, justifyContent: 'space-between' } : undefined}>
              <SectionHeader title="Shift & Coverage" />
              <InsetGroup>
                <View className="flex-row items-center justify-between gap-3 px-4 py-3.5">
                  <View className="flex-1 gap-0.5">
                    <Text className="font-sans-semibold text-[15px] text-ink">
                      Available for New Bookings
                    </Text>
                    <Text className="font-sans text-[13px] text-ink-secondary">
                      Toggle off when off-shift or traveling
                    </Text>
                  </View>
                  <Switch
                    value={activeNurse.available}
                    onValueChange={() => {
                      triggerHaptic('selection');
                      toggleNurseAvailability(activeNurse.id);
                    }}
                    trackColor={{ false: '#CBD5E1', true: Palette.brand600 }}
                    thumbColor="#FFFFFF"
                  />
                </View>
                <ListRow
                  title="Service Area"
                  subtitle={activeNurse.serviceArea}
                  leading={<MapPin size={17} color={Palette.brand700} />}
                />
                <ListRow title="Clinical Specialty" subtitle={activeNurse.specialty} />
                <ListRow title="Bio" subtitle={activeNurse.bio} />
              </InsetGroup>
            </View>
          </View>

          {/* REAL CLINICAL DIRECTOR ESCALATION CARD */}
          <View>
            <SectionHeader title="Clinical Escalation" />
            <View
              style={CARD_SHADOW}
              className="flex-row items-center justify-between gap-3 rounded-[22px] border border-border/80 bg-white p-4"
            >
              <View className="flex-1 flex-row items-center gap-3">
                <View className="h-12 w-12 overflow-hidden rounded-full border border-border bg-stone">
                  <Image
                    source={getSirLarryPortrait()}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="font-sans-semibold text-[14.5px] text-ink">Sir Larry, NP</Text>
                  <Text numberOfLines={1} className="font-sans text-[12.5px] text-ink-secondary">
                    Direct dosing & safety escalation
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() =>
                    void dialCareContact({
                      name: sirLarryContact.name,
                      phone: sirLarryContact.phone,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Call Sir Larry"
                  className="h-10 w-10 items-center justify-center rounded-full border border-border bg-surface active:bg-stone"
                >
                  <Phone size={15} color={Palette.forest} />
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerHaptic('light');
                    setMessageOpen(true);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Message Sir Larry"
                  className="h-10 flex-row items-center gap-1.5 rounded-full bg-forest px-3.5 active:bg-forest-soft"
                >
                  <MessageCircle size={14} color="#FFFFFF" />
                  <Text className="font-sans-semibold text-[12.5px] text-white">Note</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* CONCIERGE VISIT STANDARDS */}
          <View>
            <SectionHeader title="Concierge Visit Standards" meta="Required" />
            <InsetGroup>
              {FIELD_CHECKLIST.map((item) => (
                <View key={item} className="flex-row items-start gap-3 px-4 py-3.5">
                  <CheckCircle2
                    size={16}
                    color={Palette.brand700}
                    style={{ marginTop: 2 }}
                  />
                  <Text className="flex-1 font-sans text-[14px] leading-[20px] text-ink">
                    {item}
                  </Text>
                </View>
              ))}
            </InsetGroup>
          </View>
        </ResponsiveContainer>
      </ScrollView>

      <ConciergeMessageSheet
        visible={messageOpen}
        onClose={() => setMessageOpen(false)}
        recipientId="sir-larry"
        recipientName="Sir Larry, NP"
        contextSubtitle="Clinical Director · Nurse Escalation Channel"
        clientFirstName={activeNurse.fullName.split(' ')[0]}
      />
    </SafeAreaView>
  );
}
