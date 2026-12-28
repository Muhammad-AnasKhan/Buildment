import AsyncStorage from "@react-native-async-storage/async-storage";
import { createLastSeen } from "@/lib/last-seen";
import { session } from "./session";

export const lastSeen = createLastSeen({
  storage: {
    get: (key) => AsyncStorage.getItem(key),
    set: (key, value) => AsyncStorage.setItem(key, value),
    keys: () => AsyncStorage.getAllKeys(),
    remove: (keys) => AsyncStorage.multiRemove(keys),
  },
  who: () => {
    const now = session.get();
    return now.status === "signed-in" ? now.user.id : null;
  },
});
