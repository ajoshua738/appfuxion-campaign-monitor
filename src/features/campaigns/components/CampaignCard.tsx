import { Pressable, StyleSheet, View } from 'react-native';

import { channelLabel, formatCount, formatPercent, formatTime } from '@/lib/format';
import { AppText } from '@/ui/AppText';
import { colors, radii, spacing, statusColors } from '@/ui/theme';

import type { ListItem } from '../listState';
import { StatusChip, statusLabel } from './StatusChip';

interface Props {
  item: ListItem;
  onPress: (id: string) => void;
}

export function CampaignCard({ item, onPress }: Props) {
  const { campaign: c, health } = item;
  const scheduled = health === 'scheduled';
  const tone = scheduled ? null : statusColors[health];
  const share = (n: number) => (c.totalRecipients === 0 ? 0 : (n / c.totalRecipients) * 100);
  const subtitle = `${c.tenantName} · ${channelLabel(c.channel)}`;

  const summary = scheduled
    ? `${c.name}, ${subtitle}. Scheduled to start at ${formatTime(Date.parse(c.scheduledFor))}, ${formatCount(c.totalRecipients)} recipients.`
    : `${c.name}, ${subtitle}. ${statusLabel(health)}, ${formatPercent(item.failureRate)} failed. ` +
      `Sent ${formatCount(c.sentCount)}, failed ${formatCount(c.failedCount)}, pending ${formatCount(c.pendingCount)}.`;

  return (
    <Pressable
      onPress={() => onPress(c.id)}
      accessibilityRole="button"
      accessibilityLabel={summary}
      accessibilityHint="Opens the campaign"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <View style={styles.titles}>
          <AppText variant="bodyStrong">{c.name}</AppText>
          <AppText variant="label" color={colors.muted} style={styles.subtitle}>
            {subtitle}
          </AppText>
        </View>
        <StatusChip status={health} />
      </View>

      <View style={styles.track}>
        <View style={[styles.sent, { width: `${share(c.sentCount)}%` }]} />
        {tone ? (
          <View style={{ width: `${share(c.failedCount)}%`, backgroundColor: tone.solid }} />
        ) : null}
      </View>

      <View style={styles.bottom}>
        {scheduled ? (
          <AppText variant="caption" color={colors.muted}>
            Starts at {formatTime(Date.parse(c.scheduledFor))} · {formatCount(c.totalRecipients)}{' '}
            recipients
          </AppText>
        ) : (
          <>
            <AppText variant="caption" color={colors.muted} style={styles.counts}>
              Sent {formatCount(c.sentCount)} · Failed {formatCount(c.failedCount)} · Pending{' '}
              {formatCount(c.pendingCount)}
            </AppText>
            <AppText variant="caption" color={tone!.fg} style={styles.rate}>
              {formatPercent(item.failureRate)}
            </AppText>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
  },
  pressed: { backgroundColor: '#F8F9FA' },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  titles: { flex: 1, gap: 3 },
  subtitle: { fontWeight: '400' },
  track: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.track,
  },
  sent: { backgroundColor: colors.inkSoft },
  bottom: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  counts: { flex: 1 },
  rate: { fontWeight: '600' },
});
