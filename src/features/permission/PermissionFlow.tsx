import { useEffect } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useUnlocked } from '@/features/lock/LockGate';
import { HIGH_FAILURE_THRESHOLD } from '@/lib/health';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { colors, radii, spacing, statusColors } from '@/ui/theme';

import { shouldAskAtLaunch } from './permissionRules';
import { usePermission } from './permissionStore';

// Once per cold start, not on every return from the background: a quick app switch never asks.
let askedThisLaunch = false;

/**
 * Asks for notification permission after the first unlock of each cold start, and hosts the
 * two dialogs: "why it's needed" after a refusal, and "open settings" once Android won't ask.
 */
export function PermissionFlow() {
  const unlocked = useUnlocked();
  const status = usePermission((s) => s.status);
  const dialog = usePermission((s) => s.dialog);

  useEffect(() => {
    if (!unlocked || status === 'unknown' || askedThisLaunch) return;
    askedThisLaunch = true;
    if (shouldAskAtLaunch(status)) void usePermission.getState().request();
  }, [unlocked, status]);

  const close = () => usePermission.getState().showDialog('none');
  return (
    <Modal
      visible={unlocked && dialog !== 'none'}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.scrim}>
        {dialog === 'why' ? <WhyDialog onClose={close} /> : null}
        {dialog === 'settings' ? <SettingsDialog onClose={close} /> : null}
      </View>
    </Modal>
  );
}

function WhyDialog({ onClose }: { onClose: () => void }) {
  return (
    <View style={styles.card} accessibilityViewIsModal>
      <Badge tone="atRisk" />
      <AppText variant="heading" accessibilityRole="header" style={styles.title}>
        Failure alerts need notifications
      </AppText>
      <AppText color={colors.inkSoft}>
        {`When a campaign's failures pass ${HIGH_FAILURE_THRESHOLD * 100}%, this phone alerts you with a notification, whichever screen you're on. Without notifications you'd have to spot it on the list yourself.`}
      </AppText>
      <View style={styles.buttons}>
        <Button
          label="Allow notifications"
          onPress={() => void usePermission.getState().request(true)}
        />
        <QuietButton label="Not now" onPress={onClose} />
      </View>
      <AppText variant="caption" color={colors.muted} style={styles.center}>
        {"You'll be asked again the next time you open the app."}
      </AppText>
    </View>
  );
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const android = Platform.OS === 'android';
  const steps = [
    'Tap Open settings',
    android
      ? 'Turn on All Campaign Monitor notifications'
      : 'Turn on Allow Notifications (if Settings opens at the top: Apps › Campaign Monitor › Notifications)',
    'Come back. The app notices by itself.',
  ];
  return (
    <View style={styles.card} accessibilityViewIsModal>
      <Badge tone="highFailure" />
      <AppText variant="heading" accessibilityRole="header" style={styles.title}>
        Notifications are turned off
      </AppText>
      <AppText color={colors.inkSoft}>
        {`${android ? 'Android' : 'iOS'} won't ask again, so failure alerts can't reach you. Turn them on in this app's settings:`}
      </AppText>
      <View style={styles.steps}>
        {steps.map((step, i) => (
          <View key={step} style={styles.step}>
            <AppText variant="label" color={colors.muted}>{`${i + 1}.`}</AppText>
            <AppText variant="label" style={styles.stepText}>
              {step}
            </AppText>
          </View>
        ))}
      </View>
      <View style={styles.buttons}>
        <Button
          label="Open settings"
          onPress={() => void usePermission.getState().openSystemSettings()}
        />
        <QuietButton label="Not now" onPress={onClose} />
      </View>
    </View>
  );
}

function Badge({ tone }: { tone: 'atRisk' | 'highFailure' }) {
  return (
    <View style={[styles.badge, { backgroundColor: statusColors[tone].bg }]}>
      <Icon name="bellOff" size={24} color={statusColors[tone].fg} />
    </View>
  );
}

function QuietButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.quiet, pressed && styles.pressed]}
    >
      <AppText variant="bodyStrong" color={colors.inkSoft}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(10, 12, 16, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: spacing.xxl,
    gap: 14,
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 22, lineHeight: 27 },
  steps: {
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.background,
  },
  step: { flexDirection: 'row', gap: spacing.sm },
  stepText: { flex: 1, lineHeight: 19 },
  buttons: { gap: spacing.xs, marginTop: 6 },
  quiet: { minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.background },
  center: { textAlign: 'center' },
});
