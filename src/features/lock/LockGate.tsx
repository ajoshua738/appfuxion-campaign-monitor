import * as ScreenCapture from 'expo-screen-capture';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '@/features/settings/settingsStore';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { colors, spacing, statusColors } from '@/ui/theme';

import { useAppLock } from './useAppLock';

const UnlockedContext = createContext(false);

/** True once the person has unlocked, so nothing (like a permission prompt) shows over the lock. */
export function useUnlocked(): boolean {
  return useContext(UnlockedContext);
}

/**
 * Covers the app until it's unlocked. The app stays mounted underneath, so polling, alerts and
 * a notification tap's navigation carry on, and unlocking lands where the person left off.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const lock = useAppLock();
  const locked = lock.status !== 'unlocked';
  useScreenPrivacy();

  return (
    <View style={styles.fill}>
      {/* Hidden from TalkBack too while locked, not just covered. */}
      <View
        style={styles.fill}
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={locked}
      >
        <UnlockedContext.Provider value={!locked}>{children}</UnlockedContext.Provider>
      </View>
      {locked ? <LockScreen lock={lock} /> : null}
    </View>
  );
}

/**
 * Android: FLAG_SECURE, so the app is blank in recent apps and can't be captured. iOS has no
 * single switch: screen capture is blocked, and the app switcher snapshot is blurred.
 */
function useScreenPrivacy() {
  const hide = useSettings((s) => s.hideInRecents);
  useEffect(() => {
    const changes = hide
      ? [
          ScreenCapture.preventScreenCaptureAsync('privacy'),
          Platform.OS === 'ios' ? ScreenCapture.enableAppSwitcherProtectionAsync(1) : null,
        ]
      : [
          ScreenCapture.allowScreenCaptureAsync('privacy'),
          Platform.OS === 'ios' ? ScreenCapture.disableAppSwitcherProtectionAsync() : null,
        ];
    for (const change of changes) change?.catch(() => undefined);
  }, [hide]);
}

function LockScreen({ lock }: { lock: ReturnType<typeof useAppLock> }) {
  const { top, bottom } = useSafeAreaInsets();
  const setup = lock.status === 'needsSetup';
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.lock, { paddingTop: top, paddingBottom: bottom }]}
      accessibilityViewIsModal
    >
      <View style={styles.content}>
        <View style={styles.badge}>
          <Icon name={setup ? 'lock' : 'fingerprint'} size={34} color={colors.ink} />
        </View>
        <AppText variant="title" style={styles.center} accessibilityRole="header">
          {setup ? 'Set up a screen lock first' : 'Campaign Monitor is locked'}
        </AppText>
        <AppText color={colors.muted} style={styles.center}>
          {setup
            ? "This phone has no PIN, pattern or fingerprint, so the app can't keep tenant data private. Add one in Android settings, then come back."
            : 'Unlock with your fingerprint or screen lock to see tenant campaigns.'}
        </AppText>
        {lock.message ? (
          <AppText
            variant="label"
            color={statusColors.highFailure.fg}
            style={styles.center}
            accessibilityLiveRegion="assertive"
          >
            {lock.message}
          </AppText>
        ) : null}
      </View>
      <View style={styles.actions}>
        {setup ? (
          <>
            <Button
              label="Open security settings"
              onPress={() =>
                void (
                  Platform.OS === 'android'
                    ? Linking.sendIntent('android.settings.SECURITY_SETTINGS')
                    : Promise.reject(new Error('ios'))
                ).catch(() => Linking.openSettings().catch(() => undefined))
              }
            />
            <Button label="Check again" variant="secondary" onPress={lock.unlock} />
          </>
        ) : (
          <Button
            label="Unlock"
            icon="fingerprint"
            onPress={lock.unlock}
            busy={lock.authenticating}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lock: { backgroundColor: colors.background, justifyContent: 'space-between' },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  badge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  center: { textAlign: 'center' },
  actions: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm },
});
