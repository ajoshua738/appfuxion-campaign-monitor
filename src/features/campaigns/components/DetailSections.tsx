import { StyleSheet, View } from 'react-native';

import type { Campaign } from '@/data/schemas';
import { formatCount, formatDuration, formatPercent, formatTime } from '@/lib/format';
import { AT_RISK_THRESHOLD, HIGH_FAILURE_THRESHOLD, type Health } from '@/lib/health';
import { AppText } from '@/ui/AppText';
import { Skeleton } from '@/ui/Skeleton';
import { colors, radii, spacing, statusColors } from '@/ui/theme';

/** The provider limit from the spec, shown next to the sending rate. */
export const PROVIDER_LIMIT_PER_MIN = 100;
/** The bar covers 0–30%, so the 15% and 20% lines sit well inside it. */
const SCALE_MAX = 0.3;

export function FailureRateCard({
  rate,
  health,
  processed,
}: {
  rate: number;
  health: Health;
  processed: number;
}) {
  const tone = statusColors[health];
  const fill = Math.min(rate / SCALE_MAX, 1) * 100;
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`Failure rate ${formatPercent(rate)} of ${formatCount(processed)} processed. At risk from 15%, alert above 20%.`}
    >
      <View style={styles.between}>
        <AppText variant="label" color={colors.muted}>
          Failure rate
        </AppText>
        <AppText variant="caption" color={colors.muted}>
          of {formatCount(processed)} processed
        </AppText>
      </View>
      <AppText variant="metric" color={tone.fg}>
        {formatPercent(rate)}
      </AppText>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${fill}%`, backgroundColor: tone.solid }]} />
        <View style={[styles.marker, { left: `${(AT_RISK_THRESHOLD / SCALE_MAX) * 100}%` }]}>
          <View style={[styles.markerLine, { backgroundColor: statusColors.atRisk.solid }]} />
        </View>
        <View style={[styles.marker, { left: `${(HIGH_FAILURE_THRESHOLD / SCALE_MAX) * 100}%` }]}>
          <View style={[styles.markerLine, { backgroundColor: colors.ink }]} />
        </View>
      </View>
      <View style={styles.legend}>
        <Legend color={statusColors.atRisk.solid} label="15% at risk" />
        <Legend color={colors.ink} label="20% alert" />
        <AppText variant="caption" color={colors.muted} style={styles.scale}>
          scale 0–30%
        </AppText>
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendLine, { backgroundColor: color }]} />
      <AppText variant="caption" color={colors.muted}>
        {label}
      </AppText>
    </View>
  );
}

export function StatGrid({
  campaign,
  health,
}: {
  campaign: Campaign;
  health: Health | 'scheduled';
}) {
  const failedColor = health === 'scheduled' ? colors.ink : statusColors[health].fg;
  const stats = [
    { label: 'Recipients', value: campaign.totalRecipients, color: colors.ink },
    { label: 'Sent', value: campaign.sentCount, color: colors.ink },
    { label: 'Failed', value: campaign.failedCount, color: failedColor },
    { label: 'Pending', value: campaign.pendingCount, color: colors.ink },
  ];
  return (
    <View style={styles.grid}>
      {stats.map((s) => (
        <View
          key={s.label}
          style={styles.stat}
          accessible
          accessibilityLabel={`${s.label} ${formatCount(s.value)}`}
        >
          <AppText variant="caption" color={colors.muted}>
            {s.label}
          </AppText>
          <AppText variant="heading" color={s.color} style={styles.statValue}>
            {formatCount(s.value)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function DeliveryRows({ campaign }: { campaign: Campaign }) {
  const rows: [string, string][] = [];
  if (campaign.status === 'SCHEDULED') {
    rows.push(['Starts at', formatTime(Date.parse(campaign.scheduledFor))]);
  } else {
    rows.push([
      'Sending rate',
      `${campaign.throughputPerMin} / min · limit ${PROVIDER_LIMIT_PER_MIN}`,
    ]);
    rows.push(['Waiting to retry', formatCount(campaign.retryingCount)]);
    if (campaign.status === 'RUNNING' && campaign.etaSeconds !== null) {
      rows.push(['Finishes in about', formatDuration(campaign.etaSeconds)]);
    }
    if (campaign.completedAt) {
      rows.push(['Finished at', formatTime(Date.parse(campaign.completedAt))]);
    }
  }
  return (
    <View style={styles.rows}>
      {rows.map(([label, value], i) => (
        <View
          key={label}
          style={[styles.row, i < rows.length - 1 && styles.rowDivider]}
          accessible
          accessibilityLabel={`${label}: ${value}`}
        >
          <AppText color={colors.muted}>{label}</AppText>
          <AppText style={styles.rowValue}>{value}</AppText>
        </View>
      ))}
    </View>
  );
}

export function DetailSkeleton() {
  return (
    <View
      style={styles.skeleton}
      accessibilityLabel="Loading campaign"
      accessibilityRole="progressbar"
    >
      <Skeleton width={220} height={26} />
      <Skeleton width={260} height={14} />
      <Skeleton width={120} height={30} radius={15} />
      <Skeleton height={150} radius={radii.lg} />
      <Skeleton height={150} radius={radii.lg} />
      <Skeleton height={120} radius={radii.md} />
    </View>
  );
}

const card = {
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.border,
} as const;

const styles = StyleSheet.create({
  card: { ...card, padding: spacing.lg, gap: 10, borderRadius: radii.lg },
  between: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    columnGap: spacing.sm,
  },
  track: { height: 10, borderRadius: 5, backgroundColor: '#EEF0F3', marginVertical: 4 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 5 },
  marker: { position: 'absolute', top: -4, bottom: -4, width: 2, marginLeft: -1 },
  markerLine: { flex: 1, borderRadius: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendLine: { width: 2, height: 12 },
  scale: { marginLeft: 'auto' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: {
    ...card,
    flexGrow: 1,
    flexBasis: '45%',
    padding: 12,
    paddingHorizontal: 14,
    gap: 4,
    borderRadius: radii.md,
  },
  statValue: { fontSize: 20 },
  rows: { ...card, paddingHorizontal: 14, borderRadius: radii.md },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 12,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowValue: { fontWeight: '500', flexShrink: 1, textAlign: 'right' },
  skeleton: { padding: spacing.lg, gap: spacing.md },
});
