import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { DataProvider } from '@/data/DataProvider';
import { AlertTapHandler } from '@/features/alerts/AlertTapHandler';
import { LockGate } from '@/features/lock/LockGate';
import { PermissionFlow } from '@/features/permission/PermissionFlow';
import { log } from '@/lib/log';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { StateMessage } from '@/ui/StateMessage';
import { colors, statusColors } from '@/ui/theme';

// DataProvider hides it once the offline copy is loaded.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  return (
    <LockGate>
      <DataProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        />
        <AlertTapHandler />
        <PermissionFlow />
      </DataProvider>
    </LockGate>
  );
}

/**
 * Shown instead of a red screen or a crash when something throws while rendering. It shows no
 * tenant data, so it is safe even though it replaces the lock.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  log('crash', `${error.name}: ${error.message}`);
  return (
    <Screen>
      <StateMessage
        icon="atRisk"
        iconColor={statusColors.highFailure.fg}
        iconBackground={statusColors.highFailure.bg}
        title="Something went wrong"
        message="The app hit an unexpected problem. Your data is safe; try again."
        detail={__DEV__ ? error.message : undefined}
      >
        <Button label="Try again" icon="refresh" onPress={() => void retry()} />
      </StateMessage>
    </Screen>
  );
}
