import type { Language } from '@shared/types.ts';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCoupleStore } from '@/features/couple/store';
import i18n, { deviceLanguage } from '@/i18n';

const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'pt-BR', label: 'Português' },
  { code: 'en', label: 'English' },
];

export default function SetupScreen() {
  const { t } = useTranslation();
  const couple = useCoupleStore((s) => s.couple);
  const setCouple = useCoupleStore((s) => s.setCouple);
  const seedRewards = useCoupleStore((s) => s.seedRewards);
  const [nameA, setNameA] = useState(couple?.nameA ?? '');
  const [nameB, setNameB] = useState(couple?.nameB ?? '');
  const [language, setLanguage] = useState<Language>(couple?.language ?? deviceLanguage());
  const [error, setError] = useState<string>();

  const chooseLanguage = (code: Language) => {
    setLanguage(code);
    i18n.changeLanguage(code);
  };

  const save = () => {
    const a = nameA.trim();
    const b = nameB.trim();
    if (!a || !b || a.toLowerCase() === b.toLowerCase()) {
      setError(t('setup.errorNames'));
      return;
    }
    setCouple({ nameA: a, nameB: b, language });
    // First setup only: start with a few suggested rewards in the chosen language.
    seedRewards(i18n.getFixedT(language)('rewards.defaults', { returnObjects: true }) as string[]);
    router.dismissTo('/');
  };

  return (
    <Screen center footer={<Button label={t('setup.save')} onPress={save} />}>
      <ThemedText type="subtitle">{t('setup.title')}</ThemedText>
      <ThemedText themeColor="textSecondary">{t('setup.subtitle')}</ThemedText>
      <TextField label={t('setup.nameA')} value={nameA} onChangeText={setNameA} maxLength={30} />
      <TextField label={t('setup.nameB')} value={nameB} onChangeText={setNameB} maxLength={30} />
      {error ? (
        <ThemedText accessibilityRole="alert" style={styles.error}>
          {error}
        </ThemedText>
      ) : null}
      <ThemedText type="smallBold">{t('setup.language')}</ThemedText>
      <View style={styles.row}>
        {LANGUAGES.map((l) => (
          <View key={l.code} style={styles.flex}>
            <Button
              label={l.label}
              variant={language === l.code ? 'primary' : 'secondary'}
              onPress={() => chooseLanguage(l.code)}
            />
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  error: { color: '#E8466C' },
});
