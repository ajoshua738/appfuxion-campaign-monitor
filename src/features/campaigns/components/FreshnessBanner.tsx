import { formatAgo, formatTime } from '@/lib/format';
import { Banner } from '@/ui/Banner';

import type { Freshness } from '../freshness';

interface Props {
  freshness: Freshness;
  updatedAt: number | null;
  now: number;
  onRetry: () => void;
  retrying: boolean;
  /** What the data is called in the sentence: "campaigns", "this campaign". */
  subject: string;
}

/** Says how old the data on screen is whenever it isn't live. */
export function FreshnessBanner({ freshness, updatedAt, now, onRetry, retrying, subject }: Props) {
  if (!updatedAt || freshness.kind === 'live') return null;
  const age = `${formatTime(updatedAt)}, ${formatAgo(updatedAt, now)}`;
  if (freshness.kind === 'offline') {
    return (
      <Banner
        tone="dark"
        icon="wifiOff"
        message={`You're offline. Showing ${subject} saved at ${age}.`}
      />
    );
  }
  return (
    <Banner
      tone="warning"
      icon="atRisk"
      message={`Couldn't refresh: ${freshness.error.message} Showing data from ${age}.`}
      action={{ label: 'Retry', onPress: onRetry, busy: retrying }}
    />
  );
}
