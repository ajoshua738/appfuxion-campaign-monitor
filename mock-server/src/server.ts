import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { z } from 'zod';

import {
  CampaignListSchema,
  CampaignSchema,
  CampaignStatusSchema,
  ChannelSchema,
  HealthSchema,
  type Campaign,
} from '../../src/data/schemas';
import { SimulationEngine } from './engine';
import { banner } from './media';
import { loadDemoScenario } from './seed';

/** Faults the control panel can inject into the public API, to demo the app's error states. */
export interface Faults {
  latencyMs: number;
  errorRate: number;
  offline: boolean;
}

export interface ServerOptions {
  engine: SimulationEngine;
  apiKey: string;
  logger?: boolean;
  rng?: () => number;
}

const ListQuery = z.object({
  status: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',') : undefined))
    .pipe(z.array(CampaignStatusSchema).optional()),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
});

const NewCampaignBody = z.object({
  tenantName: z.string().min(1),
  name: z.string().min(1),
  channel: ChannelSchema,
  totalRecipients: z.number().int().positive().max(5_000_000),
  badRecipientRate: z.number().min(0).max(1).optional(),
  startInSeconds: z.number().int().nonnegative().optional(),
  template: z
    .object({ title: z.string(), body: z.string(), imageUrl: z.string().nullable() })
    .partial()
    .optional(),
});

const CampaignPatch = z.object({
  badRecipientRate: z.number().min(0).max(1).optional(),
  abort: z.literal(true).optional(),
});

const FaultsPatch = z
  .object({
    latencyMs: z.number().int().min(0).max(30_000),
    errorRate: z.number().min(0).max(1),
    offline: z.boolean(),
  })
  .partial();

const EnginePatch = z
  .object({ paused: z.boolean(), speed: z.number().int().min(1).max(120) })
  .partial();

export function buildServer({ engine, apiKey, logger = false, rng = Math.random }: ServerOptions) {
  const app: FastifyInstance = Fastify({ logger });
  const faults: Faults = { latencyMs: 0, errorRate: 0, offline: false };
  const adminHtml = readFileSync(join(__dirname, 'admin.html'), 'utf8');

  // ---- Public API: what the app calls. Faults and auth apply here only. ----

  const injectFaults = async (request: FastifyRequest, reply: FastifyReply) => {
    if (faults.offline) {
      // Drop the connection without answering, like an unreachable server.
      reply.hijack();
      request.raw.socket.destroy();
      return reply;
    }
    if (faults.latencyMs > 0) await sleep(faults.latencyMs);
    if (rng() < faults.errorRate) {
      return reply.code(503).send({ code: 'unavailable', message: 'Injected server error' });
    }
  };

  const requireApiKey = async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers.authorization !== `Bearer ${apiKey}`) {
      return reply.code(401).send({ code: 'unauthorized', message: 'Missing or wrong API key' });
    }
  };

  app.get('/health', { onRequest: injectFaults }, async () =>
    HealthSchema.parse({ status: 'ok', time: new Date().toISOString() }),
  );

  app.get('/campaigns', { onRequest: [injectFaults, requireApiKey] }, async (request, reply) => {
    const query = ListQuery.safeParse(request.query);
    if (!query.success) return badRequest(reply, query.error);
    const { status, page, pageSize } = query.data;
    const all = engine.list().filter((c) => !status || status.includes(c.status));
    const items = all.slice((page - 1) * pageSize, page * pageSize);
    return CampaignListSchema.parse({
      items: items.map((c) => withAbsoluteMedia(c, request)),
      page,
      pageSize,
      total: all.length,
    });
  });

  app.get<{ Params: { id: string } }>(
    '/campaigns/:id',
    { onRequest: [injectFaults, requireApiKey] },
    async (request, reply) => {
      const campaign = engine.get(request.params.id);
      if (!campaign) return notFound(reply);
      return CampaignSchema.parse(withAbsoluteMedia(campaign, request));
    },
  );

  app.get<{ Params: { file: string } }>('/media/:file', async (request, reply) => {
    const svg = banner(request.params.file);
    if (!svg) return notFound(reply);
    return reply.type('image/svg+xml').send(svg);
  });

  // ---- Simulator controls: used by the /admin page. Local development only. ----

  app.get('/admin', async (_request, reply) => reply.type('text/html').send(adminHtml));

  app.get('/sim/state', async () => ({
    engine: engine.state(),
    faults,
    campaigns: engine.listForPanel(),
  }));

  app.post('/sim/campaigns', async (request, reply) => {
    const body = NewCampaignBody.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);
    return reply.code(201).send(engine.addCampaign(body.data));
  });

  app.patch<{ Params: { id: string } }>('/sim/campaigns/:id', async (request, reply) => {
    const body = CampaignPatch.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);
    const { id } = request.params;
    if (!engine.get(id)) return notFound(reply);
    if (body.data.badRecipientRate !== undefined) {
      engine.setBadRecipientRate(id, body.data.badRecipientRate);
    }
    if (body.data.abort) engine.abort(id);
    return engine.get(id);
  });

  app.delete<{ Params: { id: string } }>('/sim/campaigns/:id', async (request, reply) => {
    if (!engine.remove(request.params.id)) return notFound(reply);
    return reply.code(204).send();
  });

  app.patch<{ Params: { channel: string } }>('/sim/channels/:channel', async (request, reply) => {
    const channel = ChannelSchema.safeParse(request.params.channel);
    const body = z.object({ outage: z.boolean() }).safeParse(request.body);
    if (!channel.success) return notFound(reply);
    if (!body.success) return badRequest(reply, body.error);
    engine.outages[channel.data] = body.data.outage;
    return engine.state();
  });

  app.patch('/sim/faults', async (request, reply) => {
    const body = FaultsPatch.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);
    Object.assign(faults, body.data);
    return faults;
  });

  app.patch('/sim/engine', async (request, reply) => {
    const body = EnginePatch.safeParse(request.body);
    if (!body.success) return badRequest(reply, body.error);
    if (body.data.paused !== undefined) engine.paused = body.data.paused;
    if (body.data.speed !== undefined) engine.speed = body.data.speed;
    return engine.state();
  });

  app.post('/sim/reset', async () => {
    loadDemoScenario(engine);
    Object.assign(faults, { latencyMs: 0, errorRate: 0, offline: false });
    engine.outages = { EMAIL: false, SMS: false, PUSH: false };
    engine.paused = false;
    return { ok: true };
  });

  app.post('/sim/clear', async () => {
    engine.clear();
    return { ok: true };
  });

  return { app, faults };
}

/** Media paths are stored relative; the absolute URL depends on how the client reached us. */
function withAbsoluteMedia(campaign: Campaign, request: FastifyRequest): Campaign {
  const { imageUrl } = campaign.template;
  if (!imageUrl?.startsWith('/')) return campaign;
  const origin = `${request.protocol}://${request.host}`;
  return { ...campaign, template: { ...campaign.template, imageUrl: origin + imageUrl } };
}

function badRequest(reply: FastifyReply, error: z.ZodError) {
  return reply.code(400).send({ code: 'bad_request', message: z.prettifyError(error) });
}

function notFound(reply: FastifyReply) {
  return reply.code(404).send({ code: 'not_found', message: 'Not found' });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
