import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

/**
 * - allowed: alerts can show
 * - ask: never asked yet, so the system dialog can be shown
 * - blocked: refused; only the system settings can change it
 */
export type NotificationPermission = 'unknown' | 'allowed' | 'ask' | 'blocked';

/** Notification permission, re-read whenever the app comes back (e.g. from system settings). */
export function useNotificationPermission() {
  const [status, setStatus] = useState<NotificationPermission>('unknown');
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    let active = true;
    const read = () =>
      Notifications.getPermissionsAsync()
        .then((p) => active && setStatus(toStatus(p)))
        .catch(() => undefined);
    void read();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void read());
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return {
    status,
    requesting,
    /** Shows the system dialog if it may still be shown, otherwise opens the app's settings. */
    async fix() {
      if (status === 'blocked') {
        await Linking.openSettings().catch(() => undefined);
        return;
      }
      setRequesting(true);
      try {
        setStatus(toStatus(await Notifications.requestPermissionsAsync()));
      } catch {
        // The dialog couldn't be shown; Android settings still can.
        await Linking.openSettings().catch(() => undefined);
      } finally {
        setRequesting(false);
      }
    },
  };
}

function toStatus(p: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (p.granted) return 'allowed';
  return p.canAskAgain ? 'ask' : 'blocked';
}
