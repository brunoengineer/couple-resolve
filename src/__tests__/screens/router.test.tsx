import { renderRouter, screen } from 'expo-router/testing-library';

import RootLayout from '@/app/_layout';
import HomeScreen from '@/app/index';
import i18n from '@/i18n';

/** Renders the real layout and routes, so navigation regressions show up here. */
describe('App routing', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('opens on the Home screen at "/"', async () => {
    await renderRouter({ _layout: RootLayout, index: HomeScreen }, { initialUrl: '/' });
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Couple Resolve')).toBeOnTheScreen();
  });
});
