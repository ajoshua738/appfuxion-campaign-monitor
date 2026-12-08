import { Platform, type TextStyle } from 'react-native';

// Design tokens from the mockups: https://claude.ai/artifact/Ez7AD9gYEaoF5U1r1B5wsj

export const colors = {
  background: '#F5F6F8',
  surface: '#FFFFFF',
  ink: '#14171C',
  inkSoft: '#3D4652',
  muted: '#5B6470',
  border: '#E3E6EA',
  borderStrong: '#DADEE3',
  divider: '#EEF0F3',
  track: '#E3E6EA',
  accent: '#1F4FD1',
  bannerDark: '#2B313A',
  skeletonBase: '#E4E7EB',
  skeletonHighlight: '#F0F2F4',
  onInk: '#FFFFFF',
} as const;

export type HealthTone = 'healthy' | 'atRisk' | 'highFailure';

/** fg = text and icons, bg = chip fill, solid = bars and dots. */
export const statusColors: Record<HealthTone, { fg: string; bg: string; solid: string }> = {
  healthy: { fg: '#17663F', bg: '#E4F4EB', solid: '#2E9E64' },
  atRisk: { fg: '#8A4B00', bg: '#FFF0D9', solid: '#E08A00' },
  highFailure: { fg: '#A61B12', bg: '#FDE6E3', solid: '#D93025' },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radii = { sm: 8, md: 12, lg: 14, pill: 999 } as const;

/** Minimum touch target, per platform accessibility guidance. */
export const touchTarget = 44;

// Fonts are embedded at build time (expo-font plugin in app.json). Android registers them under
// the family names given there; iOS uses the names inside the font files.
export const fonts = {
  body: 'Inter',
  heading: Platform.select({ ios: 'Space Grotesk', default: 'SpaceGrotesk' }),
} as const;

export const typography = {
  title: { fontFamily: fonts.heading, fontSize: 26, fontWeight: '600', letterSpacing: -0.26 },
  heading: { fontFamily: fonts.heading, fontSize: 20, fontWeight: '600' },
  metric: { fontFamily: fonts.heading, fontSize: 36, fontWeight: '600', lineHeight: 40 },
  body: { fontFamily: fonts.body, fontSize: 15, fontWeight: '400', lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.body, fontSize: 16, fontWeight: '600' },
  label: { fontFamily: fonts.body, fontSize: 13, fontWeight: '500' },
  caption: { fontFamily: fonts.body, fontSize: 12, fontWeight: '400' },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;
