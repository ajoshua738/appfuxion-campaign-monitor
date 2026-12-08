import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';

import { createApiClient, type ApiConfig } from '../api';
import { AppError } from '../errors';
import type { Campaign } from '../schemas';

const campaign = (id: string): Campaign => ({
  id,
  tenantId: 'tnt_harbor_bank',
  tenantName: 'Harbor Bank',
  name: `Campaign ${id}`,
  channel: 'SMS',
  status: 'RUNNING',
  totalRecipients: 100,
  sentCount: 50,
  failedCount: 5,
  pendingCount: 45,
  retryingCount: 2,
  throughputPerMin: 100,
  etaSeconds: 30,
  template: { title: 'T', body: 'B', imageUrl: null },
  createdAt: '2026-12-08T10:00:00.000Z',
  scheduledFor: '2026-12-08T10:00:00.000Z',
  startedAt: '2026-12-08T10:00:00.000Z',
  completedAt: null,
  updatedAt: '2026-12-08T10:01:00.000Z',
});

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data?: unknown };

/** A fake network: answers each request with the handler's status and body, like axios would. */
function fakeServer(handler: Handler) {
  const requests: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    requests.push(config);
    const { status, data } = handler(config);
    const response = { status, data, statusText: String(status), headers: {}, config };
    if (status >= 400) {
      throw new AxiosError(`HTTP ${status}`, AxiosError.ERR_BAD_RESPONSE, config, {}, response);
    }
    return response;
  };
  return { adapter, requests };
}

function failingNetwork(code?: string): AxiosAdapter {
  return async (config) => {
    throw new AxiosError('network', code ?? AxiosError.ERR_NETWORK, config, {});
  };
}

const config: ApiConfig = { baseUrl: 'http://10.0.2.2:4000', apiKey: 'k1' };

describe('api client', () => {
  it('sends the base URL and API key current at the time of each request', async () => {
    let current = config;
    const { adapter, requests } = fakeServer(() => ({ status: 200, data: campaign('a') }));
    const api = createApiClient({ getConfig: () => current, adapter });

    await api.getCampaign('a');
    current = { baseUrl: 'http://192.168.0.5:4000', apiKey: 'k2' };
    await api.getCampaign('a');

    expect(requests.map((r) => [r.baseURL, r.headers.Authorization])).toEqual([
      ['http://10.0.2.2:4000', 'Bearer k1'],
      ['http://192.168.0.5:4000', 'Bearer k2'],
    ]);
  });

  it('lists active campaigns, following pages until the total is reached', async () => {
    const pages: Record<number, Campaign[]> = {
      1: Array.from({ length: 100 }, (_, i) => campaign(`p1-${i}`)),
      2: [campaign('p2-0')],
    };
    const { adapter, requests } = fakeServer((req) => {
      const page = req.params.page as number;
      return { status: 200, data: { items: pages[page], page, pageSize: 100, total: 101 } };
    });

    const items = await createApiClient({ getConfig: () => config, adapter }).listCampaigns();

    expect(items).toHaveLength(101);
    expect(requests.map((r) => r.params)).toEqual([
      { status: 'SCHEDULED,RUNNING', page: 1, pageSize: 100 },
      { status: 'SCHEDULED,RUNNING', page: 2, pageSize: 100 },
    ]);
  });

  it('rejects a response that breaks the contract as invalid_data', async () => {
    const { adapter } = fakeServer(() => ({
      status: 200,
      data: { ...campaign('a'), sentCount: -1 },
    }));
    await expect(
      createApiClient({ getConfig: () => config, adapter }).getCampaign('a'),
    ).rejects.toMatchObject({ kind: 'invalid_data' });
  });

  it.each([
    [401, 'unauthorized', false],
    [404, 'not_found', false],
    [400, 'request', false],
    [503, 'server', true],
  ])('maps HTTP %s to %s (retryable: %s)', async (status, kind, retryable) => {
    const { adapter } = fakeServer(() => ({ status, data: { code: 'x', message: 'y' } }));
    const error = await createApiClient({ getConfig: () => config, adapter })
      .getCampaign('a')
      .catch((e: AppError) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ kind, status, retryable });
  });

  it('tells "no network" apart from "server not answering"', async () => {
    const online = createApiClient({ getConfig: () => config, adapter: failingNetwork() });
    const offline = createApiClient({
      getConfig: () => config,
      adapter: failingNetwork(),
      isDeviceOnline: () => false,
    });
    await expect(online.getCampaign('a')).rejects.toMatchObject({ kind: 'unreachable' });
    await expect(offline.getCampaign('a')).rejects.toMatchObject({ kind: 'offline' });
  });

  it('reports a timeout', async () => {
    const api = createApiClient({
      getConfig: () => config,
      adapter: failingNetwork('ECONNABORTED'),
    });
    await expect(api.getCampaign('a')).rejects.toMatchObject({ kind: 'timeout', retryable: true });
  });

  it('measures health-check latency', async () => {
    const { adapter } = fakeServer(() => ({
      status: 200,
      data: { status: 'ok', time: '2026-12-08T10:00:00.000Z' },
    }));
    const result = await createApiClient({ getConfig: () => config, adapter }).checkHealth();
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });
});
