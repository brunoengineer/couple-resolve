import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Couple, DebateRecord } from './types';

/** Newest first. Older debates beyond this are dropped to keep local storage small. */
export const MAX_HISTORY = 200;

interface CoupleStore {
  couple: Couple | null;
  history: DebateRecord[];
  setCouple: (couple: Couple) => void;
  addDebate: (record: DebateRecord) => void;
  reset: () => void;
}

/** Saved on the device (AsyncStorage: native storage on Android, localStorage on the web). */
export const useCoupleStore = create<CoupleStore>()(
  persist(
    (set) => ({
      couple: null,
      history: [],
      setCouple: (couple) =>
        set({ couple: { ...couple, nameA: couple.nameA.trim(), nameB: couple.nameB.trim() } }),
      addDebate: (record) =>
        set((s) =>
          s.history.some((d) => d.id === record.id)
            ? s
            : { history: [record, ...s.history].slice(0, MAX_HISTORY) },
        ),
      reset: () => set({ couple: null, history: [] }),
    }),
    {
      name: 'couple-resolve/couple',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ couple: s.couple, history: s.history }),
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
