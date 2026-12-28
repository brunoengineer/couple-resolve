import { type ByokProviderId, PAID_PROVIDERS, validateKey } from '@shared/providers.ts';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { clearByokKey, getByokKey, setByokKey } from './byok-key';
import { useSettingsStore } from './store';

const PROVIDERS: { id: ByokProviderId; label: string }[] = [
  { id: 'groq', label: 'Groq' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Claude' },
];
const label = (id: ByokProviderId) => PROVIDERS.find((p) => p.id === id)!.label;
const isPaid = (id: ByokProviderId) => PAID_PROVIDERS.includes(id);

/** Settings → AI judge: panel mode and "bring your own key". */
export function JudgeSettings() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { panel, setPanel, byokProvider, setByokProvider } = useSettingsStore();
  const [choice, setChoice] = useState<ByokProviderId>(byokProvider ?? 'groq');
  const [key, setKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [status, setStatus] = useState<'idle' | 'testing' | 'invalid'>('idle');

  useEffect(() => {
    let alive = true;
    getByokKey().then((k) => alive && setHasKey(!!k));
    return () => {
      alive = false;
    };
  }, []);

  const save = async () => {
    const trimmed = key.trim();
    if (!trimmed) return;
    setStatus('testing');
    if (!(await validateKey(choice, trimmed))) {
      setStatus('invalid');
      return;
    }
    await setByokKey(trimmed);
    setByokProvider(choice);
    setHasKey(true);
    setKey('');
    setStatus('idle');
  };

  const remove = async () => {
    await clearByokKey();
    setByokProvider(null);
    setHasKey(false);
  };

  const active = hasKey && byokProvider;

  return (
    <View style={styles.wrap}>
      <ThemedText type="smallBold">{t('settings.judgeTitle')}</ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <View style={styles.row}>
          <ThemedText style={styles.flex}>{t('settings.panel')}</ThemedText>
          <Switch
            accessibilityLabel={t('settings.panel')}
            value={panel}
            onValueChange={setPanel}
            trackColor={{ true: Brand.primary }}
            thumbColor="#FFFFFF"
            {...({ activeThumbColor: '#FFFFFF' } as object)}
          />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('settings.panelNote')}
        </ThemedText>
      </View>

      <ThemedText type="smallBold">{t('settings.byokTitle')}</ThemedText>
      {/* Plain background with a border: grey buttons and the key field stay visible inside it. */}
      <View
        style={[styles.card, styles.outlined, { backgroundColor: theme.background, borderColor: theme.backgroundSelected }]}
        testID="byok">
        {active ? (
          <>
            <ThemedText style={{ color: Brand.primary }} testID="byok-active">
              {t('settings.byokActive', { provider: label(byokProvider) })}
            </ThemedText>
            <Button variant="secondary" label={t('settings.byokRemove')} onPress={remove} />
          </>
        ) : (
          <>
            <ThemedText type="small">{t('settings.byokIntro')}</ThemedText>
            <View style={styles.grid}>
              {PROVIDERS.map((p) => (
                <View key={p.id} style={styles.cell}>
                  <Button
                    label={isPaid(p.id) ? t('settings.byokPaidLabel', { provider: p.label }) : p.label}
                    variant={choice === p.id ? 'primary' : 'secondary'}
                    onPress={() => setChoice(p.id)}
                  />
                </View>
              ))}
            </View>
            <ThemedText type="small" themeColor="textSecondary" testID="byok-where">
              {t(`settings.byokWhere.${choice}`)}
            </ThemedText>
            <TextField
              label={t('settings.byokKey')}
              value={key}
              onChangeText={(v) => {
                setKey(v);
                setStatus('idle');
              }}
              secure
              error={status === 'invalid' ? t('settings.byokInvalid') : undefined}
            />
            <Button
              label={status === 'testing' ? t('settings.byokTesting') : t('settings.byokSave')}
              disabled={!key.trim() || status === 'testing'}
              onPress={save}
            />
            {Platform.OS === 'web' ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t('settings.byokWeb')}
              </ThemedText>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.three },
  outlined: { borderWidth: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  cell: { flexBasis: '47%', flexGrow: 1 },
  flex: { flex: 1 },
});
