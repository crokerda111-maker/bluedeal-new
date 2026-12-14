"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { WriterStatus } from "../lib/memberWrite";

type MemberState = WriterStatus & { admin?: boolean };
type Context = {
  status: MemberState | null;
  busy: boolean;
  refresh: () => void;
  mutate: (method: "POST" | "DELETE", data?: Record<string, unknown>) => Promise<boolean>;
  error: string;
};
const Session = createContext<Context | null>(null);
const changeKey = "bluedeal_member_changed";

export function notifySessionChange(loggedOut: boolean) {
  try { window.localStorage.setItem(changeKey, (loggedOut ? "logout:" : "change:") + Date.now()); }
  catch { /* Other tabs refresh on focus. */ }
}

export function MemberSession({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [status, setStatus] = useState<MemberState | null>(enabled ? null : { state: "disabled" });
  const [accessRevision, setAccessRevision] = useState(0);
  const wasAdmin = useRef<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const pending = useRef(false);

  // Remount views that may retain unmasked posts or a private inquiry after logout.
  const clearPrivateViews = useCallback(() => {
    const { pathname } = window.location;
    if (/^\/(?:admin|contact|community|it)(?:\/|$)/.test(pathname) && !pathname.endsWith("/write")) {
      setAccessRevision(value => value + 1);
    }
  }, []);

  const applySession = useCallback((next: MemberState) => {
    if (wasAdmin.current && !next.admin) clearPrivateViews();
    if (wasAdmin.current === false && next.admin && window.location.pathname === "/admin") {
      setAccessRevision(value => value + 1);
    }
    wasAdmin.current = next.admin === true;
    setStatus(next);
  }, [clearPrivateViews]);

  const refresh = useCallback(() => {
    if (!enabled || pending.current) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    fetch("/api/member", { cache: "no-store", signal: controller.signal })
      .then(res => res.ok ? res.json() as Promise<MemberState> : { state: "unavailable" } as const)
      .then(data => {
        if (!controller.signal.aborted) applySession(data);
      }).catch(() => {
        if (!controller.signal.aborted) applySession({ state: "unavailable" });
      });
  }, [enabled, applySession]);

  useEffect(() => {
    refresh();
    const resume = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) resume(); };
    const sync = (event: StorageEvent) => {
      if (event.key !== changeKey) return;
      if (event.newValue?.startsWith("logout:")) {
        wasAdmin.current = false;
        if (enabled) setStatus(null);
        clearPrivateViews();
      } else if (!enabled && window.location.pathname === "/admin") setAccessRevision(value => value + 1);
      refresh();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restored);
    return () => {
      request.current?.abort();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restored);
    };
  }, [enabled, refresh, clearPrivateViews]);

  async function mutate(method: "POST" | "DELETE", data?: Record<string, unknown>): Promise<boolean> {
    if (!enabled || pending.current) return false;
    pending.current = true;
    request.current?.abort();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/member", {
        method,
        ...(data ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {}),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "계정 정보를 처리하지 못했습니다.");
      applySession(result as MemberState);
      notifySessionChange(method === "DELETE" || data?.action === "withdraw");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "계정 정보를 처리하지 못했습니다.");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <Session.Provider key={accessRevision} value={{ status, busy, refresh, mutate, error }}>{children}</Session.Provider>;
}

export function useMemberSession(): Context {
  const session = useContext(Session);
  if (!session) throw new Error("MemberSession provider is missing.");
  return session;
}
