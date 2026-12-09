import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePermission } from '@/features/permission/permissionStore';
import { LOCK_TIMEOUT_OPTIONS, type LockTimeout } from '@/features/settings/settingsStore';
import { useSettingsViewModel } from '@/features/settings/useSettingsViewModel';
import { formatTime } from '@/lib/format';
import { HIGH_FAILURE_THRESHOLD } from '@/lib/health';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { colors, radii, spacing, statusColors, touchTarget } from '@/ui/theme';

const timeoutLabels: Record<LockTimeout, string> = {
  0: 'Immediately',
  30: '30 s',
  60: '1 min',
  300: '5 min',
};

export default function SettingsScreen() {
  const vm = useSettingsViewModel();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();

  return (
    <Screen>
      <View style={styles.nav}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Back to campaigns"
          style={styles.back}
        >
          <Icon name="chevronLeft" size={22} color={colors.ink} />
        </Pressable>
        <AppText variant="heading" accessibilityRole="header">
          Settings
        </AppText>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: spacing.xxl + bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <Section title="Notifications">
          <NotificationsCard />
        </Section>

        <Section title="Security & data">
          <View style={[styles.padded, styles.divider]}>
            <AppText color={colors.muted}>Lock after leaving the app</AppText>
            <View style={styles.choices} accessibilityRole="radiogroup">
              {LOCK_TIMEOUT_OPTIONS.map((seconds) => {
                const on = seconds === vm.lockTimeoutSec;
                return (
                  <Pressable
                    key={seconds}
                    onPress={() => vm.setLockTimeout(seconds)}
                    hitSlop={{ top: 4, bottom: 4 }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.choice, on && styles.choiceOn]}
                  >
                    <AppText variant="label" color={on ? colors.onInk : colors.ink}>
                      {timeoutLabels[seconds]}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <SwitchRow
            label="Hide screen in recent apps"
            hint="Also blocks screenshots of tenant data"
            value={vm.hideInRecents}
            onChange={vm.setHideInRecents}
          />
          <View style={[styles.row, styles.padded]}>
            <View style={styles.rowText}>
              <AppText>Offline copy</AppText>
              <AppText variant="caption" color={colors.muted}>
                {vm.cache?.syncedAt
                  ? `${vm.cache.campaigns.length} ${vm.cache.campaigns.length === 1 ? 'campaign' : 'campaigns'} · encrypted · saved ${formatTime(vm.cache.syncedAt)}`
                  : 'Nothing saved yet'}
              </AppText>
            </View>
            <Button
              label="Clear"
              variant="secondary"
              size="small"
              onPress={vm.clearOfflineCopy}
              busy={vm.clearing}
              disabled={!vm.cache?.syncedAt}
            />
          </View>
        </Section>

        <Section title="About">
          <InfoRow label="Server" value={vm.serverUrl} />
          <View style={[styles.row, styles.padded]}>
            <AppText color={colors.muted}>Version</AppText>
            <AppText style={styles.value}>
              {Constants.expoConfig?.version ?? ''}
              {__DEV__ ? ' · development build' : ''}
            </AppText>
          </View>
        </Section>
      </ScrollView>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText
        variant="label"
        color={colors.muted}
        accessibilityRole="header"
        style={styles.sectionTitle}
      >
        {title}
      </AppText>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function SwitchRow(props: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={[styles.row, styles.padded, styles.divider]}>
      <View style={styles.rowText}>
        <AppText>{props.label}</AppText>
        {props.hint ? (
          <AppText variant="caption" color={colors.muted}>
            {props.hint}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={props.value}
        onValueChange={props.onChange}
        accessibilityLabel={props.label}
        trackColor={{ true: colors.ink, false: '#C3C9D1' }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.row, styles.padded, styles.divider]}>
      <AppText color={colors.muted}>{label}</AppText>
      <AppText style={styles.value}>{value}</AppText>
    </View>
  );
}

/** Alerts are always on; this shows whether the phone lets them through, and fixes it if not. */
function NotificationsCard() {
  const status = usePermission((s) => s.status);
  const requesting = usePermission((s) => s.requesting);
  if (status === 'unknown') return null;
  const on = status === 'allowed';
  const tone = on ? statusColors.healthy : statusColors.highFailure;
  return (
    <View style={[styles.row, styles.padded]}>
      <View style={[styles.notifBadge, { backgroundColor: tone.bg }]}>
        <Icon name={on ? 'bell' : 'bellOff'} size={20} color={tone.fg} />
      </View>
      <View style={styles.rowText}>
        <AppText>{on ? 'Failure alerts are on' : 'Failure alerts are off'}</AppText>
        <AppText variant="caption" color={colors.muted}>
          {`Sent once per campaign when failures pass ${HIGH_FAILURE_THRESHOLD * 100}%`}
        </AppText>
      </View>
      {on ? null : (
        <Button
          label="Turn on"
          size="small"
          onPress={usePermission.getState().turnOn}
          busy={requesting}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    height: 56,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.lg },
  section: { gap: spacing.sm },
  sectionTitle: { marginHorizontal: 4, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  padded: { paddingHorizontal: 14, paddingVertical: 12, gap: spacing.sm },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  value: { fontWeight: '500', flexShrink: 1, textAlign: 'right' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choice: {
    minHeight: 36,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  choiceOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  notifBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
