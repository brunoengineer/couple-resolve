import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Illustration } from '@/components/illustration';
import { ResultBar } from '@/components/result-bar';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCoupleStore } from '@/features/couple/store';
import type { DebateRecord } from '@/features/couple/types';
import { useTheme } from '@/hooks/use-theme';

export default function HistoryScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const history = useCoupleStore((s) => s.history);

  const outcome = (d: DebateRecord) =>
    d.verdict.winner === 'draw'
      ? t('history.draw')
      : t('history.winner', { name: d.verdict.winner === 'a' ? d.nameA : d.nameB });

  return (
    <Screen
      footer={
        <Button variant="ghost" label={t('common.back')} onPress={() => router.dismissTo('/')} />
      }>
      <ThemedText type="subtitle">{t('history.title')}</ThemedText>
      {history.length === 0 ? (
        <>
          <Illustration name="empty-history" maxWidth={240} />
          <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
            {t('history.empty')}
          </ThemedText>
        </>
      ) : (
        history.map((d) => (
          <View
            key={d.id}
            style={[styles.card, { backgroundColor: theme.backgroundElement }]}
            testID={`history-${d.id}`}>
            <ThemedText type="smallBold">{d.topic}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {`${new Date(d.createdAt).toLocaleDateString(i18n.language)} · ${outcome(d)}`}
            </ThemedText>
            <ResultBar percentA={d.verdict.percentA} percentB={d.verdict.percentB} nameA={d.nameA} nameB={d.nameB} />
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
});
