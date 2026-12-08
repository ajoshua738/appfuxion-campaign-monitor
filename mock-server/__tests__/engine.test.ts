/**
 * @jest-environment node
 */
import {
  MAX_ATTEMPTS,
  PROVIDER_LIMIT_PER_MIN,
  SimulationEngine,
  seededRng,
  type EngineOptions,
} from '../src/engine';

function setup(options: EngineOptions = {}) {
  let t = 0;
  const engine = new SimulationEngine({ rng: seededRng(42), now: () => t, speed: 1, ...options });
  const run = (seconds: number, onTick?: () => void) => {
    for (let i = 0; i < seconds; i++) {
      t += 1000;
      engine.tick();
      onTick?.();
    }
  };
  return { engine, run };
}

describe('SimulationEngine', () => {
  it('never exceeds 100 provider calls per minute on a channel', () => {
    const { engine, run } = setup();
    engine.addCampaign({ tenantName: 'A', name: 'a', channel: 'SMS', totalRecipients: 10_000 });
    engine.addCampaign({ tenantName: 'B', name: 'b', channel: 'SMS', totalRecipients: 10_000 });

    run(5 * 60);

    expect(engine.attempts.SMS).toBeLessThanOrEqual(5 * PROVIDER_LIMIT_PER_MIN);
    expect(engine.attempts.SMS).toBeGreaterThanOrEqual(5 * PROVIDER_LIMIT_PER_MIN - 2);
  });

  it('shares a channel fairly between its running campaigns', () => {
    const { engine, run } = setup();
    const a = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'PUSH',
      totalRecipients: 9_000,
    });
    const b = engine.addCampaign({
      tenantName: 'B',
      name: 'b',
      channel: 'PUSH',
      totalRecipients: 9_000,
    });

    run(120);

    // Fair share is measured in provider calls (retries included), not recipients finished.
    const rateA = engine.get(a.id)!.throughputPerMin;
    const rateB = engine.get(b.id)!.throughputPerMin;
    expect(rateA + rateB).toBeGreaterThanOrEqual(PROVIDER_LIMIT_PER_MIN - 2);
    expect(Math.abs(rateA - rateB)).toBeLessThanOrEqual(2);
  });

  it('keeps sent + failed + pending equal to the total on every tick', () => {
    const { engine, run } = setup({ speed: 30 });
    const { id } = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'EMAIL',
      totalRecipients: 2_000,
      badRecipientRate: 0.1,
    });

    run(200, () => {
      const c = engine.get(id)!;
      expect(c.sentCount + c.failedCount + c.pendingCount).toBe(c.totalRecipients);
      expect(c.retryingCount).toBeLessThanOrEqual(c.pendingCount);
    });
  });

  it(`gives up after ${MAX_ATTEMPTS} attempts when the provider is down`, () => {
    const { engine, run } = setup({ speed: 60 });
    engine.outages.PUSH = true;
    const { id } = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'PUSH',
      totalRecipients: 50,
      badRecipientRate: 0,
    });

    run(120);

    const c = engine.get(id)!;
    expect(c).toMatchObject({
      status: 'COMPLETED',
      sentCount: 0,
      failedCount: 50,
      retryingCount: 0,
    });
    expect(engine.attempts.PUSH).toBe(50 * MAX_ATTEMPTS);
  });

  it('waits longer before each retry (exponential backoff)', () => {
    const { engine, run } = setup({ speed: 1 });
    engine.outages.SMS = true;
    const { id } = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'SMS',
      totalRecipients: 1,
      badRecipientRate: 0,
    });

    run(1); // attempt 1 fails; retry 2 is due 30 s later
    expect(engine.attempts.SMS).toBe(1);
    run(29);
    expect(engine.attempts.SMS).toBe(1);
    run(1); // attempt 2 fails; retry 3 is due 60 s later
    expect(engine.attempts.SMS).toBe(2);
    run(59);
    expect(engine.attempts.SMS).toBe(2);
    run(1);
    expect(engine.attempts.SMS).toBe(3);
    expect(engine.get(id)!.failedCount).toBe(1);
  });

  it('fails bad recipients on the first attempt without retrying', () => {
    const { engine, run } = setup({ speed: 60 });
    const { id } = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'EMAIL',
      totalRecipients: 100,
      badRecipientRate: 1,
    });

    run(10);

    expect(engine.get(id)!.failedCount).toBe(100);
    expect(engine.attempts.EMAIL).toBe(100);
  });

  it('ends close to the bad-recipient rate plus retries that run out', () => {
    const { engine, run } = setup({ speed: 60 });
    const { id } = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'SMS',
      totalRecipients: 4_000,
      badRecipientRate: 0.3,
    });

    run(60 * 60);

    const c = engine.get(id)!;
    const p = engine.transientFailureRate.SMS;
    const expected = 0.3 + 0.7 * p ** MAX_ATTEMPTS;
    expect(c.status).toBe('COMPLETED');
    expect(c.failedCount / c.totalRecipients).toBeCloseTo(expected, 1);
  });

  it('starts a scheduled campaign at its start time', () => {
    const { engine, run } = setup();
    const { id } = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'PUSH',
      totalRecipients: 10,
      startInSeconds: 60,
    });

    expect(engine.get(id)!.status).toBe('SCHEDULED');
    run(59);
    expect(engine.get(id)!.status).toBe('SCHEDULED');
    run(1);
    expect(engine.get(id)!.status).toBe('RUNNING');
  });

  it('makes no progress while paused', () => {
    const { engine, run } = setup({ speed: 30 });
    engine.addCampaign({ tenantName: 'A', name: 'a', channel: 'SMS', totalRecipients: 1_000 });
    engine.paused = true;

    run(30);

    expect(engine.attempts.SMS).toBe(0);
  });

  it('reports throughput per simulated minute and an ETA while running', () => {
    const { engine, run } = setup({ speed: 10 });
    const { id } = engine.addCampaign({
      tenantName: 'A',
      name: 'a',
      channel: 'EMAIL',
      totalRecipients: 100_000,
    });

    run(30);

    const c = engine.get(id)!;
    expect(c.throughputPerMin).toBeGreaterThan(90);
    expect(c.throughputPerMin).toBeLessThanOrEqual(PROVIDER_LIMIT_PER_MIN);
    expect(c.etaSeconds).toBeGreaterThan(0);
  });
});
