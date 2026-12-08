import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { colors, spacing, touchTarget } from '@/ui/theme';

interface Props {
  status: { text: string; tone: 'live' | 'idle' | 'loading' } | null;
  onOpenSettings: () => void;
  children?: ReactNode;
}

/** Title, settings button, the live/not-live line, and whatever sits under it (filters). */
export function ListHeader({ status, onOpenSettings, children }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header">
          Campaigns
        </AppText>
        <Pressable
          onPress={onOpenSettings}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          style={styles.iconButton}
        >
          <Icon name="settings" size={22} color={colors.inkSoft} strokeWidth={1.8} />
        </Pressable>
      </View>
      {status ? (
        <View style={styles.status} accessibilityLiveRegion="polite">
          {status.tone === 'loading' ? (
            <ActivityIndicator size="small" color={colors.muted} />
          ) : (
            <View
              style={[
                styles.dot,
                { backgroundColor: status.tone === 'live' ? '#2E9E64' : '#9AA2AD' },
              ]}
            />
          )}
          <AppText variant="label" color={colors.muted} style={styles.statusText}>
            {status.text}
          </AppText>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: spacing.xl, paddingBottom: spacing.md, gap: spacing.md },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  iconButton: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontWeight: '400' },
});
