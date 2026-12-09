import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LockGate } from '../LockGate';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async () => null,
    setItem: async () => undefined,
    removeItem: async () => undefined,
  },
}));
jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn(async () => undefined),
  allowScreenCaptureAsync: jest.fn(async () => undefined),
  enableAppSwitcherProtectionAsync: jest.fn(async () => undefined),
  disableAppSwitcherProtectionAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const auth = LocalAuthentication as jest.Mocked<typeof LocalAuthentication>;

async function renderGate() {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <LockGate>
        <Text>Tenant data</Text>
      </LockGate>
    </SafeAreaProvider>,
  );
  // The first prompt waits for a frame, then for the mocked native calls.
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  auth.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG);
});
afterEach(() => jest.useRealTimers());

it('hides the app until the fingerprint is accepted', async () => {
  auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
  await renderGate();
  expect(screen.getByText('Campaign Monitor is locked')).toBeTruthy();
  expect(screen.queryByText('Tenant data', { includeHiddenElements: false })).toBeNull();

  auth.authenticateAsync.mockResolvedValueOnce({ success: true });
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Unlock' })));
  expect(screen.queryByText('Campaign Monitor is locked')).toBeNull();
  expect(screen.getByText('Tenant data')).toBeTruthy();
});

it('says a fingerprint was not recognised, and stays locked', async () => {
  auth.authenticateAsync.mockResolvedValueOnce({
    success: false,
    error: 'authentication_failed',
  });
  await renderGate();
  expect(screen.getByText('Not recognised. Try again.')).toBeTruthy();
  expect(screen.queryByText('Tenant data', { includeHiddenElements: false })).toBeNull();
});

it('asks for a screen lock when the phone has none', async () => {
  auth.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.NONE);
  await renderGate();
  expect(screen.getByText('Set up a screen lock first')).toBeTruthy();
  expect(auth.authenticateAsync).not.toHaveBeenCalled();
});

it('stays locked when the prompt itself fails', async () => {
  auth.authenticateAsync.mockRejectedValueOnce(new Error('no activity'));
  await renderGate();
  expect(screen.getByText("Couldn't show the unlock prompt. Try again.")).toBeTruthy();
  expect(screen.queryByText('Tenant data', { includeHiddenElements: false })).toBeNull();
});
