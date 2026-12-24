import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { Role } from '../api/types';
import { useWide } from '../hooks/useWide';
import { useAuth } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { fonts } from '../theme';
import { tapFeedback } from './Motion';

// `hidden` keeps a screen in the tab group, reached from a link instead of the bar.
type Tab = { name: string; title: string; icon: keyof typeof Ionicons.glyphMap; hidden?: boolean };

export function RoleTabs({ role, tabs }: { role: Role; tabs: Tab[] }) {
  const { status, user } = useAuth();
  const { colors, reduceMotion } = useTheme();
  const wide = useWide();
  const { bottom } = useSafeAreaInsets();

  if (status !== 'signedIn' || user?.role !== role) return <Redirect href="/" />;

  return (
    <Tabs
      screenListeners={{ tabPress: tapFeedback }}
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : 'shift',
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        // The default 49 points cuts off the labels.
        tabBarStyle: {
          // The sidebar takes over on a wide window.
          display: wide ? 'none' : 'flex',
          backgroundColor: colors.surface, borderTopColor: colors.border, height: 66 + bottom, paddingTop: 6,
        },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
        tabBarAllowFontScaling: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            ...(tab.hidden ? { href: null } : {}),
            tabBarAccessibilityLabel: tab.title,
            tabBarIconStyle: { width: 56, height: 32 },
            // The open tab gets a filled icon on a tinted pill.
            tabBarIcon: ({ focused }) => (
              <View
                style={{
                  width: 56,
                  height: 32,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: focused ? colors.accentSoft : 'transparent',
                }}
              >
                <Ionicons
                  name={focused ? (tab.icon.replace('-outline', '') as typeof tab.icon) : tab.icon}
                  size={22}
                  color={focused ? colors.accent : colors.textMuted}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
