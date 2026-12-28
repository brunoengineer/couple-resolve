import type { Partner } from '@shared/types.ts';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ProgressDots } from '@/components/progress-dots';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useCoupleStore } from '@/features/couple/store';
import { useNames } from '@/features/couple/use-names';
import { other } from '@/features/debate/machine';
import { MAX_REWARD_TITLE, type Ticket, WINS_PER_TICKET_OPTIONS } from '@/features/rewards/logic';
import { useTheme } from '@/hooks/use-theme';

const partnerColor = (p: Partner) => (p === 'a' ? Brand.partnerA : Brand.partnerB);

export default function RewardsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const names = useNames();
  const { rewards, tickets, progress, winsPerTicket } = useCoupleStore();
  const { addReward, removeReward, pickReward, redeemTicket, setWinsPerTicket } = useCoupleStore();
  const [newReward, setNewReward] = useState('');
  const [addError, setAddError] = useState<string>();
  /** Ticket waiting for the other partner's confirmation. */
  const [confirming, setConfirming] = useState<Ticket | null>(null);
  /** Ticket whose owner is choosing a reward. */
  const [picking, setPicking] = useState<string | null>(null);

  const add = () => {
    if (addReward(newReward)) {
      setNewReward('');
      setAddError(undefined);
    } else {
      setAddError(t('rewards.addError'));
    }
  };

  // Unused tickets first, newest first within each group.
  const sorted = [...tickets].sort((x, y) => Number(!!x.redeemedAt) - Number(!!y.redeemedAt));

  return (
    <Screen footer={<Button variant="ghost" label={t('common.back')} onPress={() => router.dismissTo('/')} />}>
      <ThemedText type="subtitle">{t('rewards.title')}</ThemedText>

      <View style={styles.progressRow}>
        {(['a', 'b'] as const).map((p) => (
          <View key={p} style={[styles.card, styles.flex, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold" style={[styles.center, { color: partnerColor(p) }]}>
              {names.of(p)}
            </ThemedText>
            <ProgressDots
              wins={progress[p]}
              total={winsPerTicket}
              color={partnerColor(p)}
              label={t('progress.label', { name: names.of(p), wins: progress[p], total: winsPerTicket })}
            />
          </View>
        ))}
      </View>

      {confirming ? (
        <View style={[styles.card, styles.confirm, { borderColor: partnerColor(other(confirming.owner)) }]} testID="confirm-ticket">
          <ThemedText type="smallBold">{t('rewards.confirmTitle', { other: names.of(other(confirming.owner)) })}</ThemedText>
          <ThemedText>
            {t('rewards.confirmBody', { owner: names.of(confirming.owner), reward: confirming.rewardTitle })}
          </ThemedText>
          <Button
            label={t('rewards.confirm')}
            color={partnerColor(other(confirming.owner))}
            onPress={() => {
              redeemTicket(confirming.id);
              setConfirming(null);
            }}
          />
          <Button variant="ghost" label={t('common.cancel')} onPress={() => setConfirming(null)} />
        </View>
      ) : null}

      <ThemedText type="smallBold">{t('rewards.wallet')}</ThemedText>
      {sorted.length === 0 ? (
        <ThemedText themeColor="textSecondary">{t('rewards.noTickets', { count: winsPerTicket })}</ThemedText>
      ) : (
        sorted.map((ticket) => (
          <View
            key={ticket.id}
            testID={`ticket-${ticket.id}`}
            style={[
              styles.card,
              styles.ticket,
              { borderColor: partnerColor(ticket.owner) },
              ticket.redeemedAt ? styles.used : null,
            ]}>
            <ThemedText type="smallBold" style={{ color: partnerColor(ticket.owner) }}>
              {names.of(ticket.owner)}
            </ThemedText>
            <ThemedText>{ticket.rewardTitle ?? t('rewards.choose')}</ThemedText>
            {ticket.redeemedAt ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t('rewards.used')}
              </ThemedText>
            ) : ticket.rewardId ? (
              <Button variant="secondary" label={t('rewards.use')} onPress={() => setConfirming(ticket)} />
            ) : picking === ticket.id ? (
              <View style={styles.pickList}>
                <ThemedText type="small">{t('rewards.pickFor', { name: names.of(ticket.owner) })}</ThemedText>
                {rewards.map((r) => (
                  <Button
                    key={r.id}
                    variant="secondary"
                    label={r.title}
                    onPress={() => {
                      pickReward(ticket.id, r.id);
                      setPicking(null);
                    }}
                  />
                ))}
              </View>
            ) : (
              <Button variant="secondary" label={t('rewards.choose')} onPress={() => setPicking(ticket.id)} />
            )}
          </View>
        ))
      )}

      <ThemedText type="smallBold">{t('rewards.catalog')}</ThemedText>
      {rewards.map((r) => (
        <View key={r.id} style={[styles.card, styles.rewardRow, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText style={styles.flex}>{r.title}</ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('rewards.remove', { title: r.title })}
            onPress={() => removeReward(r.id)}
            hitSlop={12}
            style={styles.remove}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              ✕
            </ThemedText>
          </Pressable>
        </View>
      ))}
      <TextField
        label={t('rewards.addLabel')}
        placeholder={t('rewards.addPlaceholder')}
        value={newReward}
        onChangeText={(v) => {
          setNewReward(v);
          setAddError(undefined);
        }}
        maxLength={MAX_REWARD_TITLE}
        error={addError}
      />
      <Button variant="secondary" label={t('rewards.add')} onPress={add} />

      <ThemedText type="smallBold">{t('rewards.winsPerTicket')}</ThemedText>
      <View style={styles.progressRow} accessibilityRole="radiogroup" accessibilityLabel={t('rewards.winsPerTicket')}>
        {WINS_PER_TICKET_OPTIONS.map((n) => (
          <View key={n} style={styles.flex}>
            <Button
              label={t('rewards.winsOption', { count: n })}
              variant={winsPerTicket === n ? 'primary' : 'secondary'}
              onPress={() => setWinsPerTicket(n)}
            />
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  progressRow: { flexDirection: 'row', gap: Spacing.two },
  card: { borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  ticket: { borderWidth: 2, borderStyle: 'dashed' },
  used: { opacity: 0.5 },
  confirm: { borderWidth: 3 },
  pickList: { gap: Spacing.two },
  rewardRow: { flexDirection: 'row', alignItems: 'center' },
  remove: { paddingHorizontal: Spacing.two },
});
