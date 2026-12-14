import { Tabs } from 'expo-router';
import { Calendar, Layers, MessageSquare, Sun, Syringe } from 'lucide-react-native';
import React from 'react';

import { FloatingTabBar } from '@/components/ui/FloatingTabBar';
import { getTotalUnreadCount } from '@/engine/messagingEngine';
import { useApp } from '@/store/AppContext';

export default function ClientTabsLayout() {
  const { state, activeClient } = useApp();

  const hasEnRouteVisit = state.appointments.some(
    (a) => a.clientId === activeClient.id && a.status === 'en_route',
  );
  const unreadMessages = getTotalUnreadCount(
    state.messageThreads,
    state.messages,
    state.threadReadStates,
    { role: 'client', actorId: activeClient.id },
  );

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size, focused }) => (
            <Sun size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
          ),
        }}
      />

      <Tabs.Screen
        name="peptides"
        options={{
          title: 'Peptides',
          tabBarIcon: ({ color, size, focused }) => (
            <Syringe size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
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
        name="book"
        options={{
          title: 'Visits',
          tabBarBadge: hasEnRouteVisit ? 1 : undefined,
          tabBarIcon: ({ color, size, focused }) => (
            <Calendar size={size} color={color} strokeWidth={focused ? 2.25 : 1.85} />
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
