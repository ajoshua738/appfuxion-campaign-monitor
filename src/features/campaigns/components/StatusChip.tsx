import { StyleSheet, View } from 'react-native';

import type { Health } from '@/lib/health';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';
import { colors, radii, statusColors } from '@/ui/theme';

export type ChipStatus = Health | 'scheduled';

const look: Record<ChipStatus, { label: string; icon: IconName; fg: string; bg: string }> = {
  highFailure: { label: 'High failure', icon: 'highFailure', ...statusColors.highFailure },
  atRisk: { label: 'At risk', icon: 'atRisk', ...statusColors.atRisk },
  healthy: { label: 'Healthy', icon: 'healthy', ...statusColors.healthy },
  scheduled: { label: 'Scheduled', icon: 'clock', fg: colors.inkSoft, bg: '#E9ECF0' },
};

export function statusLabel(status: ChipStatus): string {
  return look[status].label;
}

/** Health as colour, icon and words together, so it never relies on colour alone. */
export function StatusChip({ status, large = false }: { status: ChipStatus; large?: boolean }) {
  const { label, icon, fg, bg } = look[status];
  return (
    <View style={[styles.chip, large && styles.large, { backgroundColor: bg }]}>
      <Icon name={icon} size={large ? 16 : 14} color={fg} strokeWidth={2.2} />
      <AppText variant="caption" color={fg} style={[styles.text, large && styles.largeText]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 26,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  large: { minHeight: 30, paddingHorizontal: 12, gap: 6 },
  text: { fontWeight: '600' },
  largeText: { fontSize: 13 },
});
