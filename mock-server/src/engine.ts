import type { Campaign, CampaignStatus, Channel, Template } from '../../src/data/schemas';

/** Provider limit from the spec: 100 requests per minute per channel. */
export const PROVIDER_LIMIT_PER_MIN = 100;
export const MAX_ATTEMPTS = 3;
/** Wait before retry n+1, in simulated seconds: 30 s, then 60 s (exponential backoff). */
export const RETRY_BASE_SECONDS = 30;
export const CHANNELS: Channel[] = ['EMAIL', 'SMS', 'PUSH'];

export type Rng = () => number;

/** Deterministic random numbers (mulberry32), so tests can replay a run exactly. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RetryBatch {
  dueAt: number;
  attempt: number;
  count: number;
}

interface SimCampaign {
  id: string;
  tenantId: string;
  tenantName: string;
  name: string;
  channel: Channel;
  template: Template;
  status: CampaignStatus;
  total: number;
  sent: number;
  failed: number;
  /** Never attempted yet. */
  fresh: number;
  retries: RetryBatch[];
  /** Share of recipients that fail permanently (bad address, unsubscribed): never retried. */
  badRecipientRate: number;
  createdAt: number;
  startAt: number;
  startedAt: number | null;
  completedAt: number | null;
  updatedAt: number;
  attemptLog: { at: number; count: number }[];
}

export interface NewCampaign {
  tenantName: string;
  name: string;
  channel: Channel;
  totalRecipients: number;
  badRecipientRate?: number;
  startInSeconds?: number;
  template?: Partial<Template>;
  /** Seed a campaign part-way through, for the demo scenario. */
  progress?: { sent: number; failed: number };
}

export interface EngineOptions {
  rng?: Rng;
  now?: () => number;
  /** How many simulated seconds pass per real second. */
  speed?: number;
}

export interface EngineState {
  paused: boolean;
  speed: number;
  outages: Record<Channel, boolean>;
  transientFailureRate: Record<Channel, number>;
}

/**
 * Simulates the Campaign Service sending notifications through rate-limited, unreliable
 * providers. Counts are kept as aggregates (not one object per recipient), so a 200k
 * campaign costs the same as a 20-recipient one.
 */
export class SimulationEngine {
  private readonly rng: Rng;
  private readonly now: () => number;
  private campaigns = new Map<string, SimCampaign>();
  private tokens: Record<Channel, number> = { EMAIL: 0, SMS: 0, PUSH: 0 };
  private turn: Record<Channel, number> = { EMAIL: 0, SMS: 0, PUSH: 0 };
  private lastTick: number;
  private nextId = 1;
  paused = false;
  speed: number;
  outages: Record<Channel, boolean> = { EMAIL: false, SMS: false, PUSH: false };
  /** Every provider call made so far, per channel. */
  readonly attempts: Record<Channel, number> = { EMAIL: 0, SMS: 0, PUSH: 0 };
  /** Per-attempt provider failure rate: 15–25% per channel, as in the spec. */
  readonly transientFailureRate: Record<Channel, number>;

  constructor(options: EngineOptions = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.speed = options.speed ?? 10;
    this.lastTick = this.now();
    this.transientFailureRate = {
      EMAIL: 0.15 + this.rng() * 0.1,
      SMS: 0.15 + this.rng() * 0.1,
      PUSH: 0.15 + this.rng() * 0.1,
    };
  }

