import { fireEvent, screen } from 'expo-router/testing-library';

import { useSettingsStore } from '@/features/settings/store';
import i18n from '@/i18n';
import { COUPLE, renderApp, resetApp } from '@/test-utils';

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));

describe('Settings screen', () => {
  beforeEach(() => resetApp());

  it('opens from Home', async () => {
    await renderApp('/');
    await press('Settings');
    expect(screen).toHavePathname('/settings');
  });

  it('switches sound effects and vibration off and on', async () => {
    await renderApp('/settings');
    const sound = await screen.findByLabelText('Sound effects');
    const vibration = screen.getByLabelText('Vibration');
    expect(sound).toHaveProp('value', true);

    await fireEvent(sound, 'valueChange', false);
    await fireEvent(vibration, 'valueChange', false);
    expect(useSettingsStore.getState()).toMatchObject({ soundOn: false, hapticsOn: false });

    await fireEvent(sound, 'valueChange', true);
    expect(useSettingsStore.getState().soundOn).toBe(true);
  });

  it('explains what stays on the device and what is sent to the AI', async () => {
    await renderApp('/settings');
    expect(await screen.findByText(/saved only on this device/)).toBeOnTheScreen();
    expect(screen.getByText(/never your names/)).toBeOnTheScreen();
    expect(screen.getByText(/Couple Jury mode works without the AI and sends nothing/)).toBeOnTheScreen();
    expect(screen.getByText(/not therapy/)).toBeOnTheScreen();
    expect(screen.getByText(/^Version /)).toBeOnTheScreen();
  });

  it('shows the privacy notice in Portuguese', async () => {
    await resetApp({ ...COUPLE, language: 'pt-BR' });
    await renderApp('/settings');
    expect(await screen.findByText(/ficam salvos só neste aparelho/)).toBeOnTheScreen();
    await i18n.changeLanguage('en');
  });

  it('opens the names editor and goes back home', async () => {
    await renderApp('/settings');
    await press('Edit names and language');
    expect(screen).toHavePathname('/setup');
  });
});
