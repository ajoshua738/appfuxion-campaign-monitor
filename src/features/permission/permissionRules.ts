/**
 * Notification permission, reduced to what the app acts on.
 * - allowed: alerts can show
 * - ask: Android can still show its own prompt
 * - blocked: it can't (two refusals on Android 11+, one on iOS); only system settings can change it
 */
export type PermissionStatus = 'unknown' | 'allowed' | 'ask' | 'blocked';

/** Our own dialogs. "why" follows a refusal; "settings" is for when Android won't ask again. */
export type PermissionDialog = 'none' | 'why' | 'settings';

export function toStatus(p: { granted: boolean; canAskAgain: boolean }): PermissionStatus {
  if (p.granted) return 'allowed';
  return p.canAskAgain ? 'ask' : 'blocked';
}

/**
 * Each cold start tries Android's prompt while notifications are off, even when the last answer
 * was "blocked": that answer is cached from the last refusal and goes stale once the person
 * allows and later disallows in system settings. When Android really won't ask, the request
 * returns at once with no prompt, and afterPrompt sends to settings.
 */
export function shouldAskAtLaunch(status: PermissionStatus): boolean {
  return status === 'ask' || status === 'blocked';
}

/**
 * Which of our dialogs follows a request. Every refusal of the launch prompt is explained once:
 * - Android can still ask: "why", with one more try.
 * - Android can't any more: "open settings". That includes a single "Don't allow" after the
 *   person switched notifications off in system settings, which Android counts as the first.
 * - Android showed nothing (blocked before and after): "open settings", wherever it came from.
 * A refusal from our own dialog or the list's "Turn on" just closes: the person has said no twice
 * in a row, the list keeps its reminder, and the next cold start asks again.
 */
export function afterPrompt(
  before: PermissionStatus,
  after: PermissionStatus,
  fromWhy: boolean,
): PermissionDialog {
  if (after === 'allowed') return 'none';
  if (before === 'blocked' && after === 'blocked') return 'settings';
  if (fromWhy) return 'none';
  return after === 'ask' ? 'why' : 'settings';
}
