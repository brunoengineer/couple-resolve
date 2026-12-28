import type { Partner, Verdict } from '@shared/types.ts';
import { fillNames } from '@shared/judge.ts';
import { CRITERIA } from '@shared/types.ts';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Confetti } from '@/components/confetti';
import { Illustration } from '@/components/illustration';
import { ProgressDots } from '@/components/progress-dots';
import { ResultBar } from '@/components/result-bar';
import { Screen } from '@/components/screen';
import { SwingingBar } from '@/components/swinging-bar';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useCoupleStore } from '@/features/couple/store';
import { buzz, playSound, stopSound } from '@/features/fx';
import { TicketUnlocked } from '@/features/rewards/ticket-unlocked';
import { useTheme } from '@/hooks/use-theme';

import { makeRevealSteps, type RevealStep, SUSPENSE_MS } from './steps';

const partnerColor = (p: Partner) => (p === 'a' ? Brand.partnerA : Brand.partnerB);

interface Props {
  verdict: Verdict;
  nameA: string;
  nameB: string;
  onRematch: () => void;
  onHome: () => void;
  /** The ticket this win earned, if any: adds the "Ticket unlocked!" step. */
  ticketId?: string;
  /** Injected in tests to fix whose good points come first. */
  steps?: RevealStep[];
}

/**
 * The verdict reveal: good points of each partner (random order) → suspense → result → details.
 * There is no way to skip ahead to the winner.
 */
export function RevealSequence({ verdict, nameA, nameB, onRematch, onHome, ticketId, steps: injected }: Props) {
  const [steps] = useState(() => injected ?? makeRevealSteps(undefined, { withTicket: !!ticketId }));
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const next = () => setIndex((i) => Math.min(i + 1, steps.length - 1));
  const fill = (text: string) => fillNames(text, nameA, nameB);
  const name = (p: Partner) => (p === 'a' ? nameA : nameB);

  switch (step.kind) {
    case 'strengths':
      // Keyed by partner so the second screen mounts fresh: its sound plays and its cards animate in.
      return (
        <StrengthsView
          key={step.partner}
          partner={step.partner}
          name={name(step.partner)}
          verdict={verdict}
          fill={fill}
          onNext={next}
        />
      );
    case 'suspense':
      return <SuspenseView nameA={nameA} nameB={nameB} onReveal={next} />;
    case 'result':
      return <ResultView verdict={verdict} nameA={nameA} nameB={nameB} ticketEarned={!!ticketId} onNext={next} />;
    case 'ticket':
      return ticketId ? <TicketUnlocked ticketId={ticketId} onDone={next} /> : null;
    case 'details':
      return (
        <DetailsView verdict={verdict} nameA={nameA} nameB={nameB} fill={fill} onRematch={onRematch} onHome={onHome} />
      );
  }
}

function StrengthsView({
  partner,
  name,
  verdict,
  fill,
  onNext,
}: {
  partner: Partner;
  name: string;
  verdict: Verdict;
  fill: (s: string) => string;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const points = partner === 'a' ? verdict.strengthsA : verdict.strengthsB;
  useEffect(() => {
    playSound('pop');
    buzz('tap');
  }, []);
  return (
    <Screen testID={`reveal-strengths-${partner}`} footer={<Button label={t('common.next')} onPress={onNext} />}>
      <ThemedText type="subtitle" style={{ color: partnerColor(partner) }}>
        {t('reveal.strengthsTitle', { name })}
      </ThemedText>
      {points.length === 0 ? (
        <ThemedText themeColor="textSecondary">{t('reveal.noStrengths')}</ThemedText>
      ) : (
        points.map((p, i) => (
          // Good points appear one after another.
          <Animated.View
            key={i}
            entering={FadeInDown.delay(250 + i * 450).duration(400)}
            style={[styles.card, { backgroundColor: theme.backgroundElement, borderLeftColor: partnerColor(partner) }]}>
            <ThemedText>{fill(p)}</ThemedText>
          </Animated.View>
        ))
      )}
    </Screen>
  );
}

/** Heartbeat vibration interval during the suspense. */
export const HEARTBEAT_MS = 700;

function SuspenseView({ nameA, nameB, onReveal }: { nameA: string; nameB: string; onReveal: () => void }) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    playSound('suspense');
    buzz('beat');
    const heartbeat = setInterval(() => buzz('beat'), HEARTBEAT_MS);
    const timer = setTimeout(() => {
      setReady(true);
      clearInterval(heartbeat);
    }, SUSPENSE_MS);
    return () => {
      clearTimeout(timer);
      clearInterval(heartbeat);
      stopSound('suspense');
    };
  }, []);
  return (
    <Screen
      center
      testID="reveal-suspense"
      footer={<Button label={t('reveal.revealButton')} disabled={!ready} onPress={onReveal} />}>
      <Illustration name="suspense" maxWidth={360} rounded />
      <ThemedText type="subtitle" style={styles.centerText}>
        {t('reveal.suspenseTitle')}
      </ThemedText>
      <SwingingBar nameA={nameA} nameB={nameB} />
    </Screen>
  );
}

