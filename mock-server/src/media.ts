// Rich-media images for push templates, drawn here so the demo needs no outside image host.

const BANNERS: Record<string, { bg: string; fg: string; title: string; subtitle: string }> = {
  'year-end-sale.svg': {
    bg: '#14171C',
    fg: '#FFFFFF',
    title: 'Year-end sale',
    subtitle: 'Up to 60% off · until 31 Dec',
  },
};

/** A 2:1 SVG banner, or null when the file isn't one we serve. */
export function banner(file: string): string | null {
  const b = BANNERS[file];
  if (!b) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
  <rect width="800" height="400" fill="${b.bg}"/>
  <circle cx="660" cy="90" r="150" fill="#E08A00" opacity="0.9"/>
  <text x="56" y="210" font-family="Helvetica, Arial, sans-serif" font-size="64" font-weight="700" fill="${b.fg}">${b.title}</text>
  <text x="56" y="270" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="${b.fg}" opacity="0.8">${b.subtitle}</text>
</svg>`;
}
