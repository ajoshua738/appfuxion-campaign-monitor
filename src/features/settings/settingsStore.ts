import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const LOCK_TIMEOUT_OPTIONS = [0, 30, 60, 300] as const;
export type LockTimeout = (typeof LOCK_TIMEOUT_OPTIONS)[number];

interface Settings {
  /** Seconds in the background before the app asks for the fingerprint again. */
  lockTimeoutSec: LockTimeout;
  /** Hide the screen in recent apps and block screenshots (Android FLAG_SECURE). */
  hideInRecents: boolean;
}

interface Actions {
  setLockTimeout: (seconds: LockTimeout) => void;
  setHideInRecents: (on: boolean) => void;
}

const defaults: Settings = {
  lockTimeoutSec: 30,
  hideInRecents: true,
};

/** App preferences, kept across restarts. The server and its key are build config, not settings. */
export const useSettings = create<Settings & Actions>()(
  persist(
    (set) => ({
      ...defaults,
      setLockTimeout: (lockTimeoutSec) => set({ lockTimeoutSec }),
      setHideInRecents: (hideInRecents) => set({ hideInRecents }),
    }),
    {
      name: 'settings',
      // v2 dropped the editable server address; v3 the alerts switch (alerts are always on).
      version: 3,
      storage: createJSONStorage(() => Storage),
      migrate: (persisted) => {
        const {
          baseUrl: _url,
          alertsEnabled: _alerts,
          alertPromptDismissed: _prompt,
          ...rest
        } = (persisted ?? {}) as Partial<Settings> & {
          baseUrl?: string;
          alertsEnabled?: boolean;
          alertPromptDismissed?: boolean;
        };
        return rest as Settings & Actions;
      },
    },
  ),
);

/** Resolves once saved settings are loaded, so startup uses them (lock timeout, privacy). */
export function settingsReady(): Promise<void> {
  if (useSettings.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useSettings.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });
}
