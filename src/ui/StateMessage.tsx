import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { colors, spacing } from './theme';

interface Props {
  icon: IconName;
  iconColor?: string;
  iconBackground?: string;
  title: string;
  message: string;
  detail?: string;
  children?: ReactNode;
}

/** Centred icon, title and message: for empty and error screens. */
export function StateMessage({
  icon,
  iconColor = colors.inkSoft,
  iconBackground = '#E9ECF0',
  title,
  message,
  detail,
  children,
}: Props) {
  return (
    <View style={styles.root}>
      <View style={[styles.icon, { backgroundColor: iconBackground }]}>
        <Icon name={icon} size={30} color={iconColor} strokeWidth={1.8} />
      </View>
      <AppText variant="heading" accessibilityRole="header" style={styles.center}>
        {title}
      </AppText>
      <AppText color={colors.muted} style={styles.center}>
        {message}
      </AppText>
      {detail ? (
        <AppText variant="caption" color={colors.muted} style={styles.center}>
          {detail}
        </AppText>
      ) : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xxxl,
    paddingBottom: 80,
  },
  icon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  actions: { marginTop: spacing.sm, alignItems: 'center', gap: spacing.xs },
});
