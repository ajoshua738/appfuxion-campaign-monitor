import { StyleSheet, View } from 'react-native';

import { Skeleton } from '@/ui/Skeleton';
import { colors, radii, spacing } from '@/ui/theme';

const widths = [
  [170, 120, 96, 240],
  [130, 104, 96, 220],
  [190, 140, 74, 250],
  [150, 110, 80, 230],
] as const;

/** Placeholder cards shaped like the real ones, for the first load. */
export function ListSkeleton() {
  return (
    <View
      style={styles.list}
      accessibilityLabel="Loading campaigns"
      accessibilityRole="progressbar"
    >
      {widths.map(([title, subtitle, chip, counts], i) => (
        <View key={i} style={styles.card} importantForAccessibility="no-hide-descendants">
          <View style={styles.top}>
            <View style={styles.titles}>
              <Skeleton width={title} height={16} />
              <Skeleton width={subtitle} height={12} />
            </View>
            <Skeleton width={chip} height={26} radius={13} />
          </View>
          <Skeleton height={8} />
          <Skeleton width={counts} height={12} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: 10 },
  card: {
    padding: 14,
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  titles: { gap: 8 },
});
