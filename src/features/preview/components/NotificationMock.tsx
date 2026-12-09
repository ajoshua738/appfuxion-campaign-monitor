import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/ui/Icon';
import { colors, fonts } from '@/ui/theme';

import type { Platform, PreviewSpec } from '../previewSpec';

interface Props {
  platform: Platform;
  spec: PreviewSpec;
  appName: string;
  title: string;
  body: string;
  imageUrl: string | null;
}

/** A system notification as Android or iOS draws it, at the spec's card width. */
export function NotificationMock({ platform, spec, appName, title, body, imageUrl }: Props) {
  const initial = appName.trim().charAt(0).toUpperCase() || '?';
  const showThumb = spec.image === 'thumbnail' && imageUrl;
  const showLarge = spec.image === 'large' && imageUrl;
  const titleText = title || 'Notification title';
  const bodyText = body || 'Notification body';

  if (platform === 'android') {
    return (
      <View style={[styles.android, { width: spec.cardWidth }]}>
        <View style={styles.androidHeader}>
          <View style={styles.androidIcon}>
            <Text style={styles.androidIconText}>{initial}</Text>
          </View>
          <Text style={styles.androidMeta} numberOfLines={1}>
            {appName} · now
          </Text>
          <View
            style={{
              transform: [
                { rotate: spec.image === 'large' || spec.bodyLines === null ? '180deg' : '0deg' },
              ],
            }}
          >
            <Icon name="chevronDown" size={14} color="#4A5260" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.texts}>
            <Text style={styles.title} numberOfLines={spec.titleLines ?? undefined}>
              {titleText}
            </Text>
            <Text style={styles.androidBody} numberOfLines={spec.bodyLines ?? undefined}>
              {bodyText}
            </Text>
          </View>
          {showThumb ? <Picture uri={imageUrl} style={styles.androidThumb} /> : null}
        </View>
        {showLarge ? <Picture uri={imageUrl} style={styles.androidLarge} /> : null}
      </View>
    );
  }

  return (
    <View style={[styles.ios, { width: spec.cardWidth }]}>
      {showLarge ? <Picture uri={imageUrl} style={styles.iosLarge} /> : null}
      <View style={styles.row}>
        <View style={styles.iosIcon}>
          <Text style={styles.iosIconText}>{initial}</Text>
        </View>
        <View style={styles.texts}>
          <View style={styles.iosTitleRow}>
            <Text style={[styles.title, styles.flex]} numberOfLines={spec.titleLines ?? undefined}>
              {titleText}
            </Text>
            <Text style={styles.iosTime}>now</Text>
          </View>
          <Text style={styles.iosBody} numberOfLines={spec.bodyLines ?? undefined}>
            {bodyText}
          </Text>
        </View>
        {showThumb ? <Picture uri={imageUrl} style={styles.iosThumb} /> : null}
      </View>
    </View>
  );
}

/** The rich-media picture, with a grey placeholder while loading and a note if it fails. */
function Picture({ uri, style }: { uri: string; style: object }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === uri) {
    return (
      <View style={[style, styles.pictureFallback]}>
        <Text style={styles.fallbackText}>{"Image couldn't load"}</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[style, styles.picture]}
      contentFit="cover"
      transition={150}
      onError={() => setFailed(uri)}
      accessibilityLabel="Notification image"
    />
  );
}

const text = { fontFamily: fonts.body, color: colors.ink } as const;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...text, fontSize: 14, fontWeight: '600' },
  android: { padding: 14, paddingTop: 12, borderRadius: 18, backgroundColor: '#FFFFFF', gap: 6 },
  androidHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  androidIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  androidIconText: { ...text, color: '#FFFFFF', fontSize: 10, fontWeight: '600' },
  androidMeta: { ...text, fontSize: 12, color: '#4A5260', flex: 1 },
  androidBody: { ...text, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  androidThumb: { width: 44, height: 44, borderRadius: 8 },
  androidLarge: { width: '100%', aspectRatio: 2, borderRadius: 12, marginTop: 4 },
  ios: { padding: 12, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.88)', gap: 10 },
  iosIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosIconText: { ...text, color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  iosTitleRow: { flexDirection: 'row', gap: 8 },
  iosTime: { ...text, fontSize: 12, color: colors.muted },
  iosBody: { ...text, fontSize: 14, lineHeight: 19 },
  iosThumb: { width: 36, height: 36, borderRadius: 6 },
  iosLarge: { width: '100%', aspectRatio: 2, borderRadius: 14 },
  picture: { backgroundColor: '#CDD3DA' },
  pictureFallback: { backgroundColor: '#E9ECF0', alignItems: 'center', justifyContent: 'center' },
  fallbackText: { ...text, fontSize: 11, color: colors.muted, textAlign: 'center' },
});
