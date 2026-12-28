import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * The user's own AI key. On the phone it lives in the system's secure keystore. Browsers have
 * no secure store, so on the web it is kept in this browser's local storage (the Settings
 * screen says so).
 */
const KEY = 'couple-resolve.byok-key';
const onWeb = () => Platform.OS === 'web';

export async function getByokKey(): Promise<string | null> {
  try {
    return onWeb() ? await AsyncStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function setByokKey(value: string): Promise<void> {
  if (onWeb()) await AsyncStorage.setItem(KEY, value);
  else await SecureStore.setItemAsync(KEY, value);
}

export async function clearByokKey(): Promise<void> {
  if (onWeb()) await AsyncStorage.removeItem(KEY);
  else await SecureStore.deleteItemAsync(KEY);
}
