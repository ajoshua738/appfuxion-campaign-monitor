import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/ui/AppText';
import { colors, radii, spacing } from '@/ui/theme';

import type { ListFilter } from '../listState';

const order: { key: ListFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'highFailure', label: 'High failure' },
  { key: 'atRisk', label: 'At risk' },
  { key: 'healthy', label: 'Healthy' },
];

interface Props {
  selected: ListFilter;
  counts: Record<ListFilter, number>;
  onSelect: (filter: ListFilter) => void;
}

export function FilterChips({ selected, counts, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist"
    >
      {order.map(({ key, label }) => {
        const on = key === selected;
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            // Drawn 36 tall; touchable to 44.
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${label}, ${counts[key]}`}
            style={[styles.chip, on ? styles.on : styles.off]}
          >
            <AppText variant="label" color={on ? colors.onInk : colors.ink}>
              {label} {counts[key]}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  on: { backgroundColor: colors.ink, borderColor: colors.ink },
  off: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
});