function ResultView({
  verdict,
  nameA,
  nameB,
  ticketEarned,
  onNext,
}: {
  verdict: Verdict;
  nameA: string;
  nameB: string;
  ticketEarned: boolean;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const progress = useCoupleStore((s) => s.progress);
  const winsPerTicket = useCoupleStore((s) => s.winsPerTicket);
  const headline =
    verdict.winner === 'draw'
      ? t('reveal.tie')
      : t('reveal.winner', { name: verdict.winner === 'a' ? nameA : nameB });
  const color = verdict.winner === 'draw' ? Brand.draw : partnerColor(verdict.winner);
  useEffect(() => {
    playSound(verdict.winner === 'draw' ? 'tie' : 'win');
    buzz('success');
  }, [verdict.winner]);
  return (
    <Screen
      center
      testID="reveal-result"
      overlay={<Confetti colors={verdict.winner === 'draw' ? [Brand.draw, Brand.partnerA, Brand.partnerB] : [color, color, Brand.primary, Brand.draw]} />}
      footer={<Button label={ticketEarned ? t('reveal.next') : t('reveal.details')} onPress={onNext} />}>
      <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.full}>
        <Illustration name={verdict.winner === 'draw' ? 'tie' : verdict.winner === 'a' ? 'winner-a' : 'winner-b'} />
      </Animated.View>
      <ThemedText type="subtitle" style={[styles.centerText, { color }]}>
        {headline}
      </ThemedText>
      <ResultBar animate percentA={verdict.percentA} percentB={verdict.percentB} nameA={nameA} nameB={nameB} />
      {verdict.winner !== 'draw' ? (
        <View style={styles.win}>
          <ThemedText type="smallBold" style={{ color }}>
            {t('reveal.plusOne', { name: verdict.winner === 'a' ? nameA : nameB })}
          </ThemedText>
          <ProgressDots
            wins={ticketEarned ? winsPerTicket : progress[verdict.winner]}
            total={winsPerTicket}
            color={color}
            label={t('progress.label', {
              name: verdict.winner === 'a' ? nameA : nameB,
              wins: ticketEarned ? winsPerTicket : progress[verdict.winner],
              total: winsPerTicket,
            })}
          />
        </View>
      ) : null}
    </Screen>
  );
}

function DetailsView({
  verdict,
  nameA,
  nameB,
  fill,
  onRematch,
  onHome,
}: {
  verdict: Verdict;
  nameA: string;
  nameB: string;
  fill: (s: string) => string;
  onRematch: () => void;
  onHome: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Screen
      testID="reveal-details"
      footer={
        <>
          <Button label={t('reveal.rematch')} onPress={onRematch} />
          <Button variant="ghost" label={t('reveal.home')} onPress={onHome} />
        </>
      }>
      <ResultBar percentA={verdict.percentA} percentB={verdict.percentB} nameA={nameA} nameB={nameB} />
      <View style={styles.scores}>
        {(['a', 'b'] as const).map((p) => (
          <View key={p} style={[styles.scoreCol, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold" style={{ color: partnerColor(p) }}>
              {t('reveal.score', { name: p === 'a' ? nameA : nameB, score: p === 'a' ? verdict.scoreA : verdict.scoreB })}
            </ThemedText>
            {CRITERIA.map((c) => (
              <View key={c} style={styles.criterion}>
                <ThemedText type="small">{t(`jury.criteria.${c}`)}</ThemedText>
                <ThemedText type="smallBold">{verdict.scores[p][c]}</ThemedText>
              </View>
            ))}
          </View>
        ))}
      </View>
      {verdict.summary ? (
        <>
          <ThemedText type="smallBold">{t('reveal.summary')}</ThemedText>
          <ThemedText>{fill(verdict.summary)}</ThemedText>
        </>
      ) : null}
      {verdict.tipsA ? <ThemedText>{`${t('reveal.tips', { name: nameA })}: ${fill(verdict.tipsA)}`}</ThemedText> : null}
      {verdict.tipsB ? <ThemedText>{`${t('reveal.tips', { name: nameB })}: ${fill(verdict.tipsB)}`}</ThemedText> : null}
      <ThemedText type="small" themeColor="textSecondary">
        {`${t('reveal.judgedBy')}: ${verdict.mode === 'jury' ? t('reveal.judgedByJury') : t('reveal.judgedByAi')}`}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centerText: { textAlign: 'center' },
  full: { width: '100%' },
  win: { alignItems: 'center', gap: Spacing.two },
  card: { borderRadius: 14, padding: Spacing.three, borderLeftWidth: 6 },
  scores: { flexDirection: 'row', gap: Spacing.two },
  scoreCol: { flex: 1, borderRadius: 14, padding: Spacing.three, gap: Spacing.one },
  criterion: { flexDirection: 'row', justifyContent: 'space-between' },
});
