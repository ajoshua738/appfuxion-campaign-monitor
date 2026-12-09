import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Stroke icons drawn on a 24×24 grid, the same shapes as the mockups.
const shapes = {
  settings: (
    <>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  healthy: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M8 12.5l2.5 2.5L16 9.5" />
    </>
  ),
  atRisk: (
    <>
      <Path d="M12 3.5L2.5 20h19z" />
      <Path d="M12 10v4M12 17v.01" />
    </>
  ),
  highFailure: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7.5v5.5M12 16.5v.01" />
    </>
  ),
  clock: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  wifiOff: (
    <Path d="M2 8.8a16 16 0 0 1 5-3M10.7 5.1A16 16 0 0 1 22 8.8M5 12.6a11 11 0 0 1 4.3-2.4M15.3 10.6A11 11 0 0 1 19 12.6M8.5 16.4a6 6 0 0 1 7 0M12 20h.01M3 3l18 18" />
  ),
  refresh: (
    <>
      <Path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <Path d="M21 3v5h-5" />
    </>
  ),
  chevronLeft: <Path d="M15 18l-6-6 6-6" />,
  chevronDown: <Path d="M6 9l6 6 6-6" />,
  bell: (
    <>
      <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <Path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  bellOff: (
    <>
      <Path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
      <Path d="M17 17H3s3-2 3-9a4.7 4.7 0 0 1 .3-1.7" />
      <Path d="M13.7 21a2 2 0 0 1-3.4 0" />
      <Path d="M2 2l20 20" />
    </>
  ),
  fingerprint: (
    <Path d="M12 11v3.5a6.5 6.5 0 0 1-1.6 4.3M8.6 9.4A3.5 3.5 0 0 1 15.5 11v2.5M15.5 16.5a11 11 0 0 1-.9 3.2M5.3 8.5a7.5 7.5 0 0 1 14.2 2.5v1.5M4.5 13.5a10.3 10.3 0 0 0 .5-3M7.8 20a11 11 0 0 0 1.2-5.5v-3" />
  ),
  pulse: <Path d="M3 12h4l2.5-6 5 12 2.5-6h4" />,
  send: <Path d="M3 11l18-7-7 18-2-8z" />,
  lock: (
    <>
      <Rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <Path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
    </>
  ),
  serverOff: (
    <>
      <Rect x="3" y="4" width="18" height="7" rx="2" />
      <Rect x="3" y="13" width="18" height="7" rx="2" />
      <Path d="M7 7.5h.01M7 16.5h.01" />
    </>
  ),
} as const;

export type IconName = keyof typeof shapes;

export function Icon({
  name,
  size = 20,
  color,
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shapes[name]}
    </Svg>
  );
}
