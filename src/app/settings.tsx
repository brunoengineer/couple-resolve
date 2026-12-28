import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { JudgeSettings } from '@/features/settings/judge-settings';
import { useSettingsStore } from '@/features/settings/store';
import { useTheme } from '@/hooks/use-theme';

function SettingRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <ThemedText style={styles.flex}>{label}</ThemedText>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: Brand.primary }}
        thumbColor="#FFFFFF"
        // Web-only prop (react-native-web); its default "on" knob color is teal.
        {...({ activeThumbColor: '#FFFFFF' } as object)}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { soundOn, hapticsOn, setSoundOn, setHapticsOn } = useSettingsStore();
  const privacy = t('settings.privacy', { returnObjects: true }) as string[];

  return (
    <Screen footer={<Button variant="ghost" label={t('common.back')} onPress={() => router.dismissTo('/')} />}>
      <ThemedText type="subtitle">{t('settings.title')}</ThemedText>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <SettingRow label={t('settings.sound')} value={soundOn} onChange={setSoundOn} />
        <SettingRow label={t('settings.haptics')} value={hapticsOn} onChange={setHapticsOn} />
      </View>

      <Button variant="secondary" label={t('settings.editNames')} onPress={() => router.push('/setup')} />

      <JudgeSettings />

      <ThemedText type="smallBold">{t('settings.privacyTitle')}</ThemedText>
      <View style={styles.list} testID="privacy">
        {privacy.map((line, i) => (
          <ThemedText key={i} type="small">
            {line}
          </ThemedText>
        ))}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {t('settings.disclaimer')}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center' },
  list: { gap: Spacing.two },
});
