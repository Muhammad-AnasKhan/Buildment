import * as SecureStore from "expo-secure-store";

// The session token lives in the phone's keychain or keystore. The browser copy is storage.web.ts.
export const secrets = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
