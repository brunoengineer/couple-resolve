import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

import { useDebateStore } from '../store';

/** Shown instead of a winner when the judge flags a real conflict. No score is recorded. */
export function SafetyStep() {
  const { t } = useTranslation();
  const clear = useDebateStore((s) => s.clear);
  return (
    <Screen
      center
      testID="safety"
      footer={
        <Button
          label={t('safety.home')}
          onPress={() => {
            clear();
            router.dismissTo('/');
          }}
        />
      }>
      <ThemedText type="subtitle" style={{ textAlign: 'center' }}>
        {t('safety.title')}
      </ThemedText>
      <ThemedText style={{ textAlign: 'center' }}>{t('safety.body')}</ThemedText>
    </Screen>
  );
}
