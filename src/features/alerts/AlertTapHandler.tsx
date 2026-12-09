import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { campaignIdOf } from './notifications';

/** Opens the campaign when an alert is tapped, including the tap that launched the app. */
export function AlertTapHandler() {
  const router = useRouter();

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse) => {
      const id = campaignIdOf(response);
      if (!id) return;
      // navigate, not push: tapping twice doesn't stack the same screen twice.
      router.navigate({ pathname: '/campaign/[id]', params: { id } });
      Notifications.clearLastNotificationResponse();
    };
    const launch = Notifications.getLastNotificationResponse();
    if (launch) open(launch);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [router]);

  return null;
}
