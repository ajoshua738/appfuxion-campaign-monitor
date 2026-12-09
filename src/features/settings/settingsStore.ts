import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const LOCK_TIMEOUT_OPTIONS = [0, 30, 60, 300] as const;
export type LockTimeout = (typeof LOCK_TIMEOUT_OPTIONS)[number];

interface Settings {
  alertsEnabled: boolean;
  /** Seconds in the background before the app asks for the fingerprint again. */
  lockTimeoutSec: LockTimeout;
  /** Hide the screen in recent apps and block screenshots (Android FLAG_SECURE). */
  hideInRecents: boolean;
  /** The list's "allow notifications" prompt was dismissed. */
  alertPromptDismissed: boolean;
}

interface Actions {
  setAlertsEnabled: (on: boolean) => void;
  setLockTimeout: (seconds: LockTimeout) => void;
  setHideInRecents: (on: boolean) => void;
  dismissAlertPrompt: () => void;
}

const defaults: Settings = {
  alertsEnabled: true,
  lockTimeoutSec: 30,
  hideInRecents: true,
  alertPromptDismissed: false,
};

/** App preferences, kept across restarts. The server and its key are build config, not settings. */
export const useSettings = create<Settings & Actions>()(
  persist(
    (set) => ({
      ...defaults,
      setAlertsEnabled: (alertsEnabled) => set({ alertsEnabled }),
      setLockTimeout: (lockTimeoutSec) => set({ lockTimeoutSec }),
      setHideInRecents: (hideInRecents) => set({ hideInRecents }),
      dismissAlertPrompt: () => set({ alertPromptDismissed: true }),
    }),
    {
      name: 'settings',
      // v2 dropped the editable server address.
      version: 2,
      storage: createJSONStorage(() => Storage),
      migrate: (persisted) => {
        const { baseUrl: _dropped, ...rest } = (persisted ?? {}) as Partial<Settings> & {
          baseUrl?: string;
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
