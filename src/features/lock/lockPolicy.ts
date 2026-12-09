import type { LocalAuthenticationError } from 'expo-local-authentication';

/** Whether coming back to the app needs the fingerprint again. 0 means every time. */
export function shouldRelock(
  backgroundedAt: number | null,
  now: number,
  timeoutSec: number,
): boolean {
  if (backgroundedAt === null) return false;
  return timeoutSec === 0 || now - backgroundedAt >= timeoutSec * 1000;
}

/**
 * What the lock screen says after a failed unlock. null means say nothing: the person closed
 * the prompt themselves, or the system did (another app, screen off).
 */
export function unlockMessage(error: LocalAuthenticationError): {
  text: string | null;
  /** The device has no lock at all, so there is nothing to unlock with. */
  needsSetup: boolean;
} {
  switch (error) {
    case 'user_cancel':
    case 'system_cancel':
    case 'app_cancel':
    case 'user_fallback':
      return { text: null, needsSetup: false };
    case 'not_enrolled':
    case 'passcode_not_set':
    case 'not_available':
      return { text: null, needsSetup: true };
    case 'lockout':
      return { text: 'Too many tries. Use your screen lock PIN instead.', needsSetup: false };
    case 'authentication_failed':
      return { text: 'Not recognised. Try again.', needsSetup: false };
    default:
      return { text: "Couldn't unlock. Try again.", needsSetup: false };
  }
}
