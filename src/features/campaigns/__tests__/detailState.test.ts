import { AppError } from '@/data/errors';
import type { Campaign } from '@/data/schemas';
import { formatDuration } from '@/lib/format';

import { deriveDetailState } from '../detailState';

const campaign: Campaign = {
  id: 'cmp_1',
  tenantId: 't',
  tenantName: 'Altair Airways',
  name: 'Flight delay notice',
  channel: 'PUSH',
  status: 'RUNNING',
  totalRecipients: 1000,
  sentCount: 700,
  failedCount: 300,
  pendingCount: 0,
  retryingCount: 0,
  throughputPerMin: 100,
  etaSeconds: 0,
  template: { title: 'T', body: 'B', imageUrl: null },
  createdAt: '2026-12-08T10:00:00.000Z',
  scheduledFor: '2026-12-08T10:00:00.000Z',
  startedAt: '2026-12-08T10:00:00.000Z',
  completedAt: null,
  updatedAt: '2026-12-08T10:00:00.000Z',
};

describe('deriveDetailState', () => {
  it('shows a campaign with its health and failure rate', () => {
    const state = deriveDetailState({ campaign, error: null, isOnline: true });
    expect(state).toMatchObject({ status: 'ready', health: 'highFailure', failureRate: 0.3 });
    expect(state.freshness).toEqual({ kind: 'live' });
  });

  it('gives a scheduled campaign no health yet', () => {
    const state = deriveDetailState({
      campaign: { ...campaign, status: 'SCHEDULED', sentCount: 0, failedCount: 0 },
      error: null,
      isOnline: true,
    });
    expect(state.health).toBe('scheduled');
  });

  it('is loading when opened from a link with nothing known yet', () => {
    expect(deriveDetailState({ campaign: undefined, error: null, isOnline: true }).status).toBe(
      'loading',
    );
  });

  it('is not found when the server says so, even with an old copy saved', () => {
    const state = deriveDetailState({
      campaign,
      error: new AppError('not_found', { status: 404 }),
      isOnline: true,
    });
    expect(state).toMatchObject({ status: 'notFound', campaign: null });
  });

  it('keeps an old copy on screen when a refresh fails', () => {
    const error = new AppError('timeout');
    const state = deriveDetailState({ campaign, error, isOnline: true });
    expect(state.status).toBe('ready');
    expect(state.freshness).toEqual({ kind: 'stale', error });
  });

  it('is an offline error with nothing saved and no network', () => {
    const state = deriveDetailState({ campaign: undefined, error: null, isOnline: false });
    expect(state.status).toBe('error');
    expect(state.blockingError?.kind).toBe('offline');
  });
});

describe('formatDuration', () => {
  it.each([
    [30, 'under a minute'],
    [720, '12 min'],
    [3600, '1 h'],
    [24_060, '6 h 41 min'],
    [3 * 86_400, '3 days'],
  ])('%s s → %s', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});
