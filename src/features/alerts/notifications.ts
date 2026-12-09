import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Campaign } from '@/data/schemas';
import { formatCount, formatPercent } from '@/lib/format';
import { failureRate } from '@/lib/health';

export const ALERT_CHANNEL_ID = 'campaign-alerts';

/** Shows alerts as banners even while the app is open. Call once at startup. */
export async function setUpNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ALERT_CHANNEL_ID, {
      name: 'Campaign alerts',
      description: 'When a campaign passes 20% failed messages',
      importance: AndroidImportance.HIGH,
      // Tenant and campaign names stay off the lock screen until the phone is unlocked.
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
  }
}

/** Posts the local alert for a campaign. Its id is reused, so a repeat replaces, not stacks. */
export async function notifyHighFailure(campaign: Campaign): Promise<void> {
  // Without permission the system drops the notification silently. Throwing leaves the campaign
  // unrecorded, so the alert still fires on the first poll after notifications are allowed.
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) throw new Error('notifications not allowed');
  const processed = campaign.sentCount + campaign.failedCount;
  await Notifications.scheduleNotificationAsync({
    identifier: `high-failure-${campaign.id}`,
    content: {
      title: `High failure: ${campaign.name}`,
      body: `${campaign.tenantName} · ${formatPercent(failureRate(campaign))} of ${formatCount(processed)} messages failed. Tap to see the campaign.`,
      data: { campaignId: campaign.id },
    },
    trigger: Platform.OS === 'android' ? { channelId: ALERT_CHANNEL_ID } : null,
  });
}

/** The campaign an alert points to, if this notification is one of ours. */
export function campaignIdOf(response: Notifications.NotificationResponse): string | null {
  const id = response.notification.request.content.data?.campaignId;
  return typeof id === 'string' ? id : null;
}
