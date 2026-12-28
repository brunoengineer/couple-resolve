// In-memory AsyncStorage for tests (the real one needs native code).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Fake speech recognizer; tests control it through `speech` from '@/test-utils/speech-mock'.
jest.mock('expo-speech-recognition', () => require('../src/test-utils/speech-mock'));

// Sound effects: every created player is recorded so tests can check what played.
jest.mock('expo-audio', () => {
  const players = [];
  return {
    __players: players,
    createAudioPlayer: jest.fn((source) => {
      const player = { source, play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), remove: jest.fn() };
      players.push(player);
      return player;
    }),
  };
});

// Vibration.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

// The phone's secure keystore, in memory.
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    __store: store,
    getItemAsync: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    setItemAsync: jest.fn(async (k, v) => void store.set(k, v)),
    deleteItemAsync: jest.fn(async (k) => void store.delete(k)),
  };
});
