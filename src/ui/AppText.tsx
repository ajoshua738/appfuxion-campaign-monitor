import { Text, type TextProps } from 'react-native';

import { colors, typography, type TextVariant } from './theme';

type Props = TextProps & {
  variant?: TextVariant;
  color?: string;
};

/** Text in one of the design system's type styles. */
export function AppText({ variant = 'body', color = colors.ink, style, ...rest }: Props) {
  return <Text {...rest} style={[typography[variant], { color }, style]} />;
}
