"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, X, XCircle } from "lucide-react";

type ToastKind = "success" | "error" | "warning";
type ToastItem = { id: number; kind: ToastKind; message: string; leaving: boolean };

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
};

const DURATION: Record<ToastKind, number> = { success: 3500, warning: 5500, error: 6500 };
const FADE_MS = 300;
const MAX_VISIBLE = 4;

const STYLE: Record<ToastKind, { box: string; icon: React.ReactNode }> = {
  success: {
    box: "border-emerald-500/40",
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />,
  },
  error: {
    box: "border-red-500/40",
    icon: <XCircle className="h-4 w-4 shrink-0 text-red-500" />,
  },
  warning: {
    box: "border-amber-500/40",
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />,
  },
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>[]>());

  const remove = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
    timers.current.delete(id);
  }, []);

  // Fades the toast out, then drops it
  const dismiss = useCallback(
    (id: number) => {
      (timers.current.get(id) ?? []).forEach(clearTimeout);
      setItems((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
      timers.current.set(id, [setTimeout(() => remove(id), FADE_MS)]);
    },
    [remove],
  );

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      if (!message) return;
      const id = nextId.current++;
      setItems((list) => [...list.slice(-(MAX_VISIBLE - 1)), { id, kind, message, leaving: false }]);
      timers.current.set(id, [setTimeout(() => dismiss(id), DURATION[kind])]);
    },
    [dismiss],
  );

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((list) => list.forEach(clearTimeout));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (m) => push("success", m),
      error: (m) => push("error", m),
      warning: (m) => push("warning", m),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <style>{`
        @keyframes toast-in { from { opacity: 0; transform: translateY(-8px) scale(.98); } to { opacity: 1; transform: none; } }
        .toast-item { animation: toast-in .2s ease-out; transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease; }
        .toast-item[data-leaving="true"] { opacity: 0; transform: translateX(16px); }
      `}</style>
      <div aria-live="polite" className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            data-leaving={t.leaving}
            className={`toast-item pointer-events-auto flex items-start gap-2.5 rounded-lg border bg-card px-3.5 py-3 text-sm text-fg shadow-card shadow-lg ${STYLE[t.kind].box}`}
          >
            <span className="mt-0.5">{STYLE[t.kind].icon}</span>
            <p className="min-w-0 flex-1 break-words">{t.message}</p>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="shrink-0 text-muted hover:text-fg">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>.");
  return ctx;
}

/**
 * Shows a toast whenever the given error/notice/warning state is set to a message.
 * Lets a page keep its existing `setError` / `setNotice` calls.
 */
export function useToastSync(messages: { error?: string | null; notice?: string | null; warning?: string | null }) {
  const toast = useToast();
  const { error, notice, warning } = messages;
  // A kept-alive page re-runs its effects when it is shown again; remember what was already
  // toasted so the same message does not pop up a second time. Clearing the state resets it.
  const shown = useRef<{ error?: string | null; notice?: string | null; warning?: string | null }>({});
  useEffect(() => {
    if (error !== shown.current.error && error) toast.error(error);
    shown.current.error = error;
  }, [error, toast]);
  useEffect(() => {
    if (notice !== shown.current.notice && notice) toast.success(notice);
    shown.current.notice = notice;
  }, [notice, toast]);
  useEffect(() => {
    if (warning !== shown.current.warning && warning) toast.warning(warning);
    shown.current.warning = warning;
  }, [warning, toast]);
}
