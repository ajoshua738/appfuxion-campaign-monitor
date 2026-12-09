import NetInfo from '@react-native-community/netinfo';
import {
  focusManager,
  onlineManager,
  QueryClientProvider,
  type QueryClient,
} from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  createMemoryAlertStore,
  createSqliteAlertStore,
  type AlertStore,
} from '@/features/alerts/alertStore';
import { startAlertWatcher } from '@/features/alerts/alertWatcher';
import { notifyHighFailure, setUpNotifications } from '@/features/alerts/notifications';
import { settingsReady, useSettings } from '@/features/settings/settingsStore';
import { log } from '@/lib/log';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { StateMessage } from '@/ui/StateMessage';
import { statusColors } from '@/ui/theme';

import { createApiClient } from './api';
import {
  createMemoryCampaignCache,
  createSqliteCampaignCache,
  type CampaignCache,
} from './campaignCache';
import { createCampaignRepository, type CampaignRepository } from './campaignRepository';
import { getApiKey, loadApiKey } from './config';
import { openDatabase } from './db';
import { createQueryClient, queryKeys } from './queryClient';

// React Query pauses requests while the device has no network, and refetches on reconnect.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
);

// Polling stops while the app is in the background and resumes when it comes back.
focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener('change', (s) => setFocused(s === 'active'));
  return () => subscription.remove();
});

const RepositoryContext = createContext<CampaignRepository | null>(null);

export function useRepository(): CampaignRepository {
  const repository = useContext(RepositoryContext);
  if (!repository) throw new Error('useRepository must be used inside <DataProvider>');
  return repository;
}

interface Ready {
  queryClient: QueryClient;
  repository: CampaignRepository;
}

/**
 * Builds the data layer once at startup, then shows the app. The splash screen stays up
 * until the offline copy is loaded, so a cold start with no network still opens on data.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setUp()
      .then((value) => !cancelled && setReady(value))
      .catch((error: unknown) => {
        // e.g. the Keystore was unavailable. Say so instead of a blank screen for ever.
        log('data', `startup failed: ${String(error)}`);
        if (!cancelled) setFailed(true);
      })
      .finally(() => SplashScreen.hideAsync().catch(() => undefined));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (failed) {
    return (
      <Screen>
        <StateMessage
          icon="serverOff"
          iconColor={statusColors.highFailure.fg}
          iconBackground={statusColors.highFailure.bg}
          title="Campaign Monitor couldn't start"
          message="Something on this phone wasn't ready (secure storage or the database). It usually works on the second try."
        >
          <Button
            label="Try again"
            icon="refresh"
            onPress={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          />
        </StateMessage>
      </Screen>
    );
  }
  if (!ready) return null;
  return (
    <QueryClientProvider client={ready.queryClient}>
      <RepositoryContext.Provider value={ready.repository}>{children}</RepositoryContext.Provider>
    </QueryClientProvider>
  );
}

async function setUp(): Promise<Ready> {
  const queryClient = createQueryClient();
  await Promise.all([loadApiKey(), settingsReady()]);
  const api = createApiClient({
    getConfig: () => ({ baseUrl: useSettings.getState().baseUrl, apiKey: getApiKey() }),
    isDeviceOnline: () => onlineManager.isOnline(),
  });

  let cache: CampaignCache;
  let alertStore: AlertStore;
  try {
    const db = await openDatabase();
    cache = createSqliteCampaignCache(db);
    alertStore = createSqliteAlertStore(db);
  } catch (error) {
    // The app still works, just without an offline copy (and alerts may repeat after a restart).
    log('db', `unavailable, using memory only: ${String(error)}`);
    cache = createMemoryCampaignCache();
    alertStore = createMemoryAlertStore();
  }
  const repository = createCampaignRepository(api, cache);

  // Seed React Query with the saved copy, stamped with when it was really fetched, so the
  // UI can say "showing data from 12:01" instead of pretending it's fresh.
  const { campaigns, syncedAt } = await repository.loadCached();
  if (syncedAt !== null) {
    queryClient.setQueryData(queryKeys.campaigns, campaigns, { updatedAt: syncedAt });
    for (const c of campaigns) {
      queryClient.setQueryData(queryKeys.campaign(c.id), c, { updatedAt: syncedAt });
    }
  }
  // Before the first poll, so the first fresh list is already checked.
  await setUpNotifications().catch((error: unknown) => log('alerts', String(error)));
  try {
    await startAlertWatcher({
      queryClient,
      store: alertStore,
      notify: notifyHighFailure,
      isEnabled: () => useSettings.getState().alertsEnabled,
    });
  } catch (error) {
    // The dashboard matters more than the alerts: start without them rather than not at all.
    log('alerts', `watcher failed to start: ${String(error)}`);
  }
  // A new server address takes effect at once: refetch everything from it.
  useSettings.subscribe((state, previous) => {
    if (state.baseUrl !== previous.baseUrl) void queryClient.invalidateQueries();
  });
  log('data', `ready; ${campaigns.length} campaigns from cache`);
  return { queryClient, repository };
}
