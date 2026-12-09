import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LOCK_TIMEOUT_OPTIONS, type LockTimeout } from '@/features/settings/settingsStore';
import { useSettingsViewModel } from '@/features/settings/useSettingsViewModel';
import { formatTime } from '@/lib/format';
import { AT_RISK_THRESHOLD, HIGH_FAILURE_THRESHOLD } from '@/lib/health';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { colors, radii, spacing, statusColors, touchTarget, typography } from '@/ui/theme';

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
        <Section title="Server">
          <View style={styles.padded}>
            <AppText variant="caption" color={colors.muted} nativeID="url-label">
              Campaign API address
            </AppText>
            <TextInput
              value={vm.urlDraft}
              onChangeText={vm.setUrlDraft}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabelledBy="url-label"
              style={[styles.input, vm.urlError && styles.inputError]}
            />
            {vm.urlError ? (
              <AppText variant="caption" color={statusColors.highFailure.fg}>
                {vm.urlError}
              </AppText>
            ) : null}
            <AppText variant="caption" color={colors.muted} nativeID="key-label">
              API key
            </AppText>
            <TextInput
              value={vm.keyDraft}
              onChangeText={vm.setKeyDraft}
              placeholder={vm.keyHint}
              placeholderTextColor={colors.muted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabelledBy="key-label"
              style={styles.input}
            />
            <TestResult test={vm.test} />
            {vm.saveError ? (
              <AppText variant="caption" color={statusColors.highFailure.fg}>
                {vm.saveError}
              </AppText>
            ) : null}
            <View style={styles.buttons}>
              <Button
                label="Test connection"
                variant="secondary"
                size="small"
                onPress={vm.testConnection}
                busy={vm.test.kind === 'testing'}
              />
              <Button
                label={vm.saved ? 'Saved' : 'Save'}
                size="small"
                onPress={vm.save}
                disabled={!vm.dirty}
              />
            </View>
          </View>
        </Section>

        <Section title="Alerts">
          <SwitchRow
            label="Failure alerts"
            hint={`Once per campaign when failures pass ${HIGH_FAILURE_THRESHOLD * 100}%`}
            value={vm.alertsEnabled}
            onChange={vm.setAlertsEnabled}
          />
          <InfoRow label="At risk from" value={`${AT_RISK_THRESHOLD * 100}%`} />
          <PermissionRow permission={vm.permission} />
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
                  ? `${vm.cache.campaigns.length} campaigns · encrypted · saved ${formatTime(vm.cache.syncedAt)}`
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

        <AppText variant="caption" color={colors.muted} style={styles.footer}>
          Campaign Monitor {Constants.expoConfig?.version ?? ''}
          {__DEV__ ? ' · development build' : ''}
        </AppText>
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

function PermissionRow({
  permission,
}: {
  permission: ReturnType<typeof useSettingsViewModel>['permission'];
}) {
  if (permission.status === 'unknown') return null;
  if (permission.status === 'allowed') {
    return <InfoRow label="Notifications" value="Allowed" />;
  }
  const blocked = permission.status === 'blocked';
  return (
    <View style={[styles.padded, styles.permission]}>
      <View style={styles.permissionTitle}>
        <Icon name="atRisk" size={16} color={statusColors.atRisk.fg} strokeWidth={2.2} />
        <AppText variant="label" color={statusColors.atRisk.fg}>
          {blocked ? 'Notifications are blocked' : 'Notifications are off'}
        </AppText>
      </View>
      <AppText variant="caption" color={colors.muted}>
        {"Android won't show failure alerts until you allow notifications for this app."}
      </AppText>
      <Button
        label={blocked ? 'Allow in Android settings' : 'Allow notifications'}
        variant="secondary"
        size="small"
        onPress={permission.fix}
        busy={permission.requesting}
      />
    </View>
  );
}

function TestResult({ test }: { test: ReturnType<typeof useSettingsViewModel>['test'] }) {
  if (test.kind === 'ok') {
    return (
      <AppText variant="caption" color={statusColors.healthy.fg} accessibilityLiveRegion="polite">
        Connected · {test.latencyMs} ms · key accepted
      </AppText>
    );
  }
  if (test.kind === 'failed') {
    return (
      <AppText
        variant="caption"
        color={statusColors.highFailure.fg}
        accessibilityLiveRegion="polite"
      >
        {test.message}
      </AppText>
    );
  }
  return null;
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
  value: { fontWeight: '500' },
  input: {
    ...typography.body,
    color: colors.ink,
    backgroundColor: colors.surface,
    minHeight: touchTarget,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 10,
  },
  inputError: { borderColor: statusColors.highFailure.solid },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: 4 },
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
  permission: { alignItems: 'flex-start' },
  permissionTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footer: { textAlign: 'center' },
});
