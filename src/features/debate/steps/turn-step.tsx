import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Illustration } from '@/components/illustration';
import { MicButton } from '@/components/mic-button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useNames } from '@/features/couple/use-names';
import { formatSeconds, useCountdown } from '@/features/voice/use-countdown';
import { useSpeechToText } from '@/features/voice/use-speech-to-text';
import { useTheme } from '@/hooks/use-theme';
import { MAX_ARGUMENT_CHARS } from '@shared/schema.ts';

import { currentPartner, type DebateState, MIN_ARGUMENT_CHARS } from '../machine';
import { useDebateStore } from '../store';

export function TurnStep({ debate }: { debate: DebateState }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const names = useNames();
  const submit = useDebateStore((s) => s.submitArgument);
  const [text, setText] = useState('');
  /** The speaking clock starts the first time this partner actually starts speaking. */
  const [clockStarted, setClockStarted] = useState(false);
  const partner = currentPartner(debate);
  const name = names.of(partner);
  const color = partner === 'a' ? Brand.partnerA : Brand.partnerB;
  const ready = text.trim().length >= MIN_ARGUMENT_CHARS;

  const voice = useSpeechToText({
    language: debate.language,
    onTextChange: (spoken) => setText(spoken.slice(0, MAX_ARGUMENT_CHARS)),
    onListeningStart: () => setClockStarted(true),
  });
  // Once started, the clock keeps running (stopping the mic doesn't pause it); at 0 the mic stops.
  const { remaining, expired } = useCountdown(debate.timerSeconds, clockStarted);
  const { listening, stop } = voice;

  useEffect(() => {
    if (expired && listening) stop();
  }, [expired, listening, stop]);

  const toggleMic = () => (voice.listening ? voice.stop() : voice.start(text));

  return (
    <Screen
      testID={`turn-${partner}`}
      footer={
        <Button
          label={t('turn.submit')}
          color={color}
          disabled={!ready}
          onPress={() => {
            voice.stop();
            submit(text);
          }}
        />
      }>
      <Illustration name="fight" maxWidth={180} />
      <ThemedText type="subtitle" style={{ color }}>
        {t('turn.title', { name })}
      </ThemedText>
      <View style={[styles.topic, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('turn.topic')}
        </ThemedText>
        <ThemedText type="smallBold">{debate.topic}</ThemedText>
      </View>

      {remaining !== null ? (
        <ThemedText
          type="smallBold"
          accessibilityRole={expired ? 'alert' : undefined}
          style={[styles.timer, expired && { color: Brand.primary }]}
          testID="turn-timer">
          {expired
            ? t('timer.up')
            : clockStarted
              ? t('timer.remaining', { time: formatSeconds(remaining) })
              : t('timer.ready', { time: formatSeconds(remaining) })}
        </ThemedText>
      ) : null}

      {voice.available ? (
        <View style={styles.voice}>
          <MicButton
            listening={voice.listening}
            onPress={toggleMic}
            disabled={expired}
            color={color}
            speakLabel={t('voice.speak')}
            stopLabel={t('voice.stop')}
          />
          {voice.listening ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('voice.listening')}
            </ThemedText>
          ) : null}
          {voice.error ? (
            <ThemedText type="small" accessibilityRole="alert" style={styles.error}>
              {t(`voice.errors.${voice.error}`)}
            </ThemedText>
          ) : null}
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary" testID="voice-unsupported">
          {t('voice.unsupported')}
        </ThemedText>
      )}

      <TextField
        label={t('turn.label', { name })}
        placeholder={t('turn.placeholder')}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MAX_ARGUMENT_CHARS}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t('turn.minChars', { count: MIN_ARGUMENT_CHARS })} ({text.trim().length}/{MAX_ARGUMENT_CHARS})
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topic: { borderRadius: 14, padding: Spacing.three, gap: Spacing.one },
  timer: { textAlign: 'center' },
  voice: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two },
  error: { color: Brand.primary, textAlign: 'center' },
});
