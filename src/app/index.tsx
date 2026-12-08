import { ScrollView, StyleSheet, View } from 'react-native';

import { AppError } from '@/data/errors';
import { useCampaignsQuery, useIsOnline } from '@/data/queries';
import { failureRate, healthOf, sortWorstFirst } from '@/lib/health';
import { AppText } from '@/ui/AppText';
import { Screen } from '@/ui/Screen';
import { colors, spacing, statusColors } from '@/ui/theme';

// TEMPORARY (step 3): a plain readout proving the data layer works. Step 4 replaces it with
// the real campaign list.
export default function CampaignListScreen() {
  const query = useCampaignsQuery();
  const online = useIsOnline();
  const campaigns = sortWorstFirst(query.data ?? []);
  const updated = query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toLocaleTimeString() : '—';
  const error = query.error instanceof AppError ? query.error : null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <AppText variant="title" accessibilityRole="header">
          Campaigns
        </AppText>
        <View style={styles.debug}>
          <AppText variant="label">Data layer check (step 3)</AppText>
          <AppText variant="caption">
            device {online ? 'online' : 'offline'} · query {query.status}/{query.fetchStatus}
          </AppText>
          <AppText variant="caption">
            {campaigns.length} campaigns · data from {updated}
          </AppText>
          <AppText variant="caption" color={error ? statusColors.highFailure.fg : colors.muted}>
            {error ? `last refresh failed: ${error.kind} (${error.message})` : 'last refresh ok'}
          </AppText>
        </View>
        {campaigns.map((c) => (
          <AppText key={c.id} variant="caption" color={statusColors[healthOf(c)].fg}>
            {(failureRate(c) * 100).toFixed(1)}% · {c.name} · {c.tenantName} · sent {c.sentCount}
          </AppText>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.lg, gap: spacing.sm },
  debug: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
