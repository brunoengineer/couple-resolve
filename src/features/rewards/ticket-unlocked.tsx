import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Confetti } from '@/components/confetti';
import { Illustration } from '@/components/illustration';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useCoupleStore } from '@/features/couple/store';
import { useNames } from '@/features/couple/use-names';
import { buzz, playSound } from '@/features/fx';

/** Reveal step after the winner: celebrates the new ticket and lets the winner pick a reward. */
export function TicketUnlocked({ ticketId, onDone }: { ticketId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const names = useNames();
  const ticket = useCoupleStore((s) => s.tickets.find((x) => x.id === ticketId));
  const rewards = useCoupleStore((s) => s.rewards);
  const pickReward = useCoupleStore((s) => s.pickReward);
  useEffect(() => {
    playSound('ticket');
    buzz('success');
  }, []);

  if (!ticket) return null;
  const name = names.of(ticket.owner);
  const color = ticket.owner === 'a' ? Brand.partnerA : Brand.partnerB;

  return (
    <Screen
      testID="ticket-unlocked"
      overlay={<Confetti colors={[color, Brand.primary, Brand.draw]} />}
      footer={
        <Button
          variant={ticket.rewardId ? 'primary' : 'ghost'}
          label={ticket.rewardId ? t('reveal.next') : t('ticket.later')}
          onPress={onDone}
        />
      }>
      <Illustration name={ticket.owner === 'a' ? 'ticket-a' : 'ticket-b'} maxWidth={240} />
      <Animated.View entering={ZoomIn.springify().damping(10)} style={[styles.ticket, { borderColor: color }]}>
        <ThemedText type="subtitle" style={[styles.center, { color }]}>
          {t('ticket.unlocked')}
        </ThemedText>
        {ticket.rewardTitle ? (
          <ThemedText style={styles.center}>{t('ticket.picked', { name, reward: ticket.rewardTitle })}</ThemedText>
        ) : (
          <ThemedText style={styles.center}>{t('ticket.earnedBy', { name })}</ThemedText>
        )}
      </Animated.View>
      {ticket.rewardId ? null : rewards.length === 0 ? (
        <ThemedText themeColor="textSecondary">{t('ticket.noRewards')}</ThemedText>
      ) : (
        rewards.map((r) => (
          <Button key={r.id} variant="secondary" label={r.title} onPress={() => pickReward(ticket.id, r.id)} />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  ticket: {
    borderWidth: 3,
    borderStyle: 'dashed',
    borderRadius: 20,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  center: { textAlign: 'center' },
});
