import type { Channel } from '@/data/schemas';

const countFormat = new Intl.NumberFormat('en-US');

export function formatCount(n: number): string {
  return countFormat.format(n);
}

/** 0.2456 → "24.6%" */
export function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

const channelNames: Record<Channel, string> = { EMAIL: 'Email', SMS: 'SMS', PUSH: 'Push' };

export function channelLabel(channel: Channel): string {
  return channelNames[channel];
}

/** Wall-clock time with seconds, in the device's own format. */
export function formatClock(time: number): string {
  return new Date(time).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatTime(time: number): string {
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** 24060 → "6 h 41 min", 720 → "12 min", 30 → "under a minute" */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return 'under a minute';
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (hours >= 48) return `${Math.round(hours / 24)} days`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** "just now", "3 min ago", "2 h ago" */
export function formatAgo(time: number, now: number): string {
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}
