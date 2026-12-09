import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useSettings } from '@/features/settings/settingsStore';
import { log } from '@/lib/log';

import { shouldRelock, unlockMessage } from './lockPolicy';

/**
 * - locked: data is hidden until the person unlocks
 * - needsSetup: the phone has no PIN, pattern or fingerprint, so there is nothing to unlock with
 * - unlocked: the app is usable
 */
export type LockStatus = 'locked' | 'needsSetup' | 'unlocked';

/**
 * The app lock, like a BiometricPrompt gate in an Activity's onResume. Starts locked on every
 * cold start, and locks again when the app comes back after the chosen timeout.
 */
export function useAppLock() {
  const [status, setStatus] = useState<LockStatus>('locked');
  const [message, setMessage] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);
  // Read inside the AppState listener, which outlives renders.
  const statusRef = useRef<LockStatus>('locked');
  const authenticatingRef = useRef(false);
  const backgroundedAt = useRef<number | null>(null);

  const setLockStatus = (next: LockStatus) => {
    statusRef.current = next;
    setStatus(next);
  };

  const unlock = useCallback(async () => {
    if (authenticatingRef.current) return;
    authenticatingRef.current = true;
    setAuthenticating(true);
    setMessage(null);
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) {
        setLockStatus('needsSetup');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Campaign Monitor',
        promptSubtitle: 'Tenant campaign data is protected',
        // The screen lock PIN works when the fingerprint doesn't.
        disableDeviceFallback: false,
      });
      if (result.success) {
        setLockStatus('unlocked');
        backgroundedAt.current = null;
        return;
      }
      const { text, needsSetup } = unlockMessage(result.error);
      log('lock', `unlock failed: ${result.error}`);
      if (needsSetup) setLockStatus('needsSetup');
      setMessage(text);
    } catch (error) {
      // Stays locked: a broken prompt must never open the app.
      log('lock', `prompt error: ${String(error)}`);
      setMessage("Couldn't show the unlock prompt. Try again.");
    } finally {
      authenticatingRef.current = false;
      setAuthenticating(false);
    }
  }, []);

  useEffect(() => {
    // Prompt once the lock screen has been drawn, so the dialog never opens over the app.
    const frame = requestAnimationFrame(() => void unlock());
    const sub = AppState.addEventListener('change', (next) => {
      // The PIN screen is its own Activity, so the app "leaves" while it is up: ignore that.
      if (authenticatingRef.current) return;
      if (next === 'background') {
        if (statusRef.current === 'unlocked') backgroundedAt.current = Date.now();
        return;
      }
      if (next !== 'active') return;
      const timeout = useSettings.getState().lockTimeoutSec;
      if (
        statusRef.current === 'unlocked' &&
        shouldRelock(backgroundedAt.current, Date.now(), timeout)
      ) {
        setLockStatus('locked');
      }
      backgroundedAt.current = null;
      // Locked (or back from adding a screen lock in Settings): ask straight away.
      if (statusRef.current !== 'unlocked') {
        if (statusRef.current === 'needsSetup') setLockStatus('locked');
        void unlock();
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      sub.remove();
    };
  }, [unlock]);

  return { status, message, authenticating, unlock };
}
