import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { lastSeen } from "./last-seen";

type Loaded<T> = {
  key: string;
  data: T | null;
  error: string | null;
  busy: boolean;
  /** The server has answered since this opened. Until then, `data` is what the phone last saw. */
  fresh: boolean;
};

/**
 * What a screen shows from the server. It opens with the last answer this learner saw, then asks again: when it
 * opens, when the learner comes back to it, and on `reload`. `key` names the answer across the whole app.
 */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const first = (): Loaded<T> => ({ key, data: lastSeen.peek<T>(key), error: null, busy: true, fresh: false });
  const [state, setState] = useState<Loaded<T>>(first);
  const loadRef = useRef(load);
  loadRef.current = load;
  const latest = useRef(0);
  const running = useRef<string | null>(null);

  const reload = useCallback(async () => {
    const turn = ++latest.current;
    const asker = lastSeen.who();
    running.current = key;
    setState((now) => (now.key === key ? { ...now, busy: true } : { key, data: lastSeen.peek<T>(key), error: null, busy: true, fresh: false }));
    if (lastSeen.peek<T>(key) === null) {
      void lastSeen.read<T>(key).then((data) => {
        if (data !== null) setState((now) => (now.key === key && now.data === null ? { ...now, data } : now));
      });
    }
    try {
      const data = await loadRef.current();
      lastSeen.keep(asker, key, data);
      if (turn === latest.current) setState({ key, data, error: null, busy: false, fresh: true });
    } catch (error) {
      if (turn !== latest.current) return;
      const saved = await lastSeen.read<T>(key);
      if (turn !== latest.current) return;
      setState((now) => ({ key, data: (now.key === key ? now.data : null) ?? saved, error: error instanceof Error ? error.message : "Something went wrong.", busy: false, fresh: false }));
    } finally {
      if (turn === latest.current) running.current = null;
    }
  }, [key]);

  // Opening loads by itself: right after signing in, the router does not report the first screen as focused.
  useEffect(() => void reload(), [reload]);
  useFocusEffect(
    useCallback(() => {
      if (running.current !== key) void reload();
    }, [reload, key]),
  );

  // An answer that arrives after the screen closed is dropped.
  useEffect(() => () => void latest.current++, []);

  // Between a change of `key` and its first load, the old answer must not stand under the new name.
  return { ...(state.key === key ? state : first()), reload };
}
