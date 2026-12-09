import { Platform } from 'react-native';

import type { ApiConfig } from './api';

/*
 * Where the API is and the key it expects, read from `.env` when Metro starts (see
 * `.env.example`). Like BuildConfig fields filled from secrets.properties: kept out of git, but
 * still inside the built app, so this only suits the mock's development key. A production app
 * ships no shared key; each user signs in and gets a short-lived token (ENGINEERING_NOTES §5).
 */

// Unset: the local mock server. The Android emulator reaches the computer at 10.0.2.2; the iOS
// simulator shares its localhost.
const LOCAL_MOCK = Platform.select({
  android: 'http://10.0.2.2:4000',
  default: 'http://localhost:4000',
});

export const apiConfig: ApiConfig = {
  baseUrl: process.env.EXPO_PUBLIC_API_URL || LOCAL_MOCK,
  apiKey: process.env.EXPO_PUBLIC_API_KEY ?? '',
};
