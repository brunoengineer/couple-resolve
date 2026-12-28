// Fake expo-speech-recognition for Jest (the real one needs native code or a browser).
// Tests drive it with the `speech` controller: speech.say('hello'), speech.fail('network'), ...
import { act } from '@testing-library/react-native';
import { useEffect, useRef } from 'react';

type Listener = (event: any) => void;
const listeners = new Map<string, Set<Listener>>();

function emit(name: string, event: any = {}) {
  listeners.get(name)?.forEach((l) => l(event));
}

let available = true;
let permissionGranted = true;

export const ExpoSpeechRecognitionModule = {
  isRecognitionAvailable: jest.fn(() => available),
  requestPermissionsAsync: jest.fn(async () => ({ granted: permissionGranted, canAskAgain: true, expires: 'never' })),
  start: jest.fn(() => emit('start')),
  stop: jest.fn(() => emit('end')),
  abort: jest.fn(() => emit('end')),
};

export function useSpeechRecognitionEvent(name: string, callback: Listener) {
  const ref = useRef(callback);
  useEffect(() => {
    ref.current = callback;
  });
  useEffect(() => {
    const l: Listener = (e) => ref.current(e);
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name)!.add(l);
    return () => {
      listeners.get(name)?.delete(l);
    };
  }, [name]);
}

/** Test controller. */
export const speech = {
  reset() {
    available = true;
    permissionGranted = true;
    Object.values(ExpoSpeechRecognitionModule).forEach((fn) => fn.mockClear());
  },
  setAvailable(value: boolean) {
    available = value;
  },
  denyPermission() {
    permissionGranted = false;
  },
  /** Interim (not yet final) words. */
  async hear(transcript: string) {
    await act(async () => emit('result', { isFinal: false, results: [{ transcript, confidence: 0.5 }] }));
  },
  /** A final, settled segment. */
  async say(transcript: string) {
    await act(async () => emit('result', { isFinal: true, results: [{ transcript, confidence: 0.9 }] }));
  },
  async fail(error: string) {
    await act(async () => {
      emit('error', { error, message: error });
      emit('end');
    });
  },
  /** The recognizer stopped by itself (e.g. silence). */
  async end() {
    await act(async () => emit('end'));
  },
};
