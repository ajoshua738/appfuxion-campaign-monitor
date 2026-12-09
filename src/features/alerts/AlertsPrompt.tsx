import { StyleSheet, View } from 'react-native';

import { useSettings } from '@/features/settings/settingsStore';
import { useNotificationPermission } from '@/features/settings/useNotificationPermission';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { colors, radii, spacing } from '@/ui/theme';

/**
 * Asks for notification permission in context, on the screen the alerts are about, instead of
 * a cold system dialog at launch. Hidden once allowed, dismissed, or alerts are switched off.
 */
export function AlertsPrompt() {
  const permission = useNotificationPermission();
  const enabled = useSettings((s) => s.alertsEnabled);
  const dismissed = useSettings((s) => s.alertPromptDismissed);
  const dismiss = useSettings((s) => s.dismissAlertPrompt);

  if (!enabled || dismissed) return null;
  if (permission.status !== 'ask' && permission.status !== 'blocked') return null;
  const blocked = permission.status === 'blocked';

  return (
    <View style={styles.root}>
      <View style={styles.icon}>
        <Icon name="bell" size={18} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong">Get alerted when failures pass 20%</AppText>
        <AppText variant="caption" color={colors.muted}>
          {blocked
            ? 'Notifications are blocked for this app. Turn them on in Android settings.'
            : 'One notification per campaign, even while the app is in another tab.'}
        </AppText>
        <View style={styles.buttons}>
          <Button
            label={blocked ? 'Open settings' : 'Allow alerts'}
            size="small"
            onPress={permission.fix}
            busy={permission.requesting}
          />
          <Button label="Not now" size="small" variant="secondary" onPress={dismiss} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginHorizontal: spacing.lg,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8EEFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 4 },
  buttons: { flexDirection: 'row', gap: spacing.sm, marginTop: 6 },
});
