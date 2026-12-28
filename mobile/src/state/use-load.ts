import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loads something from the server for a screen: when it opens, when the learner comes back to it, and on
 * `reload`. The last answer stays on screen while it loads again.
 */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null; busy: boolean }>({ key, data: null, error: null, busy: true });
  const loadRef = useRef(load);
  loadRef.current = load;
  const latest = useRef(0);
  const running = useRef<string | null>(null);

  const reload = useCallback(async () => {
    const turn = ++latest.current;
    running.current = key;
    setState((now) => (now.key === key ? { ...now, busy: true } : { key, data: null, error: null, busy: true }));
    try {
      const data = await loadRef.current();
      if (turn === latest.current) setState({ key, data, error: null, busy: false });
    } catch (error) {
      if (turn !== latest.current) return;
      setState((now) => ({ key, data: now.key === key ? now.data : null, error: error instanceof Error ? error.message : "Something went wrong.", busy: false }));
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

  return { ...state, reload };
}
