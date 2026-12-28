// The last answer to each question a screen asked, kept on the phone so that the screen opens with it at once.
// It belongs to one learner: nothing is read or written for anyone else, and signing out deletes all of it.

type Storage = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
  keys(): Promise<readonly string[]>;
  remove(keys: string[]): Promise<unknown>;
};

/** Count this up when a screen starts to expect other data, so that an update never opens with the old shape. */
const VERSION = 1;
const PREFIX = "edorax.seen.";

export function createLastSeen({ storage, who }: { storage: Storage; who: () => string | null }) {
  const memory = new Map<string, string>();
  const nameOf = (learner: string, key: string) => `${PREFIX}${VERSION}.${learner}.${key}`;

  function parse<T>(raw: string | null | undefined): T | null {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  return {
    who,
    /** What this session has already seen, without waiting. */
    peek<T>(key: string): T | null {
      const learner = who();
      return learner ? parse<T>(memory.get(nameOf(learner, key))) : null;
    },
    /** What the phone kept from an earlier time. */
    async read<T>(key: string): Promise<T | null> {
      const learner = who();
      if (!learner) return null;
      const name = nameOf(learner, key);
      const raw = memory.get(name) ?? (await storage.get(name).catch(() => null));
      return who() === learner ? parse<T>(raw) : null;
    },
    /** `asker` is who was signed in when the question was asked. An answer that comes after they left is dropped. */
    keep(asker: string | null, key: string, value: unknown) {
      if (!asker || who() !== asker) return;
      const name = nameOf(asker, key);
      const raw = JSON.stringify(value);
      if (raw === undefined || memory.get(name) === raw) return;
      memory.set(name, raw);
      void storage.set(name, raw).catch(() => undefined);
    },
    async clear() {
      memory.clear();
      const mine = (await storage.keys().catch(() => [])).filter((name) => name.startsWith(PREFIX));
      if (mine.length > 0) await storage.remove(mine).catch(() => undefined);
    },
  };
}
