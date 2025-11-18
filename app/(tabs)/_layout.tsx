import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Tabs } from 'expo-router';
import { useColorScheme } from 'react-native';

import { palette } from '@/theme/colors';

const icons: Record<string, React.ComponentProps<typeof FontAwesome>['name']> = {
  dashboard: 'dashboard',
  goals: 'check-square',
  health: 'heartbeat',
  finances: 'pie-chart',
  bills: 'bell',
  shopping: 'shopping-bag',
  subscriptions: 'repeat',
};

export default function TabLayout() {
  const isDark = useColorScheme() === 'dark';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: {
          backgroundColor: isDark ? '#111' : '#fff',
          borderTopColor: 'transparent',
          elevation: 8,
        },
        headerStyle: {
          backgroundColor: palette.background,
        },
        headerTitleStyle: {
          fontWeight: '700',
          color: palette.text,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <FontAwesome name={icons.dashboard} size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: 'Goals',
          tabBarIcon: ({ color }) => <FontAwesome name={icons.goals} size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="health"
        options={{
          title: 'Health',
          tabBarIcon: ({ color }) => <FontAwesome name={icons.health} size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="finances"
        options={{
          title: 'Finances',
          tabBarIcon: ({ color }) => <FontAwesome name={icons.finances} size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="bills"
        options={{
          title: 'Bills',
          tabBarIcon: ({ color }) => <FontAwesome name={icons.bills} size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: 'Shopping',
          tabBarIcon: ({ color }) => <FontAwesome name={icons.shopping} size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="subscriptions"
        options={{
          title: 'Subscriptions',
          tabBarIcon: ({ color }) => <FontAwesome name={icons.subscriptions} size={22} color={color} />,
        }}
      />
    </Tabs>
  );
}
