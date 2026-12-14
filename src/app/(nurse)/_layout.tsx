import { Tabs } from 'expo-router';
import { ClipboardList, MessageSquare, UserCheck } from 'lucide-react-native';
import React from 'react';

import { FloatingTabBar } from '@/components/ui/FloatingTabBar';
import { getTotalUnreadCount } from '@/engine/messagingEngine';
import { useApp } from '@/store/AppContext';

export default function NurseTabsLayout() {
  const { state, activeNurse } = useApp();

  const unreadMessages = activeNurse
    ? getTotalUnreadCount(
        state.messageThreads,
        state.messages,
        state.threadReadStates,
        { role: 'nurse', actorId: activeNurse.id },
      )
    : 0;

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'My Visits',
          tabBarIcon: ({ color, size, focused }) => (
            <ClipboardList size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarBadge: unreadMessages > 0 ? unreadMessages : undefined,
          tabBarIcon: ({ color, size, focused }) => (
            <MessageSquare size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Nurse Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <UserCheck size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
          ),
        }}
      />
    </Tabs>
  );
}
