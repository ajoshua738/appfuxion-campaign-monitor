import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NotificationMock } from '@/features/preview/components/NotificationMock';
import {
  BODY_MAX,
  TITLE_MAX,
  type DeviceWidth,
  type Platform,
} from '@/features/preview/previewSpec';
import { usePreviewViewModel } from '@/features/preview/usePreviewViewModel';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { colors, radii, spacing, statusColors, touchTarget, typography } from '@/ui/theme';

const platforms: { value: Platform; label: string }[] = [
  { value: 'android', label: 'Android' },
  { value: 'ios', label: 'iOS' },
];
const states: { value: 'collapsed' | 'expanded'; label: string }[] = [
  { value: 'collapsed', label: 'Collapsed' },
  { value: 'expanded', label: 'Expanded' },
];
const widths: { value: DeviceWidth; label: string }[] = [
  { value: 'small', label: 'Small 320' },
  { value: 'phone', label: 'Phone 390' },
  { value: 'tablet', label: 'Tablet 768' },
];

export default function NotificationPreviewScreen() {
  const { campaignId } = useLocalSearchParams<{ campaignId?: string }>();
  const vm = usePreviewViewModel(campaignId);
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();

  return (
    <Screen>
      <View style={styles.nav}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.back}
        >
          <Icon name="chevronLeft" size={22} color={colors.ink} />
        </Pressable>
        <View style={styles.navText}>
          <AppText variant="heading" accessibilityRole="header">
            Notification preview
          </AppText>
          <AppText variant="caption" color={colors.muted} numberOfLines={1}>
            {vm.campaign
              ? `${vm.campaign.name} · ${vm.campaign.tenantName}`
              : 'Type a message to try it'}
          </AppText>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: spacing.xxl + bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          accessible
          accessibilityLabel={`Preview on ${vm.platform === 'android' ? 'Android' : 'iOS'}, ${vm.expanded ? 'expanded' : 'collapsed'}, ${vm.spec.deviceWidth} wide. ${vm.title}. ${vm.body}`}
        >
          <Stage deviceWidth={vm.spec.deviceWidth} ios={vm.platform === 'ios'}>
            <NotificationMock
              platform={vm.platform}
              spec={vm.spec}
              appName={vm.appName}
              title={vm.title}
              body={vm.body}
              imageUrl={vm.image}
            />
          </Stage>
        </View>
        <AppText variant="caption" color={colors.muted} style={styles.hint}>
          {vm.spec.hint}
        </AppText>

        <SegmentedControl
          label="Platform"
          options={platforms}
          value={vm.platform}
          onChange={vm.setPlatform}
        />
        <SegmentedControl
          label="Notification state"
          options={states}
          value={vm.expanded ? 'expanded' : 'collapsed'}
          onChange={(v) => vm.setExpanded(v === 'expanded')}
        />
        <SegmentedControl
          label="Screen width"
          options={widths}
          value={vm.width}
          onChange={vm.setWidth}
        />

        <View style={styles.card}>
          <Field
            label="Title"
            count={`${vm.title.length}/${TITLE_MAX}`}
            value={vm.title}
            onChangeText={vm.setTitle}
          />
          <Field
            label="Body"
            count={`${vm.body.length}/${BODY_MAX}`}
            value={vm.body}
            onChangeText={vm.setBody}
            multiline
          />
          <Field
            label="Image URL (optional)"
            value={vm.imageUrl}
            onChangeText={vm.setImageUrl}
            error={vm.imageError}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          {vm.campaign ? (
            <Pressable onPress={vm.reset} accessibilityRole="button" style={styles.reset}>
              <AppText variant="label" color={colors.accent}>
                Reset to the campaign&apos;s message
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

/**
 * A wallpaper the width of the chosen device. When that is wider than this phone (a 768 tablet),
 * it is scaled down to fit, so the proportions stay true instead of the card reflowing.
 */
function Stage({
  deviceWidth,
  ios,
  children,
}: {
  deviceWidth: number;
  ios: boolean;
  children: ReactNode;
}) {
  const [available, setAvailable] = useState(0);
  const [height, setHeight] = useState(0);
  const scale = available > 0 ? Math.min(1, available / deviceWidth) : 1;
  return (
    <View onLayout={(e) => setAvailable(e.nativeEvent.layout.width)}>
      <View style={[styles.stageFrame, { height: height ? height * scale : undefined }]}>
        <View
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={[
            styles.stage,
            ios && styles.stageIos,
            {
              width: deviceWidth,
              transform: [{ scale }],
              transformOrigin: 'top left',
              // Narrow devices sit centred on the wallpaper strip.
              marginLeft: scale === 1 && available > 0 ? (available - deviceWidth) / 2 : 0,
            },
          ]}
        >
          {children}
        </View>
      </View>
      {scale < 1 ? (
        <AppText variant="caption" color={colors.muted} style={styles.scaleNote}>
          {deviceWidth} px screen shown at {Math.round(scale * 100)}%
        </AppText>
      ) : null}
    </View>
  );
}

function Field({
  label,
  count,
  error,
  multiline,
  ...input
}: TextInputProps & { label: string; count?: string; error?: string | null }) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldHead}>
        <AppText variant="caption" color={colors.muted}>
          {label}
        </AppText>
        {count ? (
          <AppText variant="caption" color={colors.muted}>
            {count}
          </AppText>
        ) : null}
      </View>
      <TextInput
        {...input}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[styles.input, multiline && styles.multiline, error ? styles.inputError : null]}
      />
      {error ? (
        <AppText variant="caption" color={statusColors.highFailure.fg}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    minHeight: 56,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  navText: { flex: 1, paddingRight: spacing.md },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.md },
  stageFrame: { overflow: 'hidden', borderRadius: radii.lg },
  stage: {
    minHeight: 180,
    borderRadius: radii.lg,
    backgroundColor: '#C9D3E0',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  stageIos: { backgroundColor: '#8FA3BF' },
  scaleNote: { textAlign: 'right', marginTop: 4 },
  hint: { textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: spacing.md,
  },
  field: { gap: 6 },
  fieldHead: { flexDirection: 'row', justifyContent: 'space-between' },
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
  multiline: { minHeight: 88, paddingTop: 10, paddingBottom: 10, textAlignVertical: 'top' },
  inputError: { borderColor: statusColors.highFailure.solid },
  reset: { minHeight: touchTarget, justifyContent: 'center' },
});
