import { CARD_MAX_WIDTH, charsPerLine, describePreview } from '../previewSpec';

describe('describePreview', () => {
  it('collapsed Android shows one body line and a thumbnail', () => {
    const spec = describePreview({
      platform: 'android',
      expanded: false,
      width: 'phone',
      hasImage: true,
    });
    expect(spec).toMatchObject({
      titleLines: 1,
      bodyLines: 1,
      image: 'thumbnail',
      deviceWidth: 390,
    });
  });

  it('collapsed iOS shows two body lines', () => {
    const spec = describePreview({
      platform: 'ios',
      expanded: false,
      width: 'phone',
      hasImage: false,
    });
    expect(spec).toMatchObject({ bodyLines: 2, image: 'none' });
  });

  it('expanded shows everything and the large picture', () => {
    const spec = describePreview({
      platform: 'android',
      expanded: true,
      width: 'small',
      hasImage: true,
    });
    expect(spec).toMatchObject({ titleLines: null, bodyLines: null, image: 'large' });
  });

  it('caps the card on a tablet instead of stretching it', () => {
    const spec = describePreview({
      platform: 'android',
      expanded: false,
      width: 'tablet',
      hasImage: false,
    });
    expect(spec.deviceWidth).toBe(768);
    expect(spec.cardWidth).toBe(CARD_MAX_WIDTH);
    expect(spec.hint).toMatch(/480 px/);
  });

  it('fits fewer characters on a small phone, fewer still beside a thumbnail', () => {
    const small = describePreview({
      platform: 'android',
      expanded: false,
      width: 'small',
      hasImage: false,
    });
    const phone = describePreview({
      platform: 'android',
      expanded: false,
      width: 'phone',
      hasImage: false,
    });
    expect(charsPerLine(small.cardWidth, false)).toBeLessThan(charsPerLine(phone.cardWidth, false));
    expect(charsPerLine(phone.cardWidth, true)).toBeLessThan(charsPerLine(phone.cardWidth, false));
  });
});
