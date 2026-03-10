import { MMKV } from 'react-native-mmkv';

export const storage = new MMKV({
  id: 'unplug-storage',
  encryptionKey: 'unplug-secret-key',
});
