// In-memory AsyncStorage for tests (the real one needs native code).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Fake speech recognizer; tests control it through `speech` from '@/test-utils/speech-mock'.
jest.mock('expo-speech-recognition', () => require('../src/test-utils/speech-mock'));
