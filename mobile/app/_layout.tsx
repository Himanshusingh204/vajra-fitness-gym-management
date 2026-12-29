import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
} from '@expo-google-fonts/outfit';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { queryClient } from '@/lib/queryClient';
import { AppMaintenance } from '@/components/AppMaintenance';
import { DesktopAlerts } from '@/components/DesktopAlerts';
import { OfflineBar } from '@/components/OfflineBar';
import { LiveUpdates } from '@/components/LiveUpdates';
import { NotificationTaps } from '@/components/NotificationTaps';
import { Sidebar } from '@/components/Sidebar';
import { useWide } from '@/hooks/useWide';
import { desktop } from '@/lib/desktop';
import { homePath } from '@/lib/roles';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { ThemeProvider, useTheme } from '@/providers/ThemeProvider';
import { fonts } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Navigator() {
  const { colors, scheme, reduceMotion } = useTheme();
  const { status, user } = useAuth();
  const wide = useWide();
  // Platform admins and trainers waiting for approval have nowhere to go yet.
  const ready = status === 'signedIn' && !!user && !['/web-only', '/awaiting-approval'].includes(homePath(user));
  const router = useRouter();

  // When a session ends, close whatever was open on top and go back to the start.
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (status === 'signedOut' && wasSignedIn.current) {
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    }
    wasSignedIn.current = status === 'signedIn';
  }, [status, router]);

  useEffect(() => {
    if (Platform.OS !== 'web') SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  return (
    <>
      {Platform.OS !== 'web' && <NotificationTaps />}
      {ready && <LiveUpdates key={user.id} />}
      {desktop && ready && <DesktopAlerts key={user.id} user={user} />}
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
        {wide && ready && <Sidebar user={user} />}
        <View style={{ flex: 1 }}>
          {ready && <OfflineBar key={user.id} />}
          <Stack
            screenOptions={{
              headerShown: false,
              animation: reduceMotion ? 'none' : 'default',
              contentStyle: { backgroundColor: colors.background },
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.accent,
              headerTitleStyle: { fontFamily: fonts.semibold, color: colors.text },
              headerBackButtonDisplayMode: 'minimal',
              headerTransparent: false,
            }}
          >
            <Stack.Screen name="gyms/[id]" options={{ headerShown: true, title: 'Gym' }} />
            <Stack.Screen name="members/[id]" options={{ headerShown: true, title: 'Member' }} />
            <Stack.Screen name="my-gyms" options={{ headerShown: true, title: 'My gyms' }} />
            <Stack.Screen name="clients/[id]" options={{ headerShown: true, title: 'Client' }} />
            <Stack.Screen name="new-workout" options={{ headerShown: true, title: 'New workout', presentation: 'modal' }} />
            <Stack.Screen name="notifications" options={{ headerShown: true, title: 'Notifications' }} />
            <Stack.Screen name="classes" options={{ headerShown: true, title: 'Group classes' }} />
            <Stack.Screen name="book-trainer" options={{ headerShown: true, title: 'Personal training' }} />
            <Stack.Screen name="tracker" options={{ headerShown: true, title: 'Daily tracker' }} />
            <Stack.Screen name="progress" options={{ headerShown: true, title: 'My progress' }} />
            <Stack.Screen name="nutrition" options={{ headerShown: true, title: 'Nutrition' }} />
            <Stack.Screen name="delete-account" options={{ headerShown: true, title: 'Delete account' }} />
            <Stack.Screen name="outbox" options={{ headerShown: true, title: 'Waiting to be sent' }} />
            <Stack.Screen name="change-password" options={{ headerShown: true, title: 'Change password' }} />
          </Stack>
        </View>
      </View>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold, BebasNeue_400Regular });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  // If fonts fail to load the system font is an acceptable fallback.
  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <AppMaintenance>
              <Navigator />
            </AppMaintenance>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
