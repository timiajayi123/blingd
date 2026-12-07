export type PollingHost = {
  now: () => number;
  visible: () => boolean;
  online: () => boolean;
  every: (callback: () => void, milliseconds: number) => () => void;
  onWake: (callback: () => void) => () => void;
};

function browserHost(): PollingHost {
  return {
    now: () => Date.now(), visible: () => document.visibilityState === "visible", online: () => navigator.onLine,
    every: (callback, milliseconds) => { const timer = window.setInterval(callback, milliseconds); return () => window.clearInterval(timer); },
    onWake: callback => {
      document.addEventListener("visibilitychange", callback);
      window.addEventListener("focus", callback);
      window.addEventListener("online", callback);
      return () => { document.removeEventListener("visibilitychange", callback); window.removeEventListener("focus", callback); window.removeEventListener("online", callback); };
    },
  };
}

/** At most one request per visible minute, including focus/online events. */
export function startForegroundPolling(run: (signal: AbortSignal) => Promise<void>, host = browserHost(), intervalMs = 60000) {
  let active = true;
  let pending = false;
  let lastAttempt = -Infinity;
  const controller = new AbortController();
  const tick = async () => {
    if (!active || pending || !host.visible() || !host.online() || host.now() - lastAttempt < intervalMs) return;
    pending = true;
    lastAttempt = host.now();
    try { await run(controller.signal); }
    catch (error) { if (!controller.signal.aborted) console.error("Background status check failed", error); }
    finally { pending = false; }
  };
  const wake = () => { void tick(); };
  const stopTimer = host.every(wake, intervalMs);
  const stopWake = host.onWake(wake);
  wake();
  return () => { active = false; controller.abort(); stopTimer(); stopWake(); };
}
