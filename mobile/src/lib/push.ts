import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { removePushToken, savePushToken } from '../api/more';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

let current: string | null = null;

// Needs a real phone and an EAS project id (written to app.json by `eas init`).
// Without them the app works as before and members still get in-app alerts and email.
export async function registerPush() {
  const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
  if (Platform.OS === 'web' || !Device.isDevice || !projectId) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'Gym updates', importance: Notifications.AndroidImportance.HIGH });
    }
    const existing = await Notifications.getPermissionsAsync();
    const granted = existing.granted || (existing.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
    if (!granted) return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await savePushToken(data, Platform.OS as 'ios' | 'android');
    current = data;
  } catch (err) {
    console.warn('Push notifications are not available', err);
  }
}

// Call before the session ends, so the next person on this phone does not get these alerts.
export async function unregisterPush() {
  if (!current) return;
  const token = current;
  current = null;
  await removePushToken(token).catch(() => {});
}
