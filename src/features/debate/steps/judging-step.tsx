import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Illustration } from '@/components/illustration';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { judgeDebate, JudgeLimitError } from '@/services/judge';

import type { DebateState } from '../machine';
import { useDebateStore } from '../store';

/** Asks the AI judge once. On any failure the debate moves to Couple Jury mode. */
export function JudgingStep({ debate }: { debate: DebateState }) {
  const { t } = useTranslation();
  const succeeded = useDebateStore((s) => s.judgeSucceeded);
  const failed = useDebateStore((s) => s.judgeFailed);
  const requested = useRef<string | null>(null);

  useEffect(() => {
    if (requested.current === debate.id) return; // run once per debate (also under StrictMode)
    requested.current = debate.id;
    judgeDebate({
      topic: debate.topic,
      language: debate.language,
      argumentA: debate.arguments.a ?? '',
      argumentB: debate.arguments.b ?? '',
    })
      .then((verdict) => succeeded(verdict))
      .catch((err) => failed(err instanceof JudgeLimitError ? 'limit' : 'unavailable'));
  }, [debate, succeeded, failed]);

  return (
    <Screen center testID="judging">
      <Illustration name="judging" />
      <ActivityIndicator size="large" color={Brand.primary} />
      <ThemedText type="subtitle" style={{ textAlign: 'center' }}>
        {t('judging.title')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {t('judging.subtitle')}
      </ThemedText>
    </Screen>
  );
}
