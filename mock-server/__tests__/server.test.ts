/**
 * @jest-environment node
 */
import { CampaignListSchema, CampaignSchema, HealthSchema } from '../../src/data/schemas';
import { SimulationEngine, seededRng } from '../src/engine';
import { loadDemoScenario } from '../src/seed';
import { buildServer } from '../src/server';

const apiKey = 'test-key';
const auth = { authorization: `Bearer ${apiKey}` };

function setup() {
  const engine = new SimulationEngine({
    rng: seededRng(7),
    now: () => Date.parse('2026-12-08T10:00:00Z'),
  });
  loadDemoScenario(engine);
  const { app, faults } = buildServer({ engine, apiKey });
  return { app, faults, engine };
}

describe('mock Campaign Service API', () => {
  it('answers /health without a key', async () => {
    const { app } = setup();
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(HealthSchema.safeParse(res.json()).success).toBe(true);
  });

  it('rejects /campaigns without the API key', async () => {
    const { app } = setup();
    const res = await app.inject({ method: 'GET', url: '/campaigns' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ code: 'unauthorized' });
  });

  it('lists campaigns in the shared contract, with absolute media URLs', async () => {
    const { app } = setup();
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns',
      headers: { ...auth, host: '10.0.2.2:4000' },
    });
    expect(res.statusCode).toBe(200);
    const body = CampaignListSchema.parse(res.json());
    expect(body.total).toBe(6);
    const sale = body.items.find((c) => c.name === 'Year-end sale')!;
    expect(sale.template.imageUrl).toBe('http://10.0.2.2:4000/media/year-end-sale.svg');
  });

  it('filters by status and pages the results', async () => {
    const { app } = setup();
    const res = await app.inject({
      method: 'GET',
      url: '/campaigns?status=SCHEDULED',
      headers: auth,
    });
    expect(CampaignListSchema.parse(res.json()).items.map((c) => c.name)).toEqual([
      'Loyalty points expiry',
    ]);

    const page = await app.inject({
      method: 'GET',
      url: '/campaigns?page=2&pageSize=4',
      headers: auth,
    });
    expect(CampaignListSchema.parse(page.json()).items).toHaveLength(2);
  });

  it('rejects a bad query with 400', async () => {
    const { app } = setup();
    const res = await app.inject({ method: 'GET', url: '/campaigns?pageSize=1000', headers: auth });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ code: 'bad_request' });
  });

  it('returns one campaign, or 404', async () => {
    const { app, engine } = setup();
    const [first] = engine.list();
    const ok = await app.inject({ method: 'GET', url: `/campaigns/${first!.id}`, headers: auth });
    expect(CampaignSchema.parse(ok.json()).id).toBe(first!.id);

    const missing = await app.inject({ method: 'GET', url: '/campaigns/nope', headers: auth });
    expect(missing.statusCode).toBe(404);
  });

  it('injects server errors when the panel asks for them', async () => {
    const { app, faults } = setup();
    faults.errorRate = 1;
    const res = await app.inject({ method: 'GET', url: '/campaigns', headers: auth });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ code: 'unavailable' });
  });

  it('creates a campaign from the control panel', async () => {
    const { app } = setup();
    const created = await app.inject({
      method: 'POST',
      url: '/sim/campaigns',
      payload: {
        tenantName: 'Altair Airways',
        name: 'Gate change',
        channel: 'PUSH',
        totalRecipients: 500,
      },
    });
    expect(created.statusCode).toBe(201);

    const list = await app.inject({ method: 'GET', url: '/campaigns', headers: auth });
    expect(CampaignListSchema.parse(list.json()).items[0]!.name).toBe('Gate change');
  });

  it('rejects an invalid new campaign', async () => {
    const { app } = setup();
    const res = await app.inject({ method: 'POST', url: '/sim/campaigns', payload: { name: 'x' } });
    expect(res.statusCode).toBe(400);
  });
});
