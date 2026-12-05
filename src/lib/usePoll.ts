import { useEffect, useRef } from "react";

/**
 * Call `fn` every `intervalMs` while `enabled`, never overlapping calls.
 * Always invokes the latest `fn`, so it can read fresh state.
 */
export function usePoll(fn: () => Promise<void> | void, intervalMs: number, enabled: boolean) {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        await fnRef.current();
      } catch (e) {
        console.warn("[poll]", e);
      }
      if (!stopped) timer = setTimeout(tick, intervalMs);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [enabled, intervalMs]);
}
