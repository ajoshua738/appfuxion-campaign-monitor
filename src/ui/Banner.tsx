import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { colors, spacing, statusColors } from './theme';

type Tone = 'dark' | 'warning';

interface Props {
  tone: Tone;
  icon: IconName;
  message: string;
  action?: { label: string; onPress: () => void; busy?: boolean };
}

const palette: Record<Tone, { bg: string; fg: string }> = {
  dark: { bg: colors.bannerDark, fg: colors.onInk },
  warning: { bg: statusColors.atRisk.bg, fg: statusColors.atRisk.fg },
};

/** A one-line notice across the top of a screen, with an optional action. */
export function Banner({ tone, icon, message, action }: Props) {
  const { bg, fg } = palette[tone];
  return (
    <View style={[styles.root, { backgroundColor: bg }]} accessibilityRole="alert">
      <Icon name={icon} size={18} color={fg} />
      <AppText variant="label" color={fg} style={styles.message}>
        {message}
      </AppText>
      {action ? (
        <Pressable
          onPress={action.onPress}
          disabled={action.busy}
          accessibilityRole="button"
          accessibilityState={{ busy: !!action.busy }}
          hitSlop={8}
          style={styles.action}
        >
          {action.busy ? (
            <View style={styles.busy}>
              <ActivityIndicator size="small" color={fg} />
              <AppText variant="label" color={fg}>
                Retrying…
              </AppText>
            </View>
          ) : (
            <AppText variant="label" color={fg} style={styles.actionText}>
              {action.label}
            </AppText>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  message: { flex: 1, lineHeight: 18 },
  action: { minWidth: 44, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontWeight: '600', textDecorationLine: 'underline' },
});
