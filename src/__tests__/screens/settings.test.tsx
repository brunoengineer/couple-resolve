import { fireEvent, screen } from 'expo-router/testing-library';

import { getByokKey, setByokKey } from '@/features/settings/byok-key';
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
    expect(screen.getByText(/Real problems deserve a real conversation/)).toBeOnTheScreen();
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

describe('AI judge settings', () => {
  const realFetch = global.fetch;
  beforeEach(async () => {
    await resetApp();
    useSettingsStore.setState({ panel: false, byokProvider: null });
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('turns panel mode on', async () => {
    await renderApp('/settings');
    const panel = await screen.findByLabelText('Panel mode: ask two AI judges and average their scores');
    await fireEvent(panel, 'valueChange', true);
    expect(useSettingsStore.getState().panel).toBe(true);
  });

  it('saves a working key after testing it with the provider', async () => {
    const fetchMock = jest.fn(async () => Response.json({ data: [] }));
    global.fetch = fetchMock as unknown as typeof fetch;
    await renderApp('/settings');
    await press('Gemini');
    await fireEvent.changeText(await screen.findByLabelText('API key'), '  test-gemini-key  ');
    await press('Save and test');

    expect(await screen.findByTestId('byok-active')).toHaveTextContent('Using your own Gemini key.');
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/models',
    );
    expect(useSettingsStore.getState().byokProvider).toBe('gemini');
    await expect(getByokKey()).resolves.toBe('test-gemini-key');
  });

  it('offers paid OpenAI and Claude keys, clearly labelled, with where to get each key', async () => {
    await renderApp('/settings');
    expect(await screen.findByTestId('byok-where')).toHaveTextContent('Free key: console.groq.com/keys');
    await press('OpenAI (paid)');
    expect(screen.getByTestId('byok-where')).toHaveTextContent(/platform\.openai\.com.*billed by OpenAI/);
    await press('Claude (paid)');
    expect(screen.getByTestId('byok-where')).toHaveTextContent(/console\.anthropic\.com.*billed by Anthropic/);
  });

  it('saves a working Claude key', async () => {
    const fetchMock = jest.fn(async () => Response.json({ data: [] }));
    global.fetch = fetchMock as unknown as typeof fetch;
    await renderApp('/settings');
    await press('Claude (paid)');
    await fireEvent.changeText(await screen.findByLabelText('API key'), 'sk-ant-test');
    await press('Save and test');
    expect(await screen.findByTestId('byok-active')).toHaveTextContent('Using your own Claude key.');
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe('https://api.anthropic.com/v1/models');
    expect(useSettingsStore.getState().byokProvider).toBe('anthropic');
  });

  it('refuses a key that does not work, and saves nothing', async () => {
    global.fetch = jest.fn(async () => new Response('', { status: 401 })) as unknown as typeof fetch;
    await renderApp('/settings');
    await fireEvent.changeText(await screen.findByLabelText('API key'), 'wrong');
    await press('Save and test');
    expect(await screen.findByText("That key didn't work. Check it and try again.")).toBeOnTheScreen();
    expect(useSettingsStore.getState().byokProvider).toBeNull();
    await expect(getByokKey()).resolves.toBeNull();
  });

  it('removes a saved key', async () => {
    await setByokKey('gsk_saved');
    useSettingsStore.setState({ byokProvider: 'groq' });
    await renderApp('/settings');
    expect(await screen.findByTestId('byok-active')).toHaveTextContent('Using your own Groq key.');
    await press('Remove my key');
    expect(await screen.findByLabelText('API key')).toBeOnTheScreen();
    expect(useSettingsStore.getState().byokProvider).toBeNull();
    await expect(getByokKey()).resolves.toBeNull();
  });

  it('keeps "Save and test" disabled until a key is typed', async () => {
    await renderApp('/settings');
    expect(await screen.findByRole('button', { name: 'Save and test' })).toBeDisabled();
  });

  it('mentions own keys in the privacy notice', async () => {
    await renderApp('/settings');
    expect(await screen.findByText(/With your own AI key/)).toBeOnTheScreen();
  });
});

