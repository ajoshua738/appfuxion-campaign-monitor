import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_BASE_URL } from '@/data/config';

export const LOCK_TIMEOUT_OPTIONS = [0, 30, 60, 300] as const;
export type LockTimeout = (typeof LOCK_TIMEOUT_OPTIONS)[number];

interface Settings {
  baseUrl: string;
  alertsEnabled: boolean;
  /** Seconds in the background before the app asks for the fingerprint again. */
  lockTimeoutSec: LockTimeout;
  /** Hide the screen in recent apps and block screenshots (Android FLAG_SECURE). */
  hideInRecents: boolean;
  /** The list's "allow notifications" prompt was dismissed. */
  alertPromptDismissed: boolean;
}

interface Actions {
  setBaseUrl: (url: string) => void;
  setAlertsEnabled: (on: boolean) => void;
  setLockTimeout: (seconds: LockTimeout) => void;
  setHideInRecents: (on: boolean) => void;
  dismissAlertPrompt: () => void;
}

const defaults: Settings = {
  baseUrl: DEFAULT_BASE_URL,
  alertsEnabled: true,
  lockTimeoutSec: 30,
  hideInRecents: true,
  alertPromptDismissed: false,
};

/** App preferences, kept across restarts. Nothing secret lives here; the API key is in SecureStore. */
export const useSettings = create<Settings & Actions>()(
  persist(
    (set) => ({
      ...defaults,
      setBaseUrl: (baseUrl) => set({ baseUrl }),
      setAlertsEnabled: (alertsEnabled) => set({ alertsEnabled }),
      setLockTimeout: (lockTimeoutSec) => set({ lockTimeoutSec }),
      setHideInRecents: (hideInRecents) => set({ hideInRecents }),
      dismissAlertPrompt: () => set({ alertPromptDismissed: true }),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => Storage),
    },
  ),
);

/** Resolves once saved settings are loaded, so the first request uses the saved server. */
export function settingsReady(): Promise<void> {
  if (useSettings.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useSettings.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });
}

/**
 * Checks a typed server address. Returns it tidied (no trailing slash), or a reason it can't
 * be used.
 */
export function parseBaseUrl(
  input: string,
): { ok: true; url: string } | { ok: false; reason: string } {
  if (!/^https?:\/\//i.test(input.trim())) {
    return { ok: false, reason: 'Start with http:// or https://' };
  }
  const trimmed = input.trim().replace(/\/+$/, '');
  try {
    const url = new URL(trimmed);
    if (!url.hostname) return { ok: false, reason: 'Add a host name or IP address' };
  } catch {
    return { ok: false, reason: "That isn't a valid address" };
  }
  return { ok: true, url: trimmed };
}
