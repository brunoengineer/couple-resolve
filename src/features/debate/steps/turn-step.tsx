import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useNames } from '@/features/couple/use-names';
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
  const partner = currentPartner(debate);
  const name = names.of(partner);
  const ready = text.trim().length >= MIN_ARGUMENT_CHARS;

  return (
    <Screen
      testID={`turn-${partner}`}
      footer={
        <Button
          label={t('turn.submit')}
          color={partner === 'a' ? Brand.partnerA : Brand.partnerB}
          disabled={!ready}
          onPress={() => submit(text)}
        />
      }>
      <ThemedText type="subtitle" style={{ color: partner === 'a' ? Brand.partnerA : Brand.partnerB }}>
        {t('turn.title', { name })}
      </ThemedText>
      <View style={[styles.topic, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('turn.topic')}
        </ThemedText>
        <ThemedText type="smallBold">{debate.topic}</ThemedText>
      </View>
      <TextField
        label={t('turn.label', { name })}
        placeholder={t('turn.placeholder')}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MAX_ARGUMENT_CHARS}
        autoFocus
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t('turn.minChars', { count: MIN_ARGUMENT_CHARS })} ({text.trim().length}/{MAX_ARGUMENT_CHARS})
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topic: { borderRadius: 14, padding: Spacing.three, gap: Spacing.one },
});
