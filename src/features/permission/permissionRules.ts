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
 * Which of our dialogs follows a request.
 * - Android showed nothing (blocked before and after): "open settings".
 * - A first refusal: "why", once. A refusal from that dialog, or one that leaves Android unable to
 *   ask again, just closes; the list keeps its reminder and the next cold start asks again.
 */
export function afterPrompt(
  before: PermissionStatus,
  after: PermissionStatus,
  fromWhy: boolean,
): PermissionDialog {
  if (after === 'allowed') return 'none';
  if (after === 'blocked') return before === 'blocked' ? 'settings' : 'none';
  return fromWhy ? 'none' : 'why';
}
