import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Campaign } from '@/data/schemas';

import { CampaignCard } from '../components/CampaignCard';

const campaign: Campaign = {
  id: 'cmp_0005',
  tenantId: 'tnt_altair_airways',
  tenantName: 'Altair Airways',
  name: 'Flight delay notice',
  channel: 'PUSH',
  status: 'RUNNING',
  totalRecipients: 120_000,
  sentCount: 61_420,
  failedCount: 20_040,
  pendingCount: 38_540,
  retryingCount: 340,
  throughputPerMin: 96,
  etaSeconds: 3600,
  template: { title: 'T', body: 'B', imageUrl: null },
  createdAt: '2026-12-08T10:00:00.000Z',
  scheduledFor: '2026-12-08T10:00:00.000Z',
  startedAt: '2026-12-08T10:00:00.000Z',
  completedAt: null,
  updatedAt: '2026-12-08T10:00:00.000Z',
};

describe('CampaignCard', () => {
  it('shows health in words, the counts and the failure rate', async () => {
    await render(
      <CampaignCard
        item={{ campaign, health: 'highFailure', failureRate: 0.246 }}
        onPress={() => {}}
      />,
    );

    expect(screen.getByText('Flight delay notice')).toBeTruthy();
    expect(screen.getByText('Altair Airways · Push')).toBeTruthy();
    expect(screen.getByText('High failure')).toBeTruthy();
    expect(screen.getByText('24.6%')).toBeTruthy();
    expect(screen.getByText(/Sent 61,420 · Failed 20,040 · Pending 38,540/)).toBeTruthy();
  });

  it('reads as one sentence to a screen reader and opens the campaign', async () => {
    const onPress = jest.fn();
    await render(
      <CampaignCard
        item={{ campaign, health: 'highFailure', failureRate: 0.246 }}
        onPress={onPress}
      />,
    );

    const card = screen.getByRole('button', {
      name: /Flight delay notice.*High failure, 24.6% failed/,
    });
    fireEvent.press(card);
    expect(onPress).toHaveBeenCalledWith('cmp_0005');
  });

  it('shows a scheduled campaign by its start time instead of a health', async () => {
    await render(
      <CampaignCard
        item={{
          campaign: { ...campaign, status: 'SCHEDULED' },
          health: 'scheduled',
          failureRate: 0,
        }}
        onPress={() => {}}
      />,
    );

    expect(screen.getByText('Scheduled')).toBeTruthy();
    expect(screen.getByText(/Starts at .* 120,000 recipients/)).toBeTruthy();
    expect(screen.queryByText('0.0%')).toBeNull();
  });
});
