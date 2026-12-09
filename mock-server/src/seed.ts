import type { NewCampaign, SimulationEngine } from './engine';

// The demo scenario: 2 red, 1 amber, 2 green and 1 scheduled. Each campaign starts part-way
// through, with a bad-recipient rate that keeps it near its starting failure rate.
export const DEMO_SCENARIO: NewCampaign[] = [
  {
    tenantName: 'Lumen Mart',
    name: 'Year-end sale',
    channel: 'PUSH',
    totalRecipients: 200_000,
    badRecipientRate: 0.025,
    progress: { sent: 14_280, failed: 439 },
    template: {
      title: 'Year-end sale starts now',
      body: 'Up to 60% off home and kitchen until 31 December. Tap to see today’s deals.',
      // Served by this server; turned into an absolute URL per request.
      imageUrl: '/media/year-end-sale.svg',
    },
  },
  {
    tenantName: 'Harbor Bank',
    name: 'Card statement ready',
    channel: 'EMAIL',
    totalRecipients: 50_000,
    badRecipientRate: 0.03,
    progress: { sent: 3_124, failed: 121 },
  },
  {
    tenantName: 'Pinecrest Insurance',
    name: 'Policy renewal reminder',
    channel: 'EMAIL',
    totalRecipients: 60_000,
    badRecipientRate: 0.17,
    progress: { sent: 3_320, failed: 693 },
  },
  {
    tenantName: 'Harbor Bank',
    name: 'OTP fallback',
    channel: 'SMS',
    totalRecipients: 40_000,
    badRecipientRate: 0.21,
    progress: { sent: 1_895, failed: 512 },
  },
  {
    tenantName: 'Altair Airways',
    name: 'Flight delay notice',
    channel: 'PUSH',
    totalRecipients: 120_000,
    badRecipientRate: 0.24,
    progress: { sent: 6_140, failed: 2_004 },
    template: {
      title: 'Flight AL 642 delayed',
      body: 'Your 18:40 flight to Penang now leaves at 20:15. Rebook or ask for a refund in the app. Gate details follow an hour before departure.',
      imageUrl: null,
    },
  },
  {
    tenantName: 'Lumen Mart',
    name: 'Loyalty points expiry',
    channel: 'EMAIL',
    totalRecipients: 30_000,
    // Starts 5 real minutes after the server starts or the demo is reset.
    startInSeconds: 5 * 60,
  },
];

export function loadDemoScenario(engine: SimulationEngine): void {
  engine.clear();
  for (const campaign of DEMO_SCENARIO) engine.addCampaign(campaign);
}
