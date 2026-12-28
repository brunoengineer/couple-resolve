import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Illustration } from '@/components/illustration';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useNames } from '@/features/couple/use-names';

import { type DebateState, other } from '../machine';
import { useDebateStore } from '../store';

/** Between turns ("hand the phone to B, no peeking") and between jury scorings. */
export function HandoffStep({ debate }: { debate: DebateState }) {
  const { t } = useTranslation();
  const names = useNames();
  const proceed = useDebateStore((s) => s.continueAfterHandoff);
  const isJury = debate.phase === 'jury-handoff';
  // Turns: the second speaker takes the phone. Jury: the first speaker scores the second's argument.
  const next = isJury ? debate.order[0] : debate.order[1];
  const name = names.of(next);
  const otherName = names.of(other(next));

  return (
    <Screen
      center
      testID="handoff"
      footer={
        <Button
          label={t('handoff.ready', { name })}
          color={next === 'a' ? Brand.partnerA : Brand.partnerB}
          onPress={proceed}
        />
      }>
      <Illustration name={isJury ? 'jury' : 'handoff'} maxWidth={isJury ? 220 : 320} />
      <ThemedText type="subtitle" style={{ textAlign: 'center' }}>
        {isJury ? t('jury.handoffTitle', { name }) : t('handoff.title', { name })}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {isJury ? t('jury.handoffSubtitle', { name, other: otherName }) : t('handoff.subtitle', { other: otherName })}
      </ThemedText>
    </Screen>
  );
}
