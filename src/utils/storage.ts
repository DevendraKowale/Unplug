import { MMKV } from 'react-native-mmkv';

// Shared MMKV instance for the app
export const storage = new MMKV({ id: 'unplug-storage' });

// Typed helpers
export const Storage = {
  getString:  (key: string) => storage.getString(key),
  setString:  (key: string, value: string) => storage.set(key, value),
  getBoolean: (key: string) => storage.getBoolean(key),
  setBoolean: (key: string, value: boolean) => storage.set(key, value),
  getNumber:  (key: string) => storage.getNumber(key),
  setNumber:  (key: string, value: number) => storage.set(key, value),
  delete:     (key: string) => storage.delete(key),
  clearAll:   () => storage.clearAll(),
};
