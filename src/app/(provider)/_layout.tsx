import { Tabs } from 'expo-router';
import { Layers, LayoutGrid, MessageSquare, Stethoscope, Users } from 'lucide-react-native';
import React from 'react';

import { FloatingTabBar } from '@/components/ui/FloatingTabBar';
import { getTotalUnreadCount } from '@/engine/messagingEngine';
import { useApp } from '@/store/AppContext';
import { PROVIDER_SENDER_ID } from '@/types/messaging';

export default function ProviderTabsLayout() {
  const { state } = useApp();

  const pendingCount = state.clients.filter((c) => c.status === 'pending_review').length;
  const enRouteCount = state.appointments.filter((a) => a.status === 'en_route').length;
  const unreadMessages = getTotalUnreadCount(
    state.messageThreads,
    state.messages,
    state.threadReadStates,
    { role: 'provider', actorId: PROVIDER_SENDER_ID },
  );

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Overview',
          tabBarIcon: ({ color, size, focused }) => (
            <LayoutGrid size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
          ),
        }}
      />

      <Tabs.Screen
        name="clients"
        options={{
          title: 'Clients',
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarIcon: ({ color, size, focused }) => (
            <Users size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
          ),
        }}
      />

      <Tabs.Screen
        name="programs"
        options={{
          title: 'Programs',
          tabBarIcon: ({ color, size, focused }) => (
            <Layers size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
          ),
        }}
      />

      <Tabs.Screen
        name="nurses"
        options={{
          title: 'Dispatch',
          tabBarBadge: enRouteCount > 0 ? enRouteCount : undefined,
          tabBarIcon: ({ color, size, focused }) => (
            <Stethoscope size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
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
    </Tabs>
  );
}
