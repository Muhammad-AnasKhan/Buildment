import { ApiError } from "@/lib/api";
import type { Disk } from "@/lib/downloads";

// The browser copy of the app is for development and screenshots only: its files are gone with the tab.
const files = new Map<string, { text: string; size: number; uri: string }>();

export const disk: Disk = {
  read: async (path) => files.get(path)?.text ?? null,
  write: async (path, text) => void files.set(path, { text, size: text.length, uri: "" }),
  list: async (path) =>
    Object.fromEntries([...files].filter(([name]) => name.startsWith(`${path}/`)).map(([name, { size }]) => [name.slice(path.length + 1).split("/")[0]!, size])),
  remove: async (path) => {
    for (const name of [...files.keys()]) if (name === path || name.startsWith(`${path}/`)) files.delete(name);
  },
  fetch: async (url, path, { signal, onBytes }) => {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new ApiError("Edorax could not send a recording just now.", response.status, "RECORDING");
    const sound = await response.blob();
    onBytes(sound.size);
    files.set(path, { text: "", size: sound.size, uri: URL.createObjectURL(sound) });
  },
  uri: (path) => files.get(path)?.uri ?? "",
  free: () => null,
};
