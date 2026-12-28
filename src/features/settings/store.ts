import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ByokProviderId } from '@shared/providers.ts';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Random, anonymous id for the per-device daily judging limit. Not linked to any person. */
export function newDeviceId(): string {
  const part = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  return `d-${part()}-${part()}`;
}

export interface SettingsData {
  soundOn: boolean;
  hapticsOn: boolean;
  deviceId: string;
  /** Ask two AI judges and average them (uses twice the free quota). */
  panel: boolean;
  /** Which provider the user's own key is for; the key itself is in secure storage (byok-key.ts). */
  byokProvider: ByokProviderId | null;
}

interface SettingsStore extends SettingsData {
  setSoundOn: (on: boolean) => void;
  setHapticsOn: (on: boolean) => void;
  setPanel: (on: boolean) => void;
  setByokProvider: (id: ByokProviderId | null) => void;
}

/** Device preferences, saved separately from the couple's data. */
export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      soundOn: true,
      hapticsOn: true,
      deviceId: newDeviceId(),
      panel: false,
      byokProvider: null,
      setSoundOn: (soundOn) => set({ soundOn }),
      setHapticsOn: (hapticsOn) => set({ hapticsOn }),
      setPanel: (panel) => set({ panel }),
      setByokProvider: (byokProvider) => set({ byokProvider }),
    }),
    {
      name: 'couple-resolve/settings',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      // v1 had only the sound and vibration switches; the rest gets defaults (and a fresh device id).
      migrate: (persisted, version) => ({
        ...(persisted as Partial<SettingsData>),
        ...(version < 2 ? { deviceId: newDeviceId(), panel: false, byokProvider: null } : {}),
      }),
      partialize: ({ soundOn, hapticsOn, deviceId, panel, byokProvider }): SettingsData => ({
        soundOn,
        hapticsOn,
        deviceId,
        panel,
        byokProvider,
      }),
    },
  ),
);
