import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  applyWin,
  cleanRewardTitle,
  DEFAULT_WINS_PER_TICKET,
  type Progress,
  type Reward,
  type Ticket,
} from '@/features/rewards/logic';

import type { Couple, DebateRecord } from './types';

/** Newest first. Older debates beyond this are dropped to keep local storage small. */
export const MAX_HISTORY = 200;

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export interface CoupleData {
  couple: Couple | null;
  history: DebateRecord[];
  rewards: Reward[];
  tickets: Ticket[];
  progress: Progress;
  winsPerTicket: number;
}

interface CoupleStore extends CoupleData {
  setCouple: (couple: Couple) => void;
  /** Saves a finished debate, counts the win, and returns the ticket it earned (if any). */
  addDebate: (record: DebateRecord) => Ticket | null;
  /** Adds the suggested rewards, only if the couple has none yet. */
  seedRewards: (titles: string[]) => void;
  addReward: (title: string) => boolean;
  removeReward: (id: string) => void;
  pickReward: (ticketId: string, rewardId: string) => void;
  redeemTicket: (ticketId: string) => void;
  setWinsPerTicket: (n: number) => void;
  reset: () => void;
}

export const EMPTY_DATA: CoupleData = {
  couple: null,
  history: [],
  rewards: [],
  tickets: [],
  progress: { a: 0, b: 0 },
  winsPerTicket: DEFAULT_WINS_PER_TICKET,
};

/** Upgrades data saved by older versions of the app. */
export function migrateCoupleData(persisted: unknown, version: number): CoupleData {
  const old = (persisted ?? {}) as Partial<CoupleData>;
  if (version < 2) {
    // v1 had only the couple and history; rewards arrived in v2.
    return { ...EMPTY_DATA, couple: old.couple ?? null, history: old.history ?? [] };
  }
  return { ...EMPTY_DATA, ...old };
}

/** Saved on the device (AsyncStorage: native storage on Android, localStorage on the web). */
export const useCoupleStore = create<CoupleStore>()(
  persist(
    (set, get) => ({
      ...EMPTY_DATA,
      setCouple: (couple) =>
        set({ couple: { ...couple, nameA: couple.nameA.trim(), nameB: couple.nameB.trim() } }),
      addDebate: (record) => {
        const s = get();
        if (s.history.some((d) => d.id === record.id)) return null;
        const { progress, earned } = applyWin(s.progress, record.verdict.winner, s.winsPerTicket);
        const ticket: Ticket | null = earned
          ? {
              id: newId('t'),
              owner: earned,
              debateId: record.id,
              earnedAt: record.createdAt,
              rewardId: null,
              rewardTitle: null,
              redeemedAt: null,
            }
          : null;
        set({
          history: [record, ...s.history].slice(0, MAX_HISTORY),
          progress,
          tickets: ticket ? [ticket, ...s.tickets] : s.tickets,
        });
        return ticket;
      },
      seedRewards: (titles) => {
        if (get().rewards.length > 0) return;
        set({ rewards: titles.map((title) => ({ id: newId('r'), title })) });
      },
      addReward: (title) => {
        const clean = cleanRewardTitle(title, get().rewards);
        if (!clean) return false;
        set((s) => ({ rewards: [...s.rewards, { id: newId('r'), title: clean }] }));
        return true;
      },
      removeReward: (id) => set((s) => ({ rewards: s.rewards.filter((r) => r.id !== id) })),
      pickReward: (ticketId, rewardId) =>
        set((s) => {
          const reward = s.rewards.find((r) => r.id === rewardId);
          if (!reward) return s;
          return {
            tickets: s.tickets.map((t) =>
              t.id === ticketId && !t.redeemedAt ? { ...t, rewardId, rewardTitle: reward.title } : t,
            ),
          };
        }),
      redeemTicket: (ticketId) =>
        set((s) => ({
          tickets: s.tickets.map((t) =>
            t.id === ticketId && t.rewardId && !t.redeemedAt ? { ...t, redeemedAt: new Date().toISOString() } : t,
          ),
        })),
      setWinsPerTicket: (n) => set({ winsPerTicket: Math.max(1, Math.round(n)) }),
      reset: () => set({ ...EMPTY_DATA }),
    }),
    {
      name: 'couple-resolve/couple',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: migrateCoupleData,
      partialize: ({ couple, history, rewards, tickets, progress, winsPerTicket }): CoupleData => ({
        couple,
        history,
        rewards,
        tickets,
        progress,
        winsPerTicket,
      }),
    },
  ),
);

/** False until saved data has been loaded from storage (avoids flashing the setup screen). */
export function useCoupleHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useCoupleStore.persist.onFinishHydration(onChange),
    () => useCoupleStore.persist.hasHydrated(),
    () => false,
  );
}
