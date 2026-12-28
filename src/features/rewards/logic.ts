import type { Partner, Winner } from '@shared/types.ts';

export interface Reward {
  id: string;
  title: string;
}

/** A reward earned by a partner. `rewardId` stays null until the winner picks a reward. */
export interface Ticket {
  id: string;
  owner: Partner;
  debateId: string;
  earnedAt: string;
  rewardId: string | null;
  /** Copied when picked, so the ticket keeps its name if the reward is later deleted. */
  rewardTitle: string | null;
  redeemedAt: string | null;
}

/** Wins collected toward the next ticket. */
export type Progress = Record<Partner, number>;

export const WINS_PER_TICKET_OPTIONS = [1, 2, 3, 5] as const;
export const DEFAULT_WINS_PER_TICKET = 3;
export const MAX_REWARD_TITLE = 60;

/**
 * Adds a win to the winner's progress. Reaching `winsPerTicket` earns a ticket and resets that
 * partner's progress to 0. A draw changes nothing.
 */
export function applyWin(
  progress: Progress,
  winner: Winner,
  winsPerTicket: number,
): { progress: Progress; earned: Partner | null } {
  if (winner === 'draw') return { progress, earned: null };
  const next = progress[winner] + 1;
  if (next >= winsPerTicket) return { progress: { ...progress, [winner]: 0 }, earned: winner };
  return { progress: { ...progress, [winner]: next }, earned: null };
}

export const unusedTickets = (tickets: Ticket[], owner?: Partner) =>
  tickets.filter((t) => !t.redeemedAt && (owner === undefined || t.owner === owner));

/** Trims and validates a reward title; returns null when it can't be used. */
export function cleanRewardTitle(title: string, existing: Reward[]): string | null {
  const clean = title.trim().replace(/\s+/g, ' ').slice(0, MAX_REWARD_TITLE);
  if (!clean) return null;
  if (existing.some((r) => r.title.toLowerCase() === clean.toLowerCase())) return null;
  return clean;
}