  addCampaign(input: NewCampaign): Campaign {
    const t = this.now();
    const id = `cmp_${String(this.nextId++).padStart(4, '0')}`;
    const sent = input.progress?.sent ?? 0;
    const failed = input.progress?.failed ?? 0;
    const startAt = t + (input.startInSeconds ?? 0) * 1000;
    const scheduled = startAt > t;
    const campaign: SimCampaign = {
      id,
      tenantId: `tnt_${slug(input.tenantName)}`,
      tenantName: input.tenantName,
      name: input.name,
      channel: input.channel,
      template: {
        title: input.template?.title ?? input.name,
        body: input.template?.body ?? `${input.tenantName}: ${input.name}`,
        imageUrl: input.template?.imageUrl ?? null,
      },
      status: scheduled ? 'SCHEDULED' : 'RUNNING',
      total: input.totalRecipients,
      sent,
      failed,
      fresh: input.totalRecipients - sent - failed,
      retries: [],
      badRecipientRate: input.badRecipientRate ?? 0.02,
      createdAt: t,
      startAt,
      startedAt: scheduled ? null : t,
      completedAt: null,
      updatedAt: t,
      attemptLog: [],
    };
    this.campaigns.set(id, campaign);
    return this.toCampaign(campaign);
  }

  setBadRecipientRate(id: string, rate: number): boolean {
    const c = this.campaigns.get(id);
    if (!c) return false;
    c.badRecipientRate = clamp(rate, 0, 1);
    c.updatedAt = this.now();
    return true;
  }

  /** Marks a campaign FAILED, as if the service gave up on it. */
  abort(id: string): boolean {
    const c = this.campaigns.get(id);
    if (!c || c.status === 'COMPLETED') return false;
    c.status = 'FAILED';
    c.completedAt = c.updatedAt = this.now();
    return true;
  }

  remove(id: string): boolean {
    return this.campaigns.delete(id);
  }

  clear(): void {
    this.campaigns.clear();
  }

  state(): EngineState {
    return {
      paused: this.paused,
      speed: this.speed,
      outages: { ...this.outages },
      transientFailureRate: { ...this.transientFailureRate },
    };
  }

  get(id: string): Campaign | undefined {
    const c = this.campaigns.get(id);
    return c && this.toCampaign(c);
  }

  /** Newest first. */
  list(): Campaign[] {
    return [...this.campaigns.values()].reverse().map((c) => this.toCampaign(c));
  }

  /** The list plus the simulator-only knobs, for the control panel. */
  listForPanel(): (Campaign & { badRecipientRate: number })[] {
    return [...this.campaigns.values()]
      .reverse()
      .map((c) => ({ ...this.toCampaign(c), badRecipientRate: c.badRecipientRate }));
  }

  /** Advances the simulation to the current time. Call it about once a second. */
  tick(): void {
    const t = this.now();
    const elapsedSimSeconds = (Math.max(0, t - this.lastTick) / 1000) * this.speed;
    this.lastTick = t;
    if (this.paused) return;

    for (const c of this.campaigns.values()) {
      if (c.status === 'SCHEDULED' && t >= c.startAt) {
        c.status = 'RUNNING';
        c.startedAt = c.updatedAt = t;
      }
    }

    for (const channel of CHANNELS) {
      // Token bucket: refills at the provider limit, holds at most one minute's worth.
      const refill = (PROVIDER_LIMIT_PER_MIN * elapsedSimSeconds) / 60;
      this.tokens[channel] = Math.min(PROVIDER_LIMIT_PER_MIN, this.tokens[channel] + refill);
      this.dispatch(channel, t);
    }

    for (const c of this.campaigns.values()) {
      if (c.status === 'RUNNING' && c.fresh === 0 && c.retries.length === 0) {
        c.status = 'COMPLETED';
        c.completedAt = c.updatedAt = t;
      }
    }
  }

  /**
   * Shares the channel's tokens fairly between its running campaigns. Who goes first rotates
   * every tick: when there are fewer tokens than campaigns, the head of a fixed order would
   * otherwise take them all.
   */
  private dispatch(channel: Channel, t: number): void {
    let ready = this.running(channel).filter((c) => hasDueWork(c, t));
    if (ready.length === 0) return;
    const first = this.turn[channel]++ % ready.length;
    ready = [...ready.slice(first), ...ready.slice(0, first)];
    while (this.tokens[channel] >= 1 && ready.length > 0) {
      const share = Math.max(1, Math.floor(this.tokens[channel] / ready.length));
      for (const c of ready) {
        const budget = Math.min(share, Math.floor(this.tokens[channel]));
        if (budget < 1) break;
        this.tokens[channel] -= this.send(c, budget, t);
      }
      ready = ready.filter((c) => hasDueWork(c, t));
    }
  }

