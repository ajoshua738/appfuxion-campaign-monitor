import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// The emulator reaches the Mac's localhost at 10.0.2.2; the iOS simulator shares it directly.
// A phone on Wi-Fi needs the Mac's LAN address: set it in Settings (step 6) or via
// EXPO_PUBLIC_API_URL.
export const DEFAULT_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  Platform.select({ android: 'http://10.0.2.2:4000', default: 'http://localhost:4000' });

/**
 * The mock server's development key. A production app would get a per-user token from a
 * sign-in flow instead of shipping a key.
 */
const DEFAULT_API_KEY = process.env.EXPO_PUBLIC_API_KEY ?? 'dev-campaign-monitor-key';
const API_KEY_NAME = 'api-key';

/** The API key, kept in the Keystore/Keychain rather than in plain app storage. */
export async function loadApiKey(): Promise<string> {
  const stored = await SecureStore.getItemAsync(API_KEY_NAME);
  if (stored) return stored;
  await SecureStore.setItemAsync(API_KEY_NAME, DEFAULT_API_KEY, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return DEFAULT_API_KEY;
}
