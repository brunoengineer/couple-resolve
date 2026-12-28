import { type AudioPlayer, createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import { useSettingsStore } from '@/features/settings/store';

/** Sound effects, synthesized by scripts/generate-sounds.py. */
const SOUNDS = {
  suspense: require('@/assets/sounds/suspense.wav'),
  win: require('@/assets/sounds/win.wav'),
  tie: require('@/assets/sounds/tie.wav'),
  ticket: require('@/assets/sounds/ticket.wav'),
  pop: require('@/assets/sounds/pop.wav'),
} as const;

export type SoundName = keyof typeof SOUNDS;

const players = new Map<SoundName, AudioPlayer>();

/** Plays a sound effect from the start, unless sound is switched off. Never throws. */
export function playSound(name: SoundName) {
  if (!useSettingsStore.getState().soundOn) return;
  try {
    let player = players.get(name);
    if (!player) {
      player = createAudioPlayer(SOUNDS[name]);
      players.set(name, player);
    }
    player.seekTo(0);
    player.play();
  } catch {
    // Sound is a nice-to-have: a device or browser that can't play it just stays quiet.
  }
}

export function stopSound(name: SoundName) {
  try {
    players.get(name)?.pause();
  } catch {
    // ignore
  }
}

type Buzz = 'tap' | 'beat' | 'success';

/** A short vibration, unless switched off. On the web it uses the Vibration API where available. */
export function buzz(kind: Buzz) {
  if (!useSettingsStore.getState().hapticsOn) return;
  const run =
    kind === 'success'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(kind === 'beat' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
  run?.catch?.(() => {});
}
