import { create, type AxiosAdapter } from 'axios';

import { log } from '@/lib/log';

import { toAppError } from './errors';
import {
  CampaignListSchema,
  CampaignSchema,
  HealthSchema,
  type Campaign,
  type CampaignStatus,
} from './schemas';

export interface ApiConfig {
  baseUrl: string;
  apiKey: string;
}

export interface ApiClientOptions {
  /** Read on every request, so a changed server URL or key applies at once. */
  getConfig: () => ApiConfig;
  isDeviceOnline?: () => boolean;
  timeoutMs?: number;
  /** Tests swap the network for this. */
  adapter?: AxiosAdapter;
}

export const REQUEST_TIMEOUT_MS = 10_000;
/** What the dashboard shows: campaigns that are sending or about to. */
export const ACTIVE_STATUSES: CampaignStatus[] = ['SCHEDULED', 'RUNNING'];
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

export type ApiClient = ReturnType<typeof createApiClient>;

/**
 * The Campaign Service API. Every response is checked against the shared schemas, and every
 * failure comes out as an AppError.
 */
export function createApiClient({
  getConfig,
  isDeviceOnline = () => true,
  timeoutMs = REQUEST_TIMEOUT_MS,
  adapter,
}: ApiClientOptions) {
  const http = create({ timeout: timeoutMs, adapter });

  http.interceptors.request.use((request) => {
    const { baseUrl, apiKey } = getConfig();
    request.baseURL = baseUrl;
    request.headers.set('Authorization', `Bearer ${apiKey}`);
    request.headers.set('Accept', 'application/json');
    return request;
  });

  async function call<T>(label: string, run: () => Promise<T>): Promise<T> {
    const started = Date.now();
    try {
      const result = await run();
      log('api', `${label} ok ${Date.now() - started}ms`);
      return result;
    } catch (error) {
      const appError = toAppError(error, isDeviceOnline());
      log(
        'api',
        `${label} failed: ${appError.kind}${appError.status ? ` (${appError.status})` : ''}`,
      );
      throw appError;
    }
  }

  return {
    /** Every campaign with one of these statuses, following pages until done. */
    listCampaigns(statuses: CampaignStatus[] = ACTIVE_STATUSES): Promise<Campaign[]> {
      return call('GET /campaigns', async () => {
        const items: Campaign[] = [];
        for (let page = 1; page <= MAX_PAGES; page++) {
          const res = await http.get('/campaigns', {
            params: { status: statuses.join(','), page, pageSize: PAGE_SIZE },
          });
          const body = CampaignListSchema.parse(res.data);
          items.push(...body.items);
          if (items.length >= body.total || body.items.length === 0) break;
        }
        return items;
      });
    },

    getCampaign(id: string): Promise<Campaign> {
      return call(`GET /campaigns/${id}`, async () => {
        const res = await http.get(`/campaigns/${encodeURIComponent(id)}`);
        return CampaignSchema.parse(res.data);
      });
    },

    /** Round trip to the server, for the "Test connection" button. */
    checkHealth(): Promise<{ latencyMs: number }> {
      return call('GET /health', async () => {
        const started = Date.now();
        const res = await http.get('/health');
        HealthSchema.parse(res.data);
        return { latencyMs: Date.now() - started };
      });
    },

    /** Reachable and the key is accepted: health, then the smallest authenticated read. */
    checkAccess(): Promise<{ latencyMs: number }> {
      return call('check access', async () => {
        const started = Date.now();
        HealthSchema.parse((await http.get('/health')).data);
        const res = await http.get('/campaigns', { params: { page: 1, pageSize: 1 } });
        CampaignListSchema.parse(res.data);
        return { latencyMs: Date.now() - started };
      });
    },
  };
}
