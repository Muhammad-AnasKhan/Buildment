import { Directory, File, Paths } from "expo-file-system";
import { ApiError } from "@/lib/api";
import type { Disk } from "@/lib/downloads";

// The app's own folder on the phone. No other app can read it, and the phone does not clear it by itself.
// The browser copy is disk.web.ts.

const file = (path: string) => new File(Paths.document, path);
const folder = (path: string) => new Directory(Paths.document, path);
const makeRoom = (path: string) => file(path).parentDirectory.create({ intermediates: true, idempotent: true });

export const disk: Disk = {
  async read(path) {
    const found = file(path);
    return found.exists ? found.text() : null;
  },
  async write(path, text) {
    makeRoom(path);
    // Written beside it first, so an app closed halfway leaves the old file whole.
    const fresh = file(`${path}.new`);
    await fresh.write(text);
    await fresh.move(file(path), { overwrite: true });
  },
  async list(path) {
    const found = folder(path);
    if (!found.exists) return {};
    return Object.fromEntries(found.list().map((item) => [item.name, item instanceof File ? item.size : 0]));
  },
  async remove(path) {
    for (const found of [file(path), folder(path)]) if (found.exists) found.delete();
  },
  async fetch(url, path, { signal, onBytes }) {
    makeRoom(path);
    const part = file(`${path}.part`);
    try {
      await File.downloadFileAsync(url, part, { idempotent: true, signal, onProgress: ({ bytesWritten }) => onBytes(bytesWritten) });
      await part.move(file(path), { overwrite: true });
    } catch (error) {
      const half = file(`${path}.part`);
      if (half.exists) half.delete();
      // The phone only gives a refused address as a sentence.
      const status = Number(/status\D{0,3}(\d{3})/.exec(String(error))?.[1]);
      throw status ? new ApiError("Edorax could not send a recording just now.", status, "RECORDING") : error;
    }
  },
  uri: (path) => file(path).uri,
  free: () => Paths.availableDiskSpace,
};
