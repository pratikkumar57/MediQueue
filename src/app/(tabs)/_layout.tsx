import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/tokens';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Hospitals',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="search-outline" size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="tokens"
        options={{
          title: 'My Tokens',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="ticket-outline" size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={typeof color === "string" ? color : undefined} />
          ),
        }}
      />
    </Tabs>
  );
}
