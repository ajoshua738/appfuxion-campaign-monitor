import { z } from 'zod';

// The API contract between the app and the Campaign Service. The mock server builds its
// responses from these same schemas, so the two cannot drift apart.

export const ChannelSchema = z.enum(['EMAIL', 'SMS', 'PUSH']);
export type Channel = z.infer<typeof ChannelSchema>;

export const CampaignStatusSchema = z.enum(['SCHEDULED', 'RUNNING', 'COMPLETED', 'FAILED']);
export type CampaignStatus = z.infer<typeof CampaignStatusSchema>;

export const TemplateSchema = z.object({
  title: z.string(),
  body: z.string(),
  imageUrl: z.url().nullable(),
});
export type Template = z.infer<typeof TemplateSchema>;

const count = z.number().int().nonnegative();

export const CampaignSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  tenantName: z.string(),
  name: z.string(),
  channel: ChannelSchema,
  status: CampaignStatusSchema,
  totalRecipients: count,
  /** Delivered by the provider. */
  sentCount: count,
  /** Gave up on: permanent errors, or transient ones that ran out of retries. */
  failedCount: count,
  /** Not finished yet: total - sent - failed. Includes the ones waiting to retry. */
  pendingCount: count,
  /** Waiting for a retry after a transient provider error. */
  retryingCount: count,
  /** Send attempts in the last minute, against the channel's 100/min provider limit. */
  throughputPerMin: count,
  /** Estimated seconds until done; null unless running. */
  etaSeconds: count.nullable(),
  template: TemplateSchema,
  createdAt: z.iso.datetime(),
  /** When sending is (or was) due to start. */
  scheduledFor: z.iso.datetime(),
  startedAt: z.iso.datetime().nullable(),
  completedAt: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime(),
});
export type Campaign = z.infer<typeof CampaignSchema>;

export const CampaignListSchema = z.object({
  items: z.array(CampaignSchema),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: count,
});
export type CampaignList = z.infer<typeof CampaignListSchema>;

export const HealthSchema = z.object({
  status: z.literal('ok'),
  time: z.iso.datetime(),
});
export type Health = z.infer<typeof HealthSchema>;

export const ApiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorSchema>;
