import { render, screen } from '@testing-library/react-native';

import { AppText } from '../AppText';
import { colors, typography } from '../theme';

describe('AppText', () => {
  it('applies the variant style and the default ink colour', async () => {
    await render(<AppText variant="title">Campaigns</AppText>);

    expect(screen.getByText('Campaigns')).toHaveStyle({
      fontSize: typography.title.fontSize,
      color: colors.ink,
    });
  });

  it('lets a caller override the colour', async () => {
    await render(<AppText color={colors.muted}>Updated 12:04</AppText>);

    expect(screen.getByText('Updated 12:04')).toHaveStyle({ color: colors.muted });
  });
});
