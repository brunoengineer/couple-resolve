import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.hero}>
          <ThemedText style={styles.emoji}>⚖️💞</ThemedText>
          <ThemedText type="subtitle" style={styles.center}>
            {t('appName')}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {t('home.tagline')}
          </ThemedText>
        </View>

        {/* Phase 2 wires this to the new-debate screen. */}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          disabled
          style={[styles.button, styles.buttonDisabled]}>
          <ThemedText style={styles.buttonText}>{t('home.start')}</ThemedText>
        </Pressable>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t('home.comingSoon')}
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary" style={[styles.center, styles.disclaimer]}>
          {t('home.disclaimer')}
        </ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    padding: Spacing.four,
    gap: Spacing.three,
    justifyContent: 'center',
  },
  hero: { alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.four },
  emoji: { fontSize: 56, lineHeight: 72 },
  center: { textAlign: 'center' },
  button: {
    backgroundColor: Brand.primary,
    borderRadius: 999,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontWeight: 700, fontSize: 18 },
  disclaimer: { marginTop: Spacing.five },
});
