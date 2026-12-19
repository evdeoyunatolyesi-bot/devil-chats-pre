"use client";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type Tab = "login" | "signup" | "forgot";
type Msg = { ok: boolean; text: string } | null;
const USERNAME_RE = /^[A-Za-z0-9_.]{3,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const AUTH_CSS = `
.dca-card{width:min(440px,100%);box-sizing:border-box;margin:clamp(12px,4vh,40px) auto;padding:clamp(20px,5vw,32px);background:#fff;border:1px solid #e2e2e2;border-radius:24px;box-shadow:0 18px 50px rgba(0,0,0,.08);color:#080808}
.dca-brand{font-weight:900;letter-spacing:-.04em;font-size:28px;text-align:center;margin-bottom:16px}
.dca-sub{color:#555;font-size:14px;margin:0 0 14px;text-align:center;line-height:1.5}
.dca-tabs{display:flex;gap:4px;padding:5px;margin-bottom:16px;background:#f2f2f2;border:1px solid #dedede;border-radius:999px}
.dca-tabs button{flex:1;border:0;background:transparent;color:#555;border-radius:999px;padding:11px 8px;font-size:13px;font-weight:700;letter-spacing:.5px;cursor:pointer}
.dca-tabs button.on{background:#050505;color:#fff}
.dca-form{display:flex;flex-direction:column;gap:14px}
.dca-field label{display:block;margin-bottom:6px;font-size:12px;font-weight:800;letter-spacing:2px;color:#111}
.dca-card input{width:100%;box-sizing:border-box;padding:14px 16px;border:1px solid #cfcfcf;border-radius:14px;background:#fff;color:#080808;font-size:16px;outline:0}
.dca-card input:focus{border-color:#050505;box-shadow:0 0 0 3px rgba(0,0,0,.08)}
.dca-pass{position:relative}.dca-pass input{padding-right:74px}
.dca-eye{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:#555;font-size:12px;font-weight:800;letter-spacing:1px;padding:8px;cursor:pointer}
.dca-btn{border:1px solid #050505;background:#050505;color:#fff;border-radius:14px;padding:15px 22px;font-size:14px;font-weight:800;letter-spacing:1.5px;cursor:pointer}
.dca-btn:disabled{opacity:.55;cursor:not-allowed}
.dca-link{align-self:flex-start;border:0;background:none;padding:0;color:#555;font-size:13px;text-decoration:underline;cursor:pointer}
.dca-hint{margin:6px 0 0;font-size:12px;color:#666}.dca-hint.ok{color:#0f7a3d}.dca-hint.err{color:#c4182f}
.dca-msg{margin:0 0 14px;padding:12px 14px;border-radius:12px;font-size:14px;line-height:1.4}
.dca-msg.err{background:#fdecee;color:#9d1226;border:1px solid #f0b9c1}.dca-msg.ok{background:#e9f7ef;color:#0f6a37;border:1px solid #b8e0c8}
`;

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div className="dca-field"><label htmlFor={id}>{label}</label>{children}</div>;
}

export function Pass({ id, label, value, onChange, auto }: { id: string; label: string; value: string; onChange: (v: string) => void; auto: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field id={id} label={label}>
      <div className="dca-pass">
        <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto} maxLength={128} />
        <button type="button" className="dca-eye" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>{show ? "HIDE" : "SHOW"}</button>
      </div>
    </Field>
  );
}

