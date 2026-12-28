import type { Language } from '@shared/types.ts';

import en from './en.json';
import ptBR from './pt-BR.json';

/** Hand-written debate topics (no AI): the same list in both languages, line by line. */
export const TOPICS: Record<Language, string[]> = { en, 'pt-BR': ptBR };

/**
 * Suggests topics like drawing cards from a shuffled deck: no repeats until every topic has
 * come up, and the last topic of one round never opens the next.
 */
export function createTopicPicker(topics: string[], random: () => number = Math.random) {
  let deck: string[] = [];
  let last: string | undefined;

  const shuffle = () => {
    deck = [...topics];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    // Deck is drawn from the end: keep the previous topic from coming up twice in a row.
    if (deck.length > 1 && deck[deck.length - 1] === last) [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
  };

  return {
    next(): string {
      if (deck.length === 0) shuffle();
      last = deck.pop()!;
      return last;
    },
  };
}
