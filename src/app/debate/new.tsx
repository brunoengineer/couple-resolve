import type { Partner } from '@shared/types.ts';
import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Illustration } from '@/components/illustration';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useCoupleStore } from '@/features/couple/store';
import { DEFAULT_TIMER_SECONDS, TIMER_OPTIONS } from '@/features/debate/machine';
import { useDebateStore } from '@/features/debate/store';
import { createTopicPicker, TOPICS } from '@/features/debate/topics';
import { MAX_TOPIC_CHARS } from '@shared/schema.ts';

export default function NewDebateScreen() {
  const { t } = useTranslation();
  const couple = useCoupleStore((s) => s.couple);
  const start = useDebateStore((s) => s.start);
  const [topic, setTopic] = useState('');
  const [error, setError] = useState<string>();
  const [timer, setTimer] = useState<number>(DEFAULT_TIMER_SECONDS);
  const language = couple?.language ?? 'en';
  const picker = useMemo(() => createTopicPicker(TOPICS[language]), [language]);

  if (!couple) return <Redirect href="/setup" />;

  const begin = (first: Partner) => {
    if (topic.trim().length < 3) {
      setError(t('newDebate.errorTopic'));
      return;
    }
    start(topic, couple.language, first, timer);
    router.replace('/debate');
  };

  return (
    <Screen>
      <Illustration name="fight" maxWidth={260} />
      <ThemedText type="subtitle">{t('newDebate.title')}</ThemedText>
      <TextField
        label={t('newDebate.topic')}
        placeholder={t('newDebate.topicPlaceholder')}
        value={topic}
        onChangeText={(v) => {
          setTopic(v);
          setError(undefined);
        }}
        maxLength={MAX_TOPIC_CHARS}
        error={error}
        multiline
      />
      <Button
        variant="secondary"
        label={t('newDebate.suggest')}
        onPress={() => {
          setTopic(picker.next());
          setError(undefined);
        }}
      />
      <ThemedText type="smallBold">{t('newDebate.timer')}</ThemedText>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('newDebate.timer')}>
        {TIMER_OPTIONS.map((seconds) => {
          const label = seconds ? t('newDebate.minutes', { count: seconds / 60 }) : t('newDebate.noLimit');
          return (
            <View key={seconds} style={styles.flex}>
              <Button
                label={label}
                variant={timer === seconds ? 'primary' : 'secondary'}
                onPress={() => setTimer(seconds)}
              />
            </View>
          );
        })}
      </View>
      <ThemedText type="smallBold">{t('newDebate.whoFirst')}</ThemedText>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label={couple.nameA} color={Brand.partnerA} onPress={() => begin('a')} />
        </View>
        <View style={styles.flex}>
          <Button label={couple.nameB} color={Brand.partnerB} onPress={() => begin('b')} />
        </View>
      </View>
      <Button variant="secondary" label={t('newDebate.coinFlip')} onPress={() => begin(Math.random() < 0.5 ? 'b' : 'a')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
