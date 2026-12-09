export type Platform = 'android' | 'ios';
export type DeviceWidth = 'small' | 'phone' | 'tablet';

export const DEVICE_WIDTHS: Record<DeviceWidth, number> = { small: 320, phone: 390, tablet: 768 };
/** Notification cards stop growing on wide screens; they don't stretch across a tablet. */
export const CARD_MAX_WIDTH = 480;
export const TITLE_MAX = 50;
export const BODY_MAX = 240;

export interface PreviewSpec {
  deviceWidth: number;
  cardWidth: number;
  /** Lines shown before text is cut off; null means all of it. */
  titleLines: number | null;
  bodyLines: number | null;
  image: 'none' | 'thumbnail' | 'large';
  hint: string;
}

/**
 * How a system notification lays out for a platform, state and screen width. Collapsed
 * notifications cut text short and show the picture as a thumbnail; expanded ones show it all.
 */
export function describePreview(options: {
  platform: Platform;
  expanded: boolean;
  width: DeviceWidth;
  hasImage: boolean;
}): PreviewSpec {
  const { platform, expanded, width, hasImage } = options;
  const deviceWidth = DEVICE_WIDTHS[width];
  // Both systems inset the card 16 px from each screen edge.
  const cardWidth = Math.min(deviceWidth - 32, CARD_MAX_WIDTH);
  const image = !hasImage ? 'none' : expanded ? 'large' : 'thumbnail';

  if (expanded) {
    return {
      deviceWidth,
      cardWidth,
      titleLines: null,
      bodyLines: null,
      image,
      hint: 'Expanded shows the whole body and the large picture.',
    };
  }
  const bodyLines = platform === 'android' ? 1 : 2;
  const tablet = width === 'tablet' ? ' On a tablet the card stops at 480 px wide.' : '';
  return {
    deviceWidth,
    cardWidth,
    titleLines: 1,
    bodyLines,
    image,
    hint:
      `Collapsed on ${platform === 'android' ? 'Android' : 'iOS'} shows ${bodyLines === 1 ? 'one line' : 'two lines'} of body text.` +
      tablet,
  };
}

/** Roughly how many characters fit on one line of 14 px text in a card this wide. */
export function charsPerLine(cardWidth: number, hasThumbnail: boolean): number {
  const textWidth = cardWidth - 28 - (hasThumbnail ? 56 : 0);
  return Math.floor(textWidth / 7.2);
}
