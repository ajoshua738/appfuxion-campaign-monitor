import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import type { CachedCampaigns } from '@/data/campaignCache';
import { apiConfig } from '@/data/config';
import { useRepository } from '@/data/DataProvider';

import { useSettings } from './settingsStore';
import { useNotificationPermission } from './useNotificationPermission';

export function useSettingsViewModel() {
  const settings = useSettings();
  const repository = useRepository();
  const permission = useNotificationPermission();

  const [cache, setCache] = useState<CachedCampaigns | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    void repository.loadCached().then(setCache);
  }, [repository]);

  function clearOfflineCopy() {
    Alert.alert(
      'Clear the offline copy?',
      'Campaigns saved on this phone are deleted. They download again the next time the app is online.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            setClearing(true);
            try {
              await repository.clearCache();
              setCache(await repository.loadCached());
            } catch {
              Alert.alert("Couldn't clear the offline copy", 'Try again in a moment.');
            } finally {
              setClearing(false);
            }
          },
        },
      ],
    );
  }

  return {
    /** Read-only: set at build time from .env, never typed in on the phone. */
    serverUrl: apiConfig.baseUrl,
    alertsEnabled: settings.alertsEnabled,
    setAlertsEnabled: settings.setAlertsEnabled,
    lockTimeoutSec: settings.lockTimeoutSec,
    setLockTimeout: settings.setLockTimeout,
    hideInRecents: settings.hideInRecents,
    setHideInRecents: settings.setHideInRecents,
    permission,
    cache,
    clearing,
    clearOfflineCopy,
  };
}
