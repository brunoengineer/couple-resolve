import { act, fireEvent, screen } from 'expo-router/testing-library';

import { useDebateStore } from '@/features/debate/store';
import { COUPLE, renderApp, resetApp } from '@/test-utils';
import { ExpoSpeechRecognitionModule, speech } from '@/test-utils/speech-mock';

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const field = () => screen.getByLabelText("Ana's argument");

/** New debate → Ana's turn, with the chosen speaking time. */
async function openAnasTurn(timer?: string) {
  await renderApp('/debate/new');
  await fireEvent.changeText(await screen.findByLabelText('What are you disagreeing about?'), 'Pizza or sushi?');
  if (timer) await press(timer);
  await press('Ana');
  expect(await screen.findByText('Ana, defend yourself!')).toBeOnTheScreen();
}

async function tick(seconds: number) {
  for (let i = 0; i < seconds; i++) {
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
  }
}

beforeEach(async () => {
  await resetApp();
  speech.reset();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Speaking an argument', () => {
  it('turns speech into text: live words, then settled words, in the debate language', async () => {
    await openAnasTurn();
    await press('Tap to speak');

    expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith({
      lang: 'en-US',
      interimResults: true,
      continuous: true,
    });
    expect(await screen.findByText('Listening… speak now')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Stop' })).toBeOnTheScreen();

    await speech.hear('pizza is'); // live, not final yet
    expect(field()).toHaveDisplayValue('pizza is');
    await speech.say('Pizza is cheaper'); // final segment replaces the live words
    await speech.hear('and we had');
    expect(field()).toHaveDisplayValue('Pizza is cheaper and we had');
    await speech.say('and we had sushi twice');
    expect(field()).toHaveDisplayValue('Pizza is cheaper and we had sushi twice');

    await press('Stop');
    expect(ExpoSpeechRecognitionModule.stop).toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Tap to speak' })).toBeOnTheScreen();
    expect(screen.queryByText('Listening… speak now')).toBeNull();
  });

  it('adds spoken words after text that was typed first, and the text stays editable', async () => {
    await openAnasTurn();
    await fireEvent.changeText(field(), 'Honestly,');
    await press('Tap to speak');
    await speech.say('pizza wins');
    expect(field()).toHaveDisplayValue('Honestly, pizza wins');
    await press('Stop');
    await fireEvent.changeText(field(), 'Honestly, pizza wins tonight.');
    expect(field()).toHaveDisplayValue('Honestly, pizza wins tonight.');
  });

  it('can submit a spoken argument, stopping the microphone first', async () => {
    await openAnasTurn();
    await press('Tap to speak');
    await speech.say('Pizza is cheaper and faster tonight');
    await press('Submit my argument');
    expect(ExpoSpeechRecognitionModule.stop).toHaveBeenCalled();
    expect(useDebateStore.getState().debate?.arguments.a).toBe('Pizza is cheaper and faster tonight');
    expect(await screen.findByText('Hand the phone to Bia')).toBeOnTheScreen();
  });

  it('listens in Portuguese for a pt-BR couple', async () => {
    await resetApp({ ...COUPLE, language: 'pt-BR' });
    await renderApp('/debate/new');
    await fireEvent.changeText(await screen.findByLabelText('Sobre o que vocês discordam?'), 'Pizza ou sushi?');
    await press('Ana');
    await press('Toque para falar');
    expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'pt-BR' }));
  });

  it('shows the mic as ready again when the recognizer stops by itself', async () => {
    await openAnasTurn();
    await press('Tap to speak');
    await speech.say('first part');
    await speech.end();
    expect(await screen.findByRole('button', { name: 'Tap to speak' })).toBeOnTheScreen();
    // Speaking again continues after what was already said.
    await press('Tap to speak');
    await speech.say('second part');
    expect(field()).toHaveDisplayValue('first part second part');
  });
});

