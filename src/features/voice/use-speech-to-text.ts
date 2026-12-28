import type { Language } from '@shared/types.ts';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { appendSegment, speechLocale, type VoiceErrorKind, voiceErrorKind } from './transcript';

function recognitionAvailable(): boolean {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable();
  } catch {
    return false;
  }
}

/**
 * Speech-to-text for one text field. Works on Android (Google recognizer) and on the web
 * (Web Speech API in Chrome/Edge, including Chrome on Android). Spoken words are appended to
 * whatever the field held when listening started; interim words show live and get replaced
 * as the recognizer settles on final ones.
 */
export function useSpeechToText({
  language,
  onTextChange,
  onListeningStart,
}: {
  language: Language;
  onTextChange: (text: string) => void;
  /** Called each time the recognizer has actually started listening (permission granted). */
  onListeningStart?: () => void;
}) {
  const [available] = useState(recognitionAvailable);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<VoiceErrorKind | null>(null);
  /** Text that is settled: what was there before listening + final segments. */
  const committed = useRef('');
  const active = useRef(false);

  useSpeechRecognitionEvent('start', () => {
    if (!active.current) return;
    setListening(true);
    onListeningStart?.();
  });
  useSpeechRecognitionEvent('end', () => {
    active.current = false;
    setListening(false);
  });
  useSpeechRecognitionEvent('result', (event) => {
    if (!active.current) return;
    const transcript = event.results[0]?.transcript ?? '';
    if (event.isFinal) {
      committed.current = appendSegment(committed.current, transcript);
      onTextChange(committed.current);
    } else {
      onTextChange(appendSegment(committed.current, transcript));
    }
  });
  useSpeechRecognitionEvent('error', (event) => {
    const kind = voiceErrorKind(event.error);
    if (kind) setError(kind);
  });

  const start = useCallback(
    async (currentText: string) => {
      if (!available || active.current) return;
      setError(null);
      committed.current = currentText;
      if (Platform.OS !== 'web') {
        // On the web the browser asks for the microphone itself when recognition starts.
        const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        if (!permission.granted) {
          setError('denied');
          return;
        }
      }
      active.current = true;
      ExpoSpeechRecognitionModule.start({
        lang: speechLocale(language),
        interimResults: true,
        continuous: true,
      });
    },
    [available, language],
  );

  const stop = useCallback(() => {
    if (!active.current) return;
    ExpoSpeechRecognitionModule.stop();
  }, []);

  return { available, listening, error, start, stop };
}
