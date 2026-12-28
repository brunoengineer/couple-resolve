import type { Language, Partner, Verdict } from '@shared/types.ts';

export interface Couple {
  nameA: string;
  nameB: string;
  language: Language;
}

/** A finished debate, saved on the device. Names are copied so old debates keep their names. */
export interface DebateRecord {
  id: string;
  createdAt: string;
  topic: string;
  language: Language;
  nameA: string;
  nameB: string;
  arguments: Record<Partner, string>;
  verdict: Verdict;
}

export interface Scoreboard {
  winsA: number;
  winsB: number;
  draws: number;
}

export function scoreboard(history: DebateRecord[]): Scoreboard {
  return history.reduce<Scoreboard>(
    (s, d) => {
      if (d.verdict.winner === 'a') s.winsA++;
      else if (d.verdict.winner === 'b') s.winsB++;
      else s.draws++;
      return s;
    },
    { winsA: 0, winsB: 0, draws: 0 },
  );
}
