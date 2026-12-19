"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";

export type AuthStatus = "loading" | "out" | "in" | "banned";

// Single source of truth for "who is signed in and are they banned". Ban state always
// comes from the server (my_status RPC), so refreshing the page can never bypass it.
export function useAuthStatus() {
  const supabase = getSupabase();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [userId, setUserId] = useState<string | null>(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  const refresh = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setUserId(null); setStatus((s) => (s === "banned" ? s : "out")); return; }
    if (session.user.is_anonymous) { await supabase.auth.signOut(); setUserId(null); setStatus("out"); return; }
    const { data, error } = await supabase.rpc("my_status");
    if (error) {
      if (error.code === "PGRST301" || /jwt/i.test(error.message)) { await supabase.auth.signOut(); setUserId(null); setStatus("out"); }
      else if (statusRef.current === "loading") setStatus("out");
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    setUserId(session.user.id);
    setStatus(row?.banned ? "banned" : "in");
  }, [supabase]);

  useEffect(() => {
    void refresh();
    const { data: sub } = supabase.auth.onAuthStateChange(() => { setTimeout(() => void refresh(), 0); });
    return () => sub.subscription.unsubscribe();
  }, [supabase, refresh]);

  // Re-check with the server: bans lock the app within 30s, unbans lift the ban screen within 15s.
  useEffect(() => {
    if (status !== "in" && status !== "banned") return;
    const t = window.setInterval(() => void refresh(), status === "banned" ? 15000 : 30000);
    return () => window.clearInterval(t);
  }, [status, refresh]);

  const markBanned = useCallback(() => setStatus("banned"), []);
  return { status, userId, markBanned };
}
