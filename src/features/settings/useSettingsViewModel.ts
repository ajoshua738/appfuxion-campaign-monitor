import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { createApiClient } from '@/data/api';
import type { CachedCampaigns } from '@/data/campaignCache';
import { getApiKey, saveApiKey } from '@/data/config';
import { useRepository } from '@/data/DataProvider';
import { AppError } from '@/data/errors';

import { parseBaseUrl, useSettings } from './settingsStore';
import { useNotificationPermission } from './useNotificationPermission';

type TestState =
  | { kind: 'idle' }
  | { kind: 'testing' }
  | { kind: 'ok'; latencyMs: number }
  | { kind: 'failed'; message: string };

export function useSettingsViewModel() {
  const settings = useSettings();
  const repository = useRepository();
  const permission = useNotificationPermission();

  const [urlDraft, setUrlDraft] = useState(settings.baseUrl);
  const [keyDraft, setKeyDraft] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [test, setTest] = useState<TestState>({ kind: 'idle' });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cache, setCache] = useState<CachedCampaigns | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    void repository.loadCached().then(setCache);
  }, [repository]);

  const dirty = urlDraft.trim() !== settings.baseUrl || keyDraft.length > 0;

  /** Tries the typed address and key without saving them. */
  async function testConnection() {
    const parsed = parseBaseUrl(urlDraft);
    if (!parsed.ok) {
      setUrlError(parsed.reason);
      return;
    }
    setUrlError(null);
    setTest({ kind: 'testing' });
    const api = createApiClient({
      getConfig: () => ({ baseUrl: parsed.url, apiKey: keyDraft || getApiKey() }),
    });
    try {
      const { latencyMs } = await api.checkAccess();
      setTest({ kind: 'ok', latencyMs });
    } catch (error) {
      setTest({ kind: 'failed', message: (error as AppError).message });
    }
  }

  async function save() {
    const parsed = parseBaseUrl(urlDraft);
    if (!parsed.ok) {
      setUrlError(parsed.reason);
      return;
    }
    setUrlError(null);
    setSaveError(null);
    if (keyDraft) {
      try {
        await saveApiKey(keyDraft.trim());
      } catch {
        // Nothing is half-saved: the address waits until the key is stored.
        setSaveError("Couldn't save the API key on this phone. Try again.");
        return;
      }
    }
    setKeyDraft('');
    setUrlDraft(parsed.url);
    settings.setBaseUrl(parsed.url);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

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
    urlDraft,
    setUrlDraft: (v: string) => {
      setUrlDraft(v);
      setUrlError(null);
      setTest({ kind: 'idle' });
    },
    keyDraft,
    setKeyDraft: (v: string) => {
      setKeyDraft(v);
      setTest({ kind: 'idle' });
    },
    keyHint: `Saved key ends in …${getApiKey().slice(-4)}`,
    urlError,
    test,
    testConnection,
    dirty,
    saved,
    saveError,
    save,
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
