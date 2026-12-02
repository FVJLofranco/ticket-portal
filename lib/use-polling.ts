"use client";

import { useEffect, useRef } from "react";

/**
 * Runs `task` every `intervalMs` while the tab is visible.
 * - Pauses while the tab is hidden and runs once straight away when it comes back.
 * - With `immediate`, the first run happens right away instead of after one interval.
 * - Never overlaps two runs.
 * - After a failed run it waits longer (doubling, up to a minute) and recovers by itself.
 */
export function usePolling(task: () => Promise<void>, intervalMs: number, enabled = true, immediate = false) {
  const taskRef = useRef(task);
  useEffect(() => {
    taskRef.current = task;
  });

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let running = false;
    let failures = 0;

    const schedule = () => {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(tick, Math.min(intervalMs * 2 ** failures, 60_000));
    };

    const tick = async () => {
      if (stopped || running) return;
      if (document.visibilityState === "visible") {
        running = true;
        try {
          await taskRef.current();
          failures = 0;
        } catch {
          failures += 1;
        } finally {
          running = false;
        }
      }
      schedule();
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        void tick();
      }
    };

    if (immediate) timer = setTimeout(tick, 0);
    else schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs, enabled, immediate]);
}
