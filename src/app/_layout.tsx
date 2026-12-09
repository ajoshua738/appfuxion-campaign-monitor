import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { DataProvider } from '@/data/DataProvider';
import { AlertTapHandler } from '@/features/alerts/AlertTapHandler';
import { LockGate } from '@/features/lock/LockGate';
import { colors } from '@/ui/theme';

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
      </DataProvider>
    </LockGate>
  );
}
