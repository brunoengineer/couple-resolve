import type { Partner } from '@shared/types.ts';

/**
 * The verdict reveal, in order. The winner can only appear after both partners' good points
 * and the suspense step. Whose good points come first is random, so the order gives no hint.
 */
export type RevealStep =
  | { kind: 'strengths'; partner: Partner }
  | { kind: 'suspense' }
  | { kind: 'result' }
  | { kind: 'ticket' }
  | { kind: 'details' };

export function makeRevealSteps(
  coinFlip: () => boolean = () => Math.random() < 0.5,
  { withTicket = false }: { withTicket?: boolean } = {},
): RevealStep[] {
  const first: Partner = coinFlip() ? 'b' : 'a';
  const second: Partner = first === 'a' ? 'b' : 'a';
  return [
    { kind: 'strengths', partner: first },
    { kind: 'strengths', partner: second },
    { kind: 'suspense' },
    { kind: 'result' },
    ...(withTicket ? [{ kind: 'ticket' } as const] : []),
    { kind: 'details' },
  ];
}

/** How long the suspense screen lasts before the "Reveal!" button can be pressed. */
export const SUSPENSE_MS = 2500;