export default function AuthGate({ onBanned }: { onBanned: () => void }) {
  const supabase = getSupabase();
  const [tab, setTab] = useState<Tab>("login");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [avail, setAvail] = useState<null | "checking" | boolean>(null);

  const fail = (text: string) => setMsg({ ok: false, text });
  const go = (t: Tab) => { setTab(t); setMsg(null); };

  // Live username check. The database unique index is the real guarantee; this is just friendly feedback.
  useEffect(() => {
    if (tab !== "signup" || !USERNAME_RE.test(username)) { setAvail(null); return; }
    setAvail("checking");
    let live = true;
    const t = window.setTimeout(async () => {
      const { data, error } = await supabase.rpc("username_available", { name: username });
      if (live) setAvail(error ? null : data === true);
    }, 400);
    return () => { live = false; window.clearTimeout(t); };
  }, [username, tab, supabase]);

  function authError(error: { code?: string; message: string }) {
    if (error.code === "user_banned" || /banned/i.test(error.message)) return onBanned();
    if (error.code === "email_not_confirmed") return fail("Please confirm your email first. Check your inbox.");
    fail("Incorrect email/username or password.");
  }

  async function login(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    const ident = identifier.trim();
    if (!ident || !password) return fail("Enter your email or username and your password.");
    setBusy(true);
    try {
      if (ident.includes("@")) {
        const { error } = await supabase.auth.signInWithPassword({ email: ident.toLowerCase(), password });
        if (error) authError(error);
      } else {
        const res = await fetch("/api/auth/username-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier: ident, password }) });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { if (body.error === "banned") onBanned(); else fail(body.error === "server_not_configured" ? "Username login is not set up yet. Use your email." : "Incorrect email/username or password."); return; }
        const { error } = await supabase.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
        if (error) fail("Could not start your session. Please try again.");
      }
    } catch { fail("Network problem. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  async function signup(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    const name = username.trim(), mail = email.trim().toLowerCase();
    if (!USERNAME_RE.test(name)) return fail("Username must be 3-24 characters: letters, numbers, _ or .");
    if (avail === false) return fail("That username is taken or reserved.");
    if (!EMAIL_RE.test(mail)) return fail("Enter a valid email address.");
    if (password.length < 8) return fail("Password must be at least 8 characters.");
    if (password !== confirm) return fail("Passwords do not match.");
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({ email: mail, password, options: { data: { username: name }, emailRedirectTo: window.location.origin } });
      if (error) return fail(/already|registered/i.test(error.message) ? "This email is already registered." : /database error/i.test(error.message) ? "That username is taken or not allowed." : error.message);
      if (data.user && data.user.identities?.length === 0) return fail("This email is already registered.");
      if (!data.session) { setTab("login"); setPassword(""); setConfirm(""); setMsg({ ok: true, text: "Account created. Check your email to confirm it, then log in." }); }
    } catch { fail("Network problem. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  async function forgot(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    const mail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(mail)) return fail("Enter the email address you registered with.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) return fail(/rate|seconds/i.test(error.message) ? "Please wait a minute before asking again." : "Could not send the email. Try again.");
    setMsg({ ok: true, text: "If that email is registered, a reset link is on its way. Check your inbox." });
  }

  return (
    <section className="dca-card">
      <style>{AUTH_CSS}</style>
      <div className="dca-brand">DEVIL CHATS</div>
      {tab !== "forgot" && (
        <div className="dca-tabs">
          <button type="button" className={tab === "login" ? "on" : ""} onClick={() => go("login")}>LOG IN</button>
          <button type="button" className={tab === "signup" ? "on" : ""} onClick={() => go("signup")}>SIGN UP</button>
        </div>
      )}
      {msg && <p className={`dca-msg ${msg.ok ? "ok" : "err"}`} role="alert">{msg.text}</p>}

      {tab === "login" && (
        <form className="dca-form" onSubmit={login} noValidate>
          <Field id="dca-id" label="EMAIL OR USERNAME"><input id="dca-id" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" autoCapitalize="none" maxLength={64} /></Field>
          <Pass id="dca-pw" label="PASSWORD" value={password} onChange={setPassword} auto="current-password" />
          <button type="button" className="dca-link" onClick={() => go("forgot")}>Forgot password?</button>
          <button className="dca-btn" disabled={busy}>{busy ? "LOGGING IN…" : "LOG IN"}</button>
        </form>
      )}

      {tab === "signup" && (
        <form className="dca-form" onSubmit={signup} noValidate>
          <Field id="dca-un" label="USERNAME">
            <input id="dca-un" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" maxLength={24} />
            {avail === "checking" && <p className="dca-hint">Checking…</p>}
            {avail === true && <p className="dca-hint ok">Username is available</p>}
            {avail === false && <p className="dca-hint err">Username is taken or reserved</p>}
          </Field>
          <Field id="dca-em" label="EMAIL"><input id="dca-em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" maxLength={254} /></Field>
          <Pass id="dca-pw1" label="PASSWORD" value={password} onChange={setPassword} auto="new-password" />
          <Pass id="dca-pw2" label="CONFIRM PASSWORD" value={confirm} onChange={setConfirm} auto="new-password" />
          <button className="dca-btn" disabled={busy}>{busy ? "CREATING…" : "CREATE ACCOUNT"}</button>
        </form>
      )}

      {tab === "forgot" && (
        <form className="dca-form" onSubmit={forgot} noValidate>
          <p className="dca-sub">Enter your registered email and we will send you a reset link.</p>
          <Field id="dca-fe" label="EMAIL"><input id="dca-fe" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" maxLength={254} /></Field>
          <button className="dca-btn" disabled={busy}>{busy ? "SENDING…" : "SEND RESET LINK"}</button>
          <button type="button" className="dca-link" onClick={() => go("login")}>Back to log in</button>
        </form>
      )}
    </section>
  );
}
