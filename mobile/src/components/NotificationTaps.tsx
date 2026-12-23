import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useAuth } from '../providers/AuthProvider';

// Opens the notification list when a push is tapped, including the tap that started the app.
export function NotificationTaps() {
  const response = Notifications.useLastNotificationResponse();
  const { status } = useAuth();
  const router = useRouter();
  const id = response?.notification.request.identifier;

  useEffect(() => {
    if (!id || status !== 'signedIn') return;
    Notifications.clearLastNotificationResponse();
    router.push('/notifications');
  }, [id, status, router]);
  return null;
}
