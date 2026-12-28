import { CRITERIA, type Criterion, type Rubric } from '@shared/types.ts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ScorePicker } from '@/components/score-picker';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useNames } from '@/features/couple/use-names';
import { useTheme } from '@/hooks/use-theme';

import { emptyRubric, parseGoodPoints } from '../jury';
import { currentJuror, currentPartner, type DebateState } from '../machine';
import { useDebateStore } from '../store';

/** Couple Jury: the partner holding the phone scores the other partner's argument. */
export function JuryStep({ debate }: { debate: DebateState }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const names = useNames();
  const submit = useDebateStore((s) => s.submitJury);
  const partner = currentPartner(debate);
  const name = names.of(partner);
  const juror = names.of(currentJuror(debate));
  const [rubric, setRubric] = useState<Rubric>(emptyRubric());
  const [goodPoints, setGoodPoints] = useState('');

  const setScore = (c: Criterion, v: number) => setRubric((r) => ({ ...r, [c]: v }));

  return (
    <Screen
      testID={`jury-${partner}`}
      footer={
        <Button
          label={t('jury.submit')}
          color={currentJuror(debate) === 'a' ? Brand.partnerA : Brand.partnerB}
          onPress={() => submit({ rubric, goodPoints: parseGoodPoints(goodPoints) })}
        />
      }>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {t('jury.unavailable')}
      </ThemedText>
      <ThemedText type="subtitle">{t('jury.title', { juror, name })}</ThemedText>
      {debate.index === 0 ? (
        <ThemedText themeColor="textSecondary" testID="jury-intro">
          {debate.judgeError === 'limit' ? t('jury.introLimit') : t('jury.intro')}
        </ThemedText>
      ) : null}
      <View style={[styles.argument, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          {debate.topic}
        </ThemedText>
        <ThemedText>{debate.arguments[partner]}</ThemedText>
      </View>
      {CRITERIA.map((c) => (
        <ScorePicker key={c} label={t(`jury.criteria.${c}`)} value={rubric[c]} onChange={(v) => setScore(c, v)} />
      ))}
      <TextField label={t('jury.goodPoints', { name })} value={goodPoints} onChangeText={setGoodPoints} multiline />
    </Screen>
  );
}

const styles = StyleSheet.create({
  argument: { borderRadius: 14, padding: Spacing.three, gap: Spacing.one },
});
