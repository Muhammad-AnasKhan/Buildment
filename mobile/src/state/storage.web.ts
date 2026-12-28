// The browser copy of the app is for development and screenshots only. It is never released, and its
// session goes away with the tab.
export const secrets = {
  get: async (key: string) => sessionStorage.getItem(key),
  set: async (key: string, value: string) => sessionStorage.setItem(key, value),
  remove: async (key: string) => sessionStorage.removeItem(key),
};
