import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { colors, radii } from './theme';

interface Props<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** One-of-several choice shown as a strip of buttons. */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <View style={styles.root} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            hitSlop={{ top: 2, bottom: 2 }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.option, on && styles.on]}
          >
            <AppText variant="label" color={on ? colors.ink : '#4A5260'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    padding: 3,
    gap: 3,
    borderRadius: radii.md,
    backgroundColor: '#E9ECF0',
  },
  option: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: {
    backgroundColor: colors.surface,
    shadowColor: '#14171C',
    shadowOpacity: 0.12,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
});
