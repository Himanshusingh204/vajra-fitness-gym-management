import { Redirect, Stack } from 'expo-router';
import { PlanGate } from '@/components/PlanGate';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { fonts } from '@/theme';

export default function ManageLayout() {
  const { status, user } = useAuth();
  const { colors } = useTheme();
  if (status !== 'signedIn' || user?.role !== 'GYM_ADMIN') return <Redirect href="/" />;
  return (
    <Stack
      screenLayout={({ children, route }) => <PlanGate screen={route.name}>{children}</PlanGate>}
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.accent,
        headerTitleStyle: { fontFamily: fonts.semibold, color: colors.text },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="reminders" options={{ title: 'Reminders' }} />
      <Stack.Screen name="bookings" options={{ title: 'Bookings' }} />
      <Stack.Screen name="plans" options={{ title: 'Plans' }} />
      <Stack.Screen name="team" options={{ title: 'Team' }} />
      <Stack.Screen name="reports" options={{ title: 'Reports' }} />
      <Stack.Screen name="business" options={{ title: 'Profit & loss' }} />
      <Stack.Screen name="shop" options={{ title: 'Shop' }} />
      <Stack.Screen name="purchases" options={{ title: 'Supplier orders' }} />
      <Stack.Screen name="enquiries" options={{ title: 'Enquiries' }} />
      <Stack.Screen name="add-member" options={{ title: 'Add a member' }} />
      <Stack.Screen name="expenses" options={{ title: 'Expenses' }} />
    </Stack>
  );
}
