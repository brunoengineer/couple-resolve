import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Illustration } from '@/components/illustration';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useCoupleHydrated, useCoupleStore } from '@/features/couple/store';
import { scoreboard } from '@/features/couple/types';
import { useTheme } from '@/hooks/use-theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const hydrated = useCoupleHydrated();
  const couple = useCoupleStore((s) => s.couple);
  const history = useCoupleStore((s) => s.history);

  if (!hydrated) return <Screen>{null}</Screen>;
  if (!couple) return <Redirect href="/setup" />;

  const score = scoreboard(history);

  return (
    <Screen
      center
      footer={
        <>
          <Button label={t('home.start')} onPress={() => router.push('/debate/new')} />
          <View style={styles.links}>
            <Button variant="ghost" label={t('home.history')} onPress={() => router.push('/history')} />
            <Button variant="ghost" label={t('home.editNames')} onPress={() => router.push('/setup')} />
          </View>
        </>
      }>
      <View style={styles.hero}>
        <Illustration name="hero" />
        <ThemedText type="subtitle" style={styles.center}>
          {t('appName')}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {t('home.tagline')}
        </ThemedText>
      </View>

      <View style={[styles.board, { backgroundColor: theme.backgroundElement }]} testID="scoreboard">
        <ThemedText type="smallBold" themeColor="textSecondary" style={styles.center}>
          {t('home.scoreboard')}
        </ThemedText>
        <View style={styles.boardRow}>
          <View style={styles.side}>
            <ThemedText style={[styles.name, { color: Brand.partnerA }]}>{couple.nameA}</ThemedText>
            <ThemedText type="small">{t('home.wins', { count: score.winsA })}</ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {t('home.draws', { count: score.draws })}
          </ThemedText>
          <View style={styles.side}>
            <ThemedText style={[styles.name, { color: Brand.partnerB }]}>{couple.nameB}</ThemedText>
            <ThemedText type="small">{t('home.wins', { count: score.winsB })}</ThemedText>
          </View>
        </View>
      </View>

      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {t('home.disclaimer')}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.three },
  center: { textAlign: 'center' },
  board: { borderRadius: 20, padding: Spacing.three, gap: Spacing.two },
  boardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { alignItems: 'center', flex: 1 },
  name: { fontSize: 20, fontWeight: 700 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
});
