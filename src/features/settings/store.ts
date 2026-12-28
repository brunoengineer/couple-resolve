import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SettingsStore {
  soundOn: boolean;
  hapticsOn: boolean;
  setSoundOn: (on: boolean) => void;
  setHapticsOn: (on: boolean) => void;
}

/** Device preferences, saved separately from the couple's data. */
export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      soundOn: true,
      hapticsOn: true,
      setSoundOn: (soundOn) => set({ soundOn }),
      setHapticsOn: (hapticsOn) => set({ hapticsOn }),
    }),
    {
      name: 'couple-resolve/settings',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ soundOn, hapticsOn }) => ({ soundOn, hapticsOn }),
    },
  ),
);
