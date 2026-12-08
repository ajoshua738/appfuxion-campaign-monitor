import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { colors, radii, touchTarget } from './theme';

type Variant = 'primary' | 'secondary';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  /** Shows a spinner and blocks presses while the action runs, so a tap never looks ignored. */
  busy?: boolean;
  disabled?: boolean;
  size?: 'regular' | 'small';
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  busy = false,
  disabled = false,
  size = 'regular',
  accessibilityHint,
}: Props) {
  const primary = variant === 'primary';
  const fg = primary ? colors.onInk : colors.ink;
  const inactive = busy || disabled;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy, disabled: inactive }}
      hitSlop={size === 'small' ? 4 : 0}
      style={({ pressed }) => [
        styles.base,
        size === 'small' ? styles.small : styles.regular,
        primary ? styles.primary : styles.secondary,
        (pressed || inactive) && styles.dimmed,
      ]}
    >
      <View style={styles.content}>
        {busy ? (
          <ActivityIndicator size="small" color={fg} />
        ) : icon ? (
          <Icon name={icon} size={size === 'small' ? 16 : 18} color={fg} />
        ) : null}
        <AppText variant="label" color={fg} style={size === 'regular' && styles.regularText}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  regular: { minHeight: 48, paddingHorizontal: 24 },
  small: { minHeight: 36, paddingHorizontal: 14 },
  primary: { backgroundColor: colors.ink },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
  dimmed: { opacity: 0.6 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: touchTarget - 8 },
  regularText: { fontSize: 15, fontWeight: '600' },
});
