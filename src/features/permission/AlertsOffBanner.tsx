import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { colors, radii, spacing, statusColors } from '@/ui/theme';

import { usePermission } from './permissionStore';

/** Stays on the list while notifications are off; it can't be dismissed, since alerts are the point. */
export function AlertsOffBanner() {
  const status = usePermission((s) => s.status);
  const requesting = usePermission((s) => s.requesting);
  if (status !== 'ask' && status !== 'blocked') return null;

  return (
    <Pressable
      onPress={usePermission.getState().turnOn}
      disabled={requesting}
      accessibilityRole="button"
      accessibilityLabel="Failure alerts are off. Turn on notifications"
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      <Icon name="bellOff" size={20} color={statusColors.atRisk.fg} />
      <View style={styles.text}>
        <AppText variant="label" color={statusColors.atRisk.fg} style={styles.strong}>
          Failure alerts are off
        </AppText>
        <AppText variant="caption" color={statusColors.atRisk.fg}>
          {"You won't hear about a failing campaign until notifications are on."}
        </AppText>
      </View>
      <View style={styles.pill}>
        <AppText variant="label" color={colors.onInk} style={styles.strong}>
          Turn on
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    marginHorizontal: spacing.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#F3D3A0',
    backgroundColor: statusColors.atRisk.bg,
  },
  pressed: { opacity: 0.85 },
  text: { flex: 1, gap: 2 },
  strong: { fontWeight: '600' },
  pill: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.ink,
    justifyContent: 'center',
  },
});
