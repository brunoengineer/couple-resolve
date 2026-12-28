import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { useCoupleStore } from '@/features/couple/store';
// Importing i18n also initializes translations before the first screen renders.
import i18n from '@/i18n';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const language = useCoupleStore((s) => s.couple?.language);

  // The couple's chosen language wins over the device language.
  useEffect(() => {
    if (language && i18n.language !== language) i18n.changeLanguage(language);
  }, [language]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
