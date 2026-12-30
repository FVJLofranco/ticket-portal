"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Volume2, VolumeX } from "lucide-react";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/tickets";
import { usePolling } from "@/lib/use-polling";

export type NotificationItem = {
  TicketNo: string;
  Title: string;
  Unread: number;
  LastBy: string;
  LastAt: string;
  LastText: string;
};

type Ctx = {
  total: number;
  items: NotificationItem[];
  unread: (ticketNo: string) => number;
  refresh: () => Promise<void>;
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
};

const NotificationsContext = createContext<Ctx>({
  total: 0,
  items: [],
  unread: () => 0,
  refresh: async () => {},
  soundOn: true,
  setSoundOn: () => {},
});

export const useNotifications = () => useContext(NotificationsContext);

// ─── Sound ──────────────────────────────────────────────────────────────────
// A short two-note chime made with the Web Audio API, so there is no sound file to load.
// Browsers only allow audio after the person has interacted with the page once.
let audio: AudioContext | null = null;

function audioContext(): AudioContext | null {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audio ??= new AC();
    return audio;
  } catch {
    return null;
  }
}

function playPing() {
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const start = ctx.currentTime;
  [880, 1318.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const at = start + i * 0.13;
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.38);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.42);
  });
}

// The sound on/off choice is remembered in the browser
function subscribeSound(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("notify-sound", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("notify-sound", onChange);
  };
}
const getSound = () => {
  try {
    return localStorage.getItem("notifySound") !== "off";
  } catch {
    return true;
  }
};

// ─── Provider ───────────────────────────────────────────────────────────────
export function NotificationsProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const soundOn = useSyncExternalStore(subscribeSound, getSound, () => true);

  const setSoundOn = useCallback((on: boolean) => {
    try {
      localStorage.setItem("notifySound", on ? "on" : "off");
    } catch {
      // not remembered in private mode
    }
    window.dispatchEvent(new Event("notify-sound"));
    if (on) playPing(); // a preview of what it sounds like
  }, []);

  // Latest values for the polling callback
  const previous = useRef<Map<string, number> | null>(null);
  const pathRef = useRef(pathname);
  const soundRef = useRef(soundOn);
  useEffect(() => {
    pathRef.current = pathname;
    soundRef.current = soundOn;
  });

  // Allow the chime after the first click or key press (browser autoplay rules)
  useEffect(() => {
    const unlock = () => {
      const ctx = audioContext();
      if (ctx?.state === "suspended") void ctx.resume();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const refresh = useCallback(async () => {
    const res = await api.post("/get-notifications");
    const next: NotificationItem[] = res.data?.Items ?? [];

    // Chime when a message arrives on a ticket other than the one being read right now
    const before = previous.current;
    if (before) {
      const open = document.visibilityState === "visible" ? decodeURIComponent(pathRef.current.split("/")[2] ?? "") : "";
      const arrived = next.some((i) => i.TicketNo !== open && i.Unread > (before.get(i.TicketNo) ?? 0));
      if (arrived && soundRef.current) playPing();
    }
    previous.current = new Map(next.map((i) => [i.TicketNo, i.Unread]));
    setItems(next);
  }, []);

  // Right away, then every 10 seconds while the tab is visible
  usePolling(refresh, 10_000, enabled, true);

  const total = items.reduce((sum, i) => sum + i.Unread, 0);

  // "(3) Cloud Ticket" in the browser tab
  useEffect(() => {
    document.title = total > 0 ? `(${total}) Cloud Ticket` : "Cloud Ticket";
  }, [total, pathname]);

  const unread = useCallback((ticketNo: string) => items.find((i) => i.TicketNo === ticketNo)?.Unread ?? 0, [items]);

  return (
    <NotificationsContext.Provider value={{ total, items, unread, refresh, soundOn, setSoundOn }}>
      {children}
    </NotificationsContext.Provider>
  );
}

// ─── Bell ───────────────────────────────────────────────────────────────────
export function NotificationBell({ className = "", align = "left" }: { className?: string; align?: "left" | "right" }) {
  const { total, items, soundOn, setSoundOn } = useNotifications();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const sorted = [...items].sort((a, b) => b.LastAt.localeCompare(a.LastAt));

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={total > 0 ? `${total} unread messages` : "Notifications"}
        title="Notifications"
        className={`relative grid h-9 w-9 place-items-center rounded-lg border border-nav-line text-nav-fg transition-colors hover:border-gold ${className}`}
      >
        <Bell className="h-4 w-4" />
        {total > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white">
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className={`fixed top-16 z-50 ${align === "right" ? "right-3" : "left-3"} w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-line bg-card text-fg shadow-2xl`}>
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <h2 className="text-sm font-semibold">Notifications</h2>
              <button
                onClick={() => setSoundOn(!soundOn)}
                title={soundOn ? "Turn the message sound off" : "Turn the message sound on"}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted hover:bg-hover hover:text-fg"
              >
                {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                Sound {soundOn ? "on" : "off"}
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {sorted.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted">You are all caught up.</p>
              ) : (
                <ul>
                  {sorted.map((n) => (
                    <li key={n.TicketNo} className="border-b border-line last:border-b-0">
                      <button
                        onClick={() => {
                          setOpen(false);
                          router.push(`/tickets/${encodeURIComponent(n.TicketNo)}`);
                        }}
                        className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-hover"
                      >
                        <span className="mt-0.5 grid h-6 min-w-6 place-items-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">{n.Unread}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-medium">{n.Title}</span>
                            <span className="shrink-0 text-[11px] text-muted">{timeAgo(n.LastAt)}</span>
                          </span>
                          <span className="block truncate text-xs text-accent">#{n.TicketNo}</span>
                          <span className="block truncate text-xs text-muted">
                            <span className="font-medium text-fg">{n.LastBy}:</span> {n.LastText}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