describe('Voice problems', () => {
  it('falls back to typing when the browser has no speech recognition', async () => {
    speech.setAvailable(false);
    await openAnasTurn();
    expect(screen.getByTestId('voice-unsupported')).toHaveTextContent(/isn't available in this browser/);
    expect(screen.queryByTestId('mic-button')).toBeNull();
    await fireEvent.changeText(field(), 'Typing still works fine');
    expect(screen.getByRole('button', { name: 'Submit my argument' })).toBeEnabled();
  });

  it('explains when microphone permission is denied, without starting', async () => {
    speech.denyPermission();
    await openAnasTurn();
    await press('Tap to speak');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Microphone access was denied/);
    expect(ExpoSpeechRecognitionModule.start).not.toHaveBeenCalled();
  });

  it('explains a network error', async () => {
    await openAnasTurn();
    await press('Tap to speak');
    await speech.fail('network');
    expect(await screen.findByRole('alert')).toHaveTextContent(/needs an internet connection/);
    expect(screen.getByRole('button', { name: 'Tap to speak' })).toBeOnTheScreen();
  });

  it('stays quiet when the recognizer just heard nothing', async () => {
    await openAnasTurn();
    await press('Tap to speak');
    await speech.fail('no-speech');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Speaking timer', () => {
  it('waits for the first tap on the microphone before counting (regression)', async () => {
    await openAnasTurn();
    expect(screen.getByTestId('turn-timer')).toHaveTextContent('Speaking time: 2:00 (starts when you tap to speak)');
    await tick(10); // reading the topic, thinking: the clock must not move
    expect(screen.getByTestId('turn-timer')).toHaveTextContent(/^Speaking time: 2:00 /);

    await press('Tap to speak');
    expect(screen.getByTestId('turn-timer')).toHaveTextContent('Time left: 2:00');
    await tick(5);
    expect(screen.getByTestId('turn-timer')).toHaveTextContent('Time left: 1:55');
  });

  it('keeps counting after the microphone is stopped, so pausing gives no extra time', async () => {
    await openAnasTurn();
    await press('Tap to speak');
    await tick(5);
    await press('Stop');
    await tick(5);
    expect(screen.getByTestId('turn-timer')).toHaveTextContent('Time left: 1:50');
  });

  it('does not start the clock when microphone permission is denied', async () => {
    speech.denyPermission();
    await openAnasTurn();
    await press('Tap to speak');
    await tick(5);
    expect(screen.getByTestId('turn-timer')).toHaveTextContent(/^Speaking time: 2:00 /);
  });

  it('does not count while typing only', async () => {
    await openAnasTurn();
    await fireEvent.changeText(field(), 'Typing without the microphone');
    await tick(10);
    expect(screen.getByTestId('turn-timer')).toHaveTextContent(/^Speaking time: 2:00 /);
  });

  it('stops the microphone and disables it when time is up', async () => {
    await openAnasTurn('1 min');
    await press('Tap to speak');
    expect(screen.getByTestId('turn-timer')).toHaveTextContent('Time left: 1:00');
    await speech.say('Pizza is cheaper tonight');
    await tick(60);
    expect(screen.getByRole('alert')).toHaveTextContent("Time's up! Wrap up and submit.");
    expect(ExpoSpeechRecognitionModule.stop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Tap to speak' })).toBeDisabled();
    // What was said is kept and can still be submitted.
    expect(field()).toHaveDisplayValue('Pizza is cheaper tonight');
    expect(screen.getByRole('button', { name: 'Submit my argument' })).toBeEnabled();
  });

  it('shows no timer when "No limit" is chosen', async () => {
    await openAnasTurn('No limit');
    expect(screen.queryByTestId('turn-timer')).toBeNull();
    expect(useDebateStore.getState().debate?.timerSeconds).toBe(0);
  });

  it('gives the second partner a fresh clock that also waits for their first tap', async () => {
    await openAnasTurn('1 min');
    await press('Tap to speak');
    await speech.say('Pizza is cheaper tonight');
    await tick(30);
    await press('Submit my argument');
    await press("I'm Bia, I'm ready");
    expect(await screen.findByText('Bia, defend yourself!')).toBeOnTheScreen();
    expect(screen.getByTestId('turn-timer')).toHaveTextContent(/^Speaking time: 1:00 /);
    await tick(5);
    expect(screen.getByTestId('turn-timer')).toHaveTextContent(/^Speaking time: 1:00 /);
  });
});