  /** Sends up to `budget` notifications, retries first. Returns the attempts made. */
  private send(c: SimCampaign, budget: number, t: number): number {
    let left = budget;
    c.retries.sort((a, b) => a.dueAt - b.dueAt);
    while (left > 0 && c.retries[0] && c.retries[0].dueAt <= t) {
      const batch = c.retries[0];
      const n = Math.min(left, batch.count);
      batch.count -= n;
      if (batch.count === 0) c.retries.shift();
      this.attempt(c, n, batch.attempt, t);
      left -= n;
    }
    const fresh = Math.min(left, c.fresh);
    if (fresh > 0) {
      c.fresh -= fresh;
      this.attempt(c, fresh, 1, t);
      left -= fresh;
    }
    const used = budget - left;
    if (used > 0) {
      this.attempts[c.channel] += used;
      const windowMs = 60_000 / this.speed;
      c.attemptLog = c.attemptLog.filter((e) => e.at > t - windowMs);
      c.attemptLog.push({ at: t, count: used });
      c.updatedAt = t;
    }
    return used;
  }

  private attempt(c: SimCampaign, n: number, attempt: number, t: number): void {
    const transient = this.outages[c.channel] ? 1 : this.transientFailureRate[c.channel];
    let toRetry = 0;
    for (let i = 0; i < n; i++) {
      // A bad recipient fails on the first try and is never retried.
      if (attempt === 1 && this.rng() < c.badRecipientRate) c.failed++;
      else if (this.rng() < transient) {
        if (attempt < MAX_ATTEMPTS) toRetry++;
        else c.failed++;
      } else c.sent++;
    }
    if (toRetry > 0) {
      const delayMs = ((RETRY_BASE_SECONDS * 2 ** (attempt - 1)) / this.speed) * 1000;
      c.retries.push({ dueAt: t + delayMs, attempt: attempt + 1, count: toRetry });
    }
  }

  private running(channel: Channel): SimCampaign[] {
    return [...this.campaigns.values()].filter(
      (c) => c.channel === channel && c.status === 'RUNNING',
    );
  }

  private toCampaign(c: SimCampaign): Campaign {
    const t = this.now();
    const windowMs = 60_000 / this.speed; // one simulated minute
    c.attemptLog = c.attemptLog.filter((e) => e.at > t - windowMs);
    const retrying = c.retries.reduce((sum, b) => sum + b.count, 0);
    const pending = c.total - c.sent - c.failed;
    return {
      id: c.id,
      tenantId: c.tenantId,
      tenantName: c.tenantName,
      name: c.name,
      channel: c.channel,
      status: c.status,
      totalRecipients: c.total,
      sentCount: c.sent,
      failedCount: c.failed,
      pendingCount: pending,
      retryingCount: retrying,
      throughputPerMin: c.attemptLog.reduce((sum, e) => sum + e.count, 0),
      etaSeconds: c.status === 'RUNNING' ? this.etaSeconds(c, pending) : null,
      template: { ...c.template },
      createdAt: iso(c.createdAt),
      scheduledFor: iso(c.startAt),
      startedAt: c.startedAt === null ? null : iso(c.startedAt),
      completedAt: c.completedAt === null ? null : iso(c.completedAt),
      updatedAt: iso(c.updatedAt),
    };
  }

  /** Remaining work over this campaign's share of the channel limit, in real seconds. */
  private etaSeconds(c: SimCampaign, pending: number): number {
    const sharers = Math.max(1, this.running(c.channel).length);
    const perRealSecond = (PROVIDER_LIMIT_PER_MIN / 60 / sharers) * this.speed;
    return Math.ceil(pending / perRealSecond);
  }
}

function hasDueWork(c: SimCampaign, t: number): boolean {
  return c.fresh > 0 || c.retries.some((b) => b.dueAt <= t);
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}
