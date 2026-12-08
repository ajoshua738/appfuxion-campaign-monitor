import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DEFAULT_BASE_URL } from '@/data/config';
import type { AppError } from '@/data/errors';
import { CampaignCard } from '@/features/campaigns/components/CampaignCard';
import { FilterChips } from '@/features/campaigns/components/FilterChips';
import { ListHeader } from '@/features/campaigns/components/ListHeader';
import { ListSkeleton } from '@/features/campaigns/components/ListSkeleton';
import type { ListFilter, ListItem } from '@/features/campaigns/listState';
import {
  useCampaignListViewModel,
  type CampaignListViewModel,
} from '@/features/campaigns/useCampaignListViewModel';
import { formatAgo, formatClock, formatTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { AppText } from '@/ui/AppText';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import type { IconName } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { StateMessage } from '@/ui/StateMessage';
import { colors, spacing, statusColors } from '@/ui/theme';

export default function CampaignListScreen() {
  const vm = useCampaignListViewModel();
  const router = useRouter();
  const now = useNow();
  // The last card scrolls clear of the gesture bar instead of under it.
  const { bottom } = useSafeAreaInsets();
  const openSettings = () => router.push('/settings');
  const openCampaign = (id: string) => router.push({ pathname: '/campaign/[id]', params: { id } });

  return (
    <Screen>
      <FreshnessBanner vm={vm} now={now} />
      <ListHeader status={statusLine(vm)} onOpenSettings={openSettings}>
        {vm.status === 'ready' ? (
          <FilterChips selected={vm.filter} counts={vm.counts} onSelect={vm.setFilter} />
        ) : null}
      </ListHeader>

      {vm.status === 'loading' ? <ListSkeleton /> : null}

      {vm.status === 'error' && vm.blockingError ? (
        <BlockingError
          error={vm.blockingError}
          retrying={vm.isFetching}
          onRetry={vm.retry}
          onOpenSettings={openSettings}
        />
      ) : null}

      {vm.status === 'ready' || vm.status === 'empty' ? (
        <FlashList
          data={vm.items}
          keyExtractor={(item) => item.campaign.id}
          renderItem={({ item }: { item: ListItem }) => (
            <CampaignCard item={item} onPress={openCampaign} />
          )}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={[styles.list, { paddingBottom: spacing.xxl + bottom }]}
          refreshControl={
            <RefreshControl
              refreshing={vm.isPullRefreshing}
              onRefresh={vm.pullToRefresh}
              colors={[colors.ink]}
            />
          }
          ListEmptyComponent={
            vm.status === 'empty' ? <NoCampaigns /> : <NoMatches filter={vm.filter} />
          }
        />
      ) : null}
    </Screen>
  );
}

function statusLine(vm: CampaignListViewModel) {
  if (vm.status === 'loading') return { text: 'Loading campaigns…', tone: 'loading' as const };
  if (vm.status === 'error') return null;
  if (vm.freshness.kind === 'offline') {
    return { text: 'Not live · reconnects automatically', tone: 'idle' as const };
  }
  if (vm.freshness.kind === 'stale') {
    return { text: 'Not live · retrying every few seconds', tone: 'idle' as const };
  }
  const scheduled = vm.scheduledCount > 0 ? ` · ${vm.scheduledCount} scheduled` : '';
  const updated = vm.updatedAt ? `updated ${formatClock(vm.updatedAt)} · ` : '';
  return { text: `Live · ${updated}${vm.runningCount} active${scheduled}`, tone: 'live' as const };
}

/** Says how old the data is whenever it isn't live. */
function FreshnessBanner({ vm, now }: { vm: CampaignListViewModel; now: number }) {
  if (vm.status !== 'ready' && vm.status !== 'empty') return null;
  if (!vm.updatedAt) return null;
  const age = `${formatTime(vm.updatedAt)}, ${formatAgo(vm.updatedAt, now)}`;
  if (vm.freshness.kind === 'offline') {
    return (
      <Banner
        tone="dark"
        icon="wifiOff"
        message={`You're offline. Showing campaigns saved at ${age}.`}
      />
    );
  }
  if (vm.freshness.kind === 'stale') {
    return (
      <Banner
        tone="warning"
        icon="atRisk"
        message={`Couldn't refresh: ${vm.freshness.error.message} Showing data from ${age}.`}
        action={{ label: 'Retry', onPress: vm.retry, busy: vm.isFetching }}
      />
    );
  }
  return null;
}

const errorCopy: Partial<
  Record<AppError['kind'], { icon: IconName; title: string; hint: string }>
> = {
  offline: {
    icon: 'wifiOff',
    title: "You're offline",
    hint: "Nothing is saved on this phone yet. Campaigns load as soon as you're back online.",
  },
  unauthorized: {
    icon: 'lock',
    title: 'The server turned the app away',
    hint: 'The API key was rejected. Check it in Settings.',
  },
};

function BlockingError({
  error,
  retrying,
  onRetry,
  onOpenSettings,
}: {
  error: AppError;
  retrying: boolean;
  onRetry: () => void;
  onOpenSettings: () => void;
}) {
  const copy = errorCopy[error.kind] ?? {
    icon: 'serverOff' as const,
    title: "Couldn't load campaigns",
    hint: `${error.message} There's nothing saved on this phone yet.`,
  };
  return (
    <View style={styles.fill} accessibilityRole="alert">
      <StateMessage
        icon={copy.icon}
        iconColor={statusColors.highFailure.fg}
        iconBackground={statusColors.highFailure.bg}
        title={copy.title}
        message={copy.hint}
        detail={error.kind === 'offline' ? undefined : `Server: ${DEFAULT_BASE_URL}`}
      >
        <Button label="Try again" icon="refresh" onPress={onRetry} busy={retrying} />
        {error.kind !== 'offline' ? (
          <Button
            label="Check server settings"
            variant="secondary"
            size="small"
            onPress={onOpenSettings}
          />
        ) : null}
      </StateMessage>
    </View>
  );
}

function NoCampaigns() {
  return (
    <View style={styles.empty}>
      <StateMessage
        icon="send"
        title="No active campaigns"
        message="When a tenant starts sending, the campaign shows up here within a few seconds. Pull down to check now."
      />
    </View>
  );
}

const filterNames: Record<ListFilter, string> = {
  all: 'active',
  highFailure: 'at high failure',
  atRisk: 'at risk',
  healthy: 'healthy',
};

function NoMatches({ filter }: { filter: ListFilter }) {
  return (
    <AppText color={colors.muted} style={styles.noMatches}>
      No campaigns are {filterNames[filter]} right now.
    </AppText>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  separator: { height: 10 },
  empty: { minHeight: 520 },
  noMatches: { textAlign: 'center', paddingVertical: spacing.xxxl },
});
