import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DeliveryRows,
  DetailSkeleton,
  FailureRateCard,
  StatGrid,
} from '@/features/campaigns/components/DetailSections';
import { useAlertLog } from '@/features/alerts/alertWatcher';
import { FreshnessBanner } from '@/features/campaigns/components/FreshnessBanner';
import { StatusChip } from '@/features/campaigns/components/StatusChip';
import {
  useCampaignDetailViewModel,
  type CampaignDetailViewModel,
} from '@/features/campaigns/useCampaignDetailViewModel';
import { channelLabel, formatClock, formatTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { StateMessage } from '@/ui/StateMessage';
import { colors, spacing, statusColors, touchTarget } from '@/ui/theme';

export default function CampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vm = useCampaignDetailViewModel(id);
  const alertSentAt = useAlertLog((s) => s.sentAt[id]);
  const router = useRouter();
  const now = useNow();
  const { bottom } = useSafeAreaInsets();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen>
      {vm.status === 'ready' ? (
        <FreshnessBanner
          freshness={vm.freshness}
          updatedAt={vm.updatedAt}
          now={now}
          onRetry={vm.retry}
          retrying={vm.isFetching}
          subject="this campaign"
        />
      ) : null}
      <View style={styles.nav}>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Back to campaigns"
          style={styles.back}
        >
          <Icon name="chevronLeft" size={22} color={colors.ink} />
        </Pressable>
        {vm.status === 'ready' ? <LiveTag vm={vm} /> : null}
      </View>

      {vm.status === 'loading' ? <DetailSkeleton /> : null}

      {vm.status === 'notFound' ? (
        <StateMessage
          icon="send"
          title="This campaign isn't available"
          message="It may have been removed, or the link is out of date."
        >
          <Button label="Back to campaigns" onPress={goBack} />
        </StateMessage>
      ) : null}

      {vm.status === 'error' && vm.blockingError ? (
        <StateMessage
          icon={vm.blockingError.kind === 'offline' ? 'wifiOff' : 'serverOff'}
          iconColor={statusColors.highFailure.fg}
          iconBackground={statusColors.highFailure.bg}
          title="Couldn't load this campaign"
          message={vm.blockingError.message}
        >
          <Button label="Try again" icon="refresh" onPress={vm.retry} busy={vm.isFetching} />
        </StateMessage>
      ) : null}

      {vm.status === 'ready' && vm.campaign && vm.health ? (
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: spacing.xxl + bottom }]}
          refreshControl={
            <RefreshControl
              refreshing={vm.isPullRefreshing}
              onRefresh={vm.pullToRefresh}
              colors={[colors.ink]}
            />
          }
        >
          <View style={styles.titleBlock}>
            <AppText variant="title" accessibilityRole="header" style={styles.title}>
              {vm.campaign.name}
            </AppText>
            <AppText variant="label" color={colors.muted} style={styles.meta}>
              {vm.campaign.tenantName} · {channelLabel(vm.campaign.channel)}
              {vm.campaign.startedAt
                ? ` · started ${formatTime(Date.parse(vm.campaign.startedAt))}`
                : ''}{' '}
              · ID {vm.campaign.id}
            </AppText>
            <StatusChip status={vm.health} large />
          </View>

          {vm.health !== 'scheduled' ? (
            <FailureRateCard
              rate={vm.failureRate}
              health={vm.health}
              processed={vm.campaign.sentCount + vm.campaign.failedCount}
            />
          ) : null}
          {alertSentAt ? (
            <View style={styles.alertNote}>
              <Icon name="bell" size={14} color={colors.muted} />
              <AppText variant="caption" color={colors.muted}>
                Failure alert sent at {formatTime(alertSentAt)}. It alerts again only if the rate
                drops below 18% and climbs back over 20%.
              </AppText>
            </View>
          ) : null}
          <StatGrid campaign={vm.campaign} health={vm.health} />
          <DeliveryRows campaign={vm.campaign} />

          {vm.campaign.channel === 'PUSH' ? (
            <Button
              label="Preview notification"
              onPress={() =>
                router.push({ pathname: '/preview', params: { campaignId: vm.campaign!.id } })
              }
            />
          ) : (
            // Say why there's no preview, instead of a button that silently isn't there.
            <View style={styles.noPreview}>
              <Icon name="bell" size={14} color={colors.muted} />
              <AppText variant="caption" color={colors.muted} style={styles.noPreviewText}>
                Only Push campaigns send a phone notification to preview. To try any message, use
                the bell on the campaign list.
              </AppText>
            </View>
          )}
        </ScrollView>
      ) : null}
    </Screen>
  );
}

function LiveTag({ vm }: { vm: CampaignDetailViewModel }) {
  const live = vm.freshness.kind === 'live';
  return (
    <View style={styles.live} accessibilityLiveRegion="polite">
      <View style={[styles.dot, { backgroundColor: live ? '#2E9E64' : '#9AA2AD' }]} />
      <AppText variant="label" color={colors.muted} style={styles.liveText}>
        {live && vm.updatedAt ? `Live · ${formatClock(vm.updatedAt)}` : 'Not live'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    height: 56,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  back: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { fontWeight: '400' },
  body: { paddingHorizontal: spacing.lg, gap: spacing.md },
  titleBlock: { gap: 6 },
  title: { fontSize: 24 },
  meta: { fontWeight: '400' },
  alertNote: { flexDirection: 'row', gap: 6, paddingHorizontal: 4 },
  noPreview: { flexDirection: 'row', gap: 6, paddingHorizontal: 4, alignItems: 'flex-start' },
  noPreviewText: { flex: 1 },
});
