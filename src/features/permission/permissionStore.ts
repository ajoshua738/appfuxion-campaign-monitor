import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AppState, Linking, Platform } from 'react-native';
import { create } from 'zustand';

import { log } from '@/lib/log';

import {
  afterPrompt,
  toStatus,
  type PermissionDialog,
  type PermissionStatus,
} from './permissionRules';

interface PermissionState {
  status: PermissionStatus;
  dialog: PermissionDialog;
  /** Android's prompt is on screen. */
  requesting: boolean;
  refresh: () => Promise<void>;
  /** Shows Android's prompt; fromWhy when it comes from our "why" dialog. */
  request: (fromWhy?: boolean) => Promise<void>;
  /** The list banner's and Settings' "Turn on". */
  turnOn: () => void;
  showDialog: (dialog: PermissionDialog) => void;
  openSystemSettings: () => Promise<void>;
}

/** One permission state for the whole app: the launch flow, the list banner and Settings. */
export const usePermission = create<PermissionState>((set, get) => ({
  status: 'unknown',
  dialog: 'none',
  requesting: false,

  async refresh() {
    try {
      const status = toStatus(await Notifications.getPermissionsAsync());
      // Back from system settings with notifications on: nothing left to ask for.
      set(status === 'allowed' ? { status, dialog: 'none' } : { status });
    } catch (error) {
      log('permission', `read failed: ${String(error)}`);
    }
  },

  async request(fromWhy = false) {
    const before = get().status;
    set({ dialog: 'none', requesting: true });
    try {
      const status = toStatus(await Notifications.requestPermissionsAsync());
      log('permission', `prompt answered: ${before} → ${status}`);
      set({ status, dialog: afterPrompt(before, status, fromWhy) });
    } catch (error) {
      log('permission', `prompt failed: ${String(error)}`);
      set({ dialog: 'settings' });
    } finally {
      set({ requesting: false });
    }
  },

  turnOn() {
    // Android's prompt if it will still show one, else (at once) the settings dialog.
    if (get().status !== 'allowed') void get().request(true);
  },

  showDialog(dialog) {
    set({ dialog });
  },

  async openSystemSettings() {
    set({ dialog: 'none' });
    const pkg = Constants.expoConfig?.android?.package;
    try {
      // Straight to this app's notification page, one tap from the switch.
      if (Platform.OS === 'ios') {
        // UIApplication.openNotificationSettingsURLString (iOS 16+).
        await Linking.openURL('app-settings:notifications');
      } else if (pkg) {
        await Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [
          { key: 'android.provider.extra.APP_PACKAGE', value: pkg },
        ]);
      } else {
        throw new Error('no notification page');
      }
    } catch {
      await Linking.openSettings().catch(() => undefined);
    }
  },
}));

// Read at start and whenever the app comes back, e.g. from system settings.
void usePermission.getState().refresh();
AppState.addEventListener('change', (s) => {
  if (s === 'active') void usePermission.getState().refresh();
});
