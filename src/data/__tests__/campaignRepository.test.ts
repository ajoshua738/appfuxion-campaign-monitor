import type { ApiClient } from '../api';
import { createMemoryCampaignCache, type CampaignCache } from '../campaignCache';
import { createCampaignRepository } from '../campaignRepository';
import { AppError } from '../errors';
import { retryDelay, shouldRetry } from '../queryClient';
import type { Campaign } from '../schemas';

const campaign = (id: string, sentCount = 10): Campaign => ({
  id,
  tenantId: 't',
  tenantName: 'Tenant',
  name: id,
  channel: 'EMAIL',
  status: 'RUNNING',
  totalRecipients: 100,
  sentCount,
  failedCount: 0,
  pendingCount: 100 - sentCount,
  retryingCount: 0,
  throughputPerMin: 100,
  etaSeconds: 60,
  template: { title: 'T', body: 'B', imageUrl: null },
  createdAt: '2026-12-08T10:00:00.000Z',
  scheduledFor: '2026-12-08T10:00:00.000Z',
  startedAt: '2026-12-08T10:00:00.000Z',
  completedAt: null,
  updatedAt: '2026-12-08T10:00:00.000Z',
});

type Api = Pick<ApiClient, 'listCampaigns' | 'getCampaign'>;

function fakeApi(overrides: Partial<Api> = {}): Api {
  return {
    listCampaigns: async () => [campaign('a'), campaign('b')],
    getCampaign: async (id) => campaign(id, 50),
    ...overrides,
  };
}

describe('campaign repository', () => {
  it('saves a fetched list with the time it was fetched', async () => {
    const cache = createMemoryCampaignCache();
    const repo = createCampaignRepository(fakeApi(), cache, () => 1_000);

    await repo.fetchCampaigns();

    expect(await repo.loadCached()).toEqual({
      campaigns: [campaign('a'), campaign('b')],
      syncedAt: 1_000,
    });
  });

  it('keeps the last saved copy when the API fails', async () => {
    const cache = createMemoryCampaignCache();
    await createCampaignRepository(fakeApi(), cache, () => 1_000).fetchCampaigns();

    const failing = fakeApi({
      listCampaigns: async () => {
        throw new AppError('unreachable');
      },
    });
    const repo = createCampaignRepository(failing, cache, () => 2_000);

    await expect(repo.fetchCampaigns()).rejects.toMatchObject({ kind: 'unreachable' });
    expect((await repo.loadCached()).syncedAt).toBe(1_000);
  });

  it('updates one campaign in the saved copy', async () => {
    const cache = createMemoryCampaignCache();
    const repo = createCampaignRepository(fakeApi(), cache, () => 1_000);
    await repo.fetchCampaigns();

    await repo.fetchCampaign('a');

    const { campaigns } = await repo.loadCached();
    expect(campaigns.find((c) => c.id === 'a')?.sentCount).toBe(50);
  });

  it('still returns fresh data when saving it fails', async () => {
    const broken: CampaignCache = {
      ...createMemoryCampaignCache(),
      replaceAll: async () => {
        throw new Error('disk full');
      },
    };
    const repo = createCampaignRepository(fakeApi(), broken);

    await expect(repo.fetchCampaigns()).resolves.toHaveLength(2);
  });

  it('reads an unreadable cache as empty instead of failing', async () => {
    const broken: CampaignCache = {
      ...createMemoryCampaignCache(),
      getAll: async () => {
        throw new Error('corrupt');
      },
    };
    const repo = createCampaignRepository(fakeApi(), broken);

    await expect(repo.loadCached()).resolves.toEqual({ campaigns: [], syncedAt: null });
  });
});

describe('retry policy', () => {
  it('retries problems that can clear up, up to 3 times', () => {
    expect(shouldRetry(0, new AppError('timeout'))).toBe(true);
    expect(shouldRetry(2, new AppError('server'))).toBe(true);
    expect(shouldRetry(3, new AppError('server'))).toBe(false);
  });

  it('never retries a wrong key, a missing campaign or a contract break', () => {
    for (const kind of ['unauthorized', 'not_found', 'invalid_data', 'request'] as const) {
      expect(shouldRetry(0, new AppError(kind))).toBe(false);
    }
  });

  it('backs off exponentially, capped at 8 s', () => {
    expect([0, 1, 2, 3, 4].map(retryDelay)).toEqual([1000, 2000, 4000, 8000, 8000]);
  });
});
