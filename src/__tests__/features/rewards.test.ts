import { EMPTY_DATA, migrateCoupleData, useCoupleStore } from '@/features/couple/store';
import type { DebateRecord } from '@/features/couple/types';
import { makeRevealSteps } from '@/features/reveal/steps';
import { applyWin, cleanRewardTitle, unusedTickets, type Ticket } from '@/features/rewards/logic';
import { makeVerdict, resetApp } from '@/test-utils';

let seq = 0;
const debate = (winner: 'a' | 'b' | 'draw'): DebateRecord => ({
  id: `d${++seq}`,
  createdAt: '2026-12-28T10:00:00.000Z',
  topic: 't',
  language: 'en',
  nameA: 'Ana',
  nameB: 'Bia',
  arguments: { a: 'x', b: 'y' },
  verdict: makeVerdict({ winner }),
});

const store = () => useCoupleStore.getState();

beforeEach(() => resetApp());

describe('applyWin', () => {
  it('adds a win to the winner only', () => {
    expect(applyWin({ a: 0, b: 1 }, 'a', 3)).toEqual({ progress: { a: 1, b: 1 }, earned: null });
  });

  it('earns a ticket on the last win and resets that partner to 0', () => {
    expect(applyWin({ a: 2, b: 1 }, 'a', 3)).toEqual({ progress: { a: 0, b: 1 }, earned: 'a' });
  });

  it('changes nothing on a draw', () => {
    const progress = { a: 2, b: 2 };
    expect(applyWin(progress, 'draw', 3)).toEqual({ progress, earned: null });
  });

  it('earns at once if the goal was lowered below the current progress', () => {
    expect(applyWin({ a: 4, b: 0 }, 'a', 3).earned).toBe('a');
  });
});

describe('cleanRewardTitle', () => {
  const existing = [{ id: '1', title: 'Breakfast in bed' }];
  it('trims and collapses spaces', () => {
    expect(cleanRewardTitle('  A   foot  massage ', existing)).toBe('A foot massage');
  });
  it('rejects empty and duplicate titles (ignoring case)', () => {
    expect(cleanRewardTitle('   ', existing)).toBeNull();
    expect(cleanRewardTitle('breakfast IN bed', existing)).toBeNull();
  });
  it('limits the length', () => {
    expect(cleanRewardTitle('x'.repeat(100), [])).toHaveLength(60);
  });
});

describe('unusedTickets', () => {
  const t = (owner: 'a' | 'b', redeemedAt: string | null): Ticket => ({
    id: Math.random().toString(),
    owner,
    debateId: 'd',
    earnedAt: '',
    rewardId: 'r',
    rewardTitle: 'R',
    redeemedAt,
  });
  it('filters out used tickets, optionally by owner', () => {
    const list = [t('a', null), t('a', '2026-01-01'), t('b', null)];
    expect(unusedTickets(list)).toHaveLength(2);
    expect(unusedTickets(list, 'a')).toHaveLength(1);
  });
});

describe('store: wins and tickets', () => {
  it('earns a ticket for the partner who wins 3 debates (default)', () => {
    expect(store().addDebate(debate('a'))).toBeNull();
    expect(store().addDebate(debate('b'))).toBeNull();
    expect(store().addDebate(debate('a'))).toBeNull();
    expect(store().progress).toEqual({ a: 2, b: 1 });

    const ticket = store().addDebate(debate('a'));
    expect(ticket).toMatchObject({ owner: 'a', rewardId: null, redeemedAt: null });
    expect(store().tickets).toHaveLength(1);
    expect(store().progress).toEqual({ a: 0, b: 1 });
  });

  it('does not count draws or the same debate twice', () => {
    const d = debate('a');
    store().addDebate(d);
    store().addDebate(d);
    store().addDebate(debate('draw'));
    expect(store().progress).toEqual({ a: 1, b: 0 });
    expect(store().history).toHaveLength(2);
  });

  it('uses the chosen number of wins per ticket', () => {
    store().setWinsPerTicket(2);
    store().addDebate(debate('b'));
    expect(store().addDebate(debate('b'))?.owner).toBe('b');
  });
});

describe('store: rewards', () => {
  it('seeds suggested rewards only once', () => {
    store().seedRewards(['Massage', 'Movie']);
    store().seedRewards(['Other']);
    expect(store().rewards.map((r) => r.title)).toEqual(['Massage', 'Movie']);
  });

  it('adds and removes rewards, refusing duplicates', () => {
    expect(store().addReward('Massage')).toBe(true);
    expect(store().addReward('massage')).toBe(false);
    const [r] = store().rewards;
    store().removeReward(r.id);
    expect(store().rewards).toEqual([]);
  });

  it('picks a reward for a ticket, then redeems it', () => {
    store().addReward('Massage');
    store().setWinsPerTicket(1);
    const ticket = store().addDebate(debate('a'))!;

    store().redeemTicket(ticket.id); // can't redeem before a reward is picked
    expect(store().tickets[0].redeemedAt).toBeNull();

    store().pickReward(ticket.id, store().rewards[0].id);
    expect(store().tickets[0]).toMatchObject({ rewardTitle: 'Massage' });

    store().redeemTicket(ticket.id);
    expect(store().tickets[0].redeemedAt).not.toBeNull();
  });

  it('keeps the reward name on the ticket after the reward is deleted', () => {
    store().addReward('Massage');
    store().setWinsPerTicket(1);
    const ticket = store().addDebate(debate('b'))!;
    store().pickReward(ticket.id, store().rewards[0].id);
    store().removeReward(store().rewards[0].id);
    expect(store().tickets[0].rewardTitle).toBe('Massage');
  });

  it('ignores picking a reward that does not exist', () => {
    store().setWinsPerTicket(1);
    const ticket = store().addDebate(debate('a'))!;
    store().pickReward(ticket.id, 'missing');
    expect(store().tickets[0].rewardId).toBeNull();
  });
});

describe('saved data from older versions', () => {
  it('upgrades v1 data (couple + history) without losing anything', () => {
    const v1 = { couple: { nameA: 'Ana', nameB: 'Bia', language: 'en' }, history: [debate('a')] };
    const upgraded = migrateCoupleData(v1, 1);
    expect(upgraded.couple).toEqual(v1.couple);
    expect(upgraded.history).toEqual(v1.history);
    expect(upgraded).toMatchObject({ rewards: [], tickets: [], progress: { a: 0, b: 0 }, winsPerTicket: 3 });
  });

  it('fills defaults for empty saved data', () => {
    expect(migrateCoupleData(undefined, 1)).toEqual(EMPTY_DATA);
  });
});

describe('reveal steps with a ticket', () => {
  it('adds the ticket step between the result and the details', () => {
    expect(makeRevealSteps(() => false, { withTicket: true }).map((s) => s.kind)).toEqual([
      'strengths',
      'strengths',
      'suspense',
      'result',
      'ticket',
      'details',
    ]);
  });
});

describe('applyWin with one win per ticket', () => {
  it('earns a ticket immediately and keeps progress at 0', () => {
    expect(applyWin({ a: 0, b: 0 }, 'b', 1)).toEqual({ progress: { a: 0, b: 0 }, earned: 'b' });
  });
});
