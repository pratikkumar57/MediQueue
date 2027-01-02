import { Platform } from 'react-native';

let configured = false;

async function getNotifications() {
  if (Platform.OS === 'web') return null;
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const Notifications = await getNotifications();
  if (!Notifications) return false;

  if (!configured) {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('mediqueue-alerts', {
        name: 'MediQueue Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    configured = true;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === 'granted';
}

export async function notifyTurnApproaching(tokenCode: string, aheadCount: number) {
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  const ok = await ensureNotificationPermission();
  if (!ok) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Token ${tokenCode} is almost up!`,
      body: `Only ${aheadCount} patient(s) ahead of you. Please stay near the OPD counter.`,
      ...(Platform.OS === 'android' ? { channelId: 'mediqueue-alerts' } : {}),
    },
    trigger: null,
  });
  return true;
}

export async function notifyPaymentStatus(tokenCode: string, status: 'VERIFIED' | 'REJECTED') {
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  const ok = await ensureNotificationPermission();
  if (!ok) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: status === 'VERIFIED' ? `UPI Payment Verified (${tokenCode})` : `UPI Payment Issue (${tokenCode})`,
      body:
        status === 'VERIFIED'
          ? 'Your payment is confirmed. You can proceed to the queue.'
          : 'Your payment could not be verified. Please check with the hospital counter.',
      ...(Platform.OS === 'android' ? { channelId: 'mediqueue-alerts' } : {}),
    },
    trigger: null,
  });
  return true;
}
