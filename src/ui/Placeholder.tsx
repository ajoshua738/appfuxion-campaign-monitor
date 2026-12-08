import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Screen } from './Screen';
import { colors, spacing } from './theme';

/** Stand-in for a screen that a later PLAN.md step builds. */
export function Placeholder({ title, step }: { title: string; step: number }) {
  return (
    <Screen>
      <View style={styles.body}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        <AppText color={colors.muted}>Built in step {step} of PLAN.md.</AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.sm },
});
