import { CalendarPlus, Layers, Link2, UserPlus } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { DetailSheet } from '@/components/ui/DetailSheet';
import { InsetGroup } from '@/components/ui/InsetGroup';
import { ListRow } from '@/components/ui/ListRow';
import { Palette } from '@/constants/palette';

interface ProviderQuickActionsSheetProps {
  visible: boolean;
  onClose: () => void;
  onDispatchVisit: () => void;
  onAddClient: () => void;
  onNewProgram: () => void;
  onOpenFlows: () => void;
}

export function ProviderQuickActionsSheet({
  visible,
  onClose,
  onDispatchVisit,
  onAddClient,
  onNewProgram,
  onOpenFlows,
}: ProviderQuickActionsSheetProps) {
  return (
    <DetailSheet
      visible={visible}
      onClose={onClose}
      title="Quick Actions"
      subtitle="Run core practice operations in one tap"
    >
      <View className="pt-1">
        <InsetGroup dividerInset={56}>
          <ListRow
            title="Dispatch Mobile Nurse or Video Visit"
            subtitle="Assign a concierge clinician and time window"
            leading={
              <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-50">
                <CalendarPlus size={17} color={Palette.brand700} />
              </View>
            }
            showChevron
            onPress={() => {
              onClose();
              onDispatchVisit();
            }}
          />
          <ListRow
            title="Add Client or Share Invite Link"
            subtitle="Create a client profile or send a qualification link"
            leading={
              <View className="h-9 w-9 items-center justify-center rounded-full bg-stone">
                <UserPlus size={17} color={Palette.forest} />
              </View>
            }
            showChevron
            onPress={() => {
              onClose();
              onAddClient();
            }}
          />
          <ListRow
            title="Create New Care Program"
            subtitle="Build a structured protocol or custom client plan"
            leading={
              <View className="h-9 w-9 items-center justify-center rounded-full bg-stone">
                <Layers size={17} color={Palette.forest} />
              </View>
            }
            showChevron
            onPress={() => {
              onClose();
              onNewProgram();
            }}
          />
          <ListRow
            title="Qualification Flows Studio"
            subtitle="Customize intake forms and track invite links"
            leading={
              <View className="h-9 w-9 items-center justify-center rounded-full bg-blue-bg">
                <Link2 size={17} color={Palette.blueText} />
              </View>
            }
            showChevron
            onPress={() => {
              onClose();
              onOpenFlows();
            }}
          />
        </InsetGroup>
      </View>
    </DetailSheet>
  );
}
