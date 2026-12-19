"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { AUTH_CSS, Pass } from "@/components/AuthGate";

export default function ResetPassword() {
  const supabase = getSupabase();
  const router = useRouter();
  const [ready, setReady] = useState<"wait" | "ok" | "bad">("wait");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);

  // The emailed link signs the user into a short "recovery" session; wait for it.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY") setReady("ok"); });
    const t = window.setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      setReady((r) => (r === "wait" ? (data.session ? "ok" : "bad") : r));
    }, 1500);
    return () => { sub.subscription.unsubscribe(); window.clearTimeout(t); };
  }, [supabase]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    if (password.length < 8) return setMsg({ ok: false, text: "Password must be at least 8 characters." });
    if (password !== confirm) return setMsg({ ok: false, text: "Passwords do not match." });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setBusy(false); return setMsg({ ok: false, text: error.message }); }
    await supabase.auth.signOut();
    setBusy(false); setDone(true);
    setMsg({ ok: true, text: "Password updated. Taking you to log in…" });
    window.setTimeout(() => router.replace("/?login=1"), 1800);
  }

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16, background: "#fff" }}>
      <section className="dca-card">
        <style>{AUTH_CSS}</style>
        <div className="dca-brand">DEVIL CHATS</div>
        {msg && <p className={`dca-msg ${msg.ok ? "ok" : "err"}`} role="alert">{msg.text}</p>}
        {ready === "wait" && <p className="dca-sub">Checking your reset link…</p>}
        {ready === "bad" && (
          <>
            <p className="dca-msg err">This reset link is invalid or has expired.</p>
            <button className="dca-btn" style={{ width: "100%" }} onClick={() => router.replace("/?login=1")}>BACK TO LOG IN</button>
          </>
        )}
        {ready === "ok" && !done && (
          <form className="dca-form" onSubmit={submit} noValidate>
            <p className="dca-sub">Choose a new password for your account.</p>
            <Pass id="np1" label="NEW PASSWORD" value={password} onChange={setPassword} auto="new-password" />
            <Pass id="np2" label="CONFIRM NEW PASSWORD" value={confirm} onChange={setConfirm} auto="new-password" />
            <button className="dca-btn" disabled={busy}>{busy ? "SAVING…" : "UPDATE PASSWORD"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
