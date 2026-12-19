"use client";
import { FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type Chat = { conv_id: string; conv_kind: string; other_id: string; other_username: string; other_display_name: string; other_avatar: string | null; other_is_admin: boolean; other_is_verified: boolean; last_kind: string | null; last_body: string | null; last_sender: string | null; last_at: string; last_delivered: string | null; last_read: string | null; unread: number };
type Msg = { id: string; sender_id: string; kind: string; body: string | null; created_at: string; delivered_at: string | null; read_at: string | null; deleted_at: string | null };
type Person = { id: string; username: string; display_name: string; avatar_url: string | null };
type Req = { id: string; sender_id: string; receiver_id: string; sender: Person; receiver: Person };
type Act = PromiseLike<{ error: { message: string } | null }>;

const CSS = `
.dcc{display:grid;grid-template-columns:1fr;gap:12px;width:min(1000px,100%);margin:12px auto;color:#080808}
.dcc-side,.dcc-main{display:flex;flex-direction:column;height:min(78dvh,720px);background:#fff;border:1px solid #e2e2e2;border-radius:24px;box-shadow:0 18px 50px rgba(0,0,0,.08);overflow:hidden}
.dcc.open .dcc-side,.dcc:not(.open) .dcc-main{display:none}
@media(min-width:860px){.dcc{grid-template-columns:340px 1fr}.dcc.open .dcc-side,.dcc:not(.open) .dcc-main{display:flex}}
.dcc-tabs{display:flex;gap:4px;margin:12px;padding:5px;background:#f2f2f2;border:1px solid #dedede;border-radius:999px}
.dcc-tabs button,.dcc-sub button{flex:1;border:0;background:transparent;color:#555;border-radius:999px;padding:10px 6px;font-size:12px;font-weight:800;letter-spacing:.5px;cursor:pointer}
.dcc-tabs button.on,.dcc-sub button.on{background:#050505;color:#fff}
.dcc-sub{display:flex;gap:4px;margin:0 12px 8px}
.dcc-search{margin:0 12px 8px;width:calc(100% - 24px);box-sizing:border-box;padding:12px 14px;border:1px solid #cfcfcf;border-radius:14px;font-size:16px;background:#fff;color:#080808}
.dcc-scroll{flex:1;overflow-y:auto}
.dcc-note,.dcc-empty{margin:24px;text-align:center;color:#777;font-size:14px}
.dcc-empty{margin:auto}
.dcc-row{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;padding:12px 14px;border:0;border-bottom:1px solid #f0f0f0;background:transparent;text-align:left;cursor:pointer;color:inherit}
.dcc-row.sel,.dcc-row:hover{background:#f6f6f6}
.dcc-av{flex:none;display:grid;place-items:center;border-radius:50%;background:#050505;color:#fff;font-weight:800;overflow:hidden}
.dcc-av img{width:100%;height:100%;object-fit:cover}
.dcc-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.dcc-top,.dcc-bot{display:flex;justify-content:space-between;align-items:center;gap:8px}
.dcc-top b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcc-top time{font-size:11px;color:#888;flex:none}
.dcc-badge{margin-left:6px;padding:2px 6px;border-radius:999px;background:#050505;color:#fff;font-size:9px;font-style:normal;letter-spacing:1px;vertical-align:middle}
.dcc-prev{font-size:13px;color:#666;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcc-unread{flex:none;min-width:20px;padding:2px 6px;border-radius:999px;background:#050505;color:#fff;font-size:11px;font-style:normal;font-weight:800;text-align:center}
.dcc-act{flex:none;border:1px solid #050505;background:#050505;color:#fff;border-radius:999px;padding:8px 12px;font-size:12px;font-weight:800;cursor:pointer}
.dcc-act.alt{background:#fff;color:#050505}
.dcc-head{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid #eee}
.dcc-back{border:0;background:none;font-size:22px;cursor:pointer;padding:0 6px}
@media(min-width:860px){.dcc-back{display:none}}
.dcc-msgs{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:14px;background:#fafafa}
.dcc-bub{max-width:78%;padding:9px 12px;border-radius:16px;font-size:15px;line-height:1.4;word-break:break-word}
.dcc-bub.me{align-self:flex-end;background:#050505;color:#fff;border-bottom-right-radius:4px}
.dcc-bub.them{align-self:flex-start;background:#fff;border:1px solid #e4e4e4;border-bottom-left-radius:4px}
.dcc-foot{display:block;margin-top:3px;font-size:10px;opacity:.7;text-align:right}
.dcc-foot b{font-weight:400}.dcc-foot b.rd{font-weight:900;opacity:1}
.dcc-foot button{border:0;background:none;color:inherit;margin-left:8px;cursor:pointer;font-size:10px}
.dcc-form{display:flex;gap:8px;padding:12px;border-top:1px solid #eee}
.dcc-form input{flex:1;min-width:0;padding:13px 16px;border:1px solid #cfcfcf;border-radius:999px;font-size:16px;background:#fff;color:#080808}
.dcc-form button{flex:none;border:0;background:#050505;color:#fff;border-radius:999px;padding:0 20px;font-weight:800;cursor:pointer}
.dcc-err{margin:0;padding:6px 14px;font-size:13px;color:#9d1226}
`;

const fmt = (iso: string) => {
  const d = new Date(iso);
  return new Date().toDateString() === d.toDateString() ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString([], { day: "numeric", month: "short" });
};
const preview = (c: Chat) => (c.last_kind === null ? "Say hello" : c.last_kind === "image" ? "Photo" : c.last_kind === "voice" ? "Voice message" : c.last_body ?? "Message deleted");

function Avatar({ name, url, size = 44 }: { name: string; url: string | null; size?: number }) {
  return <span className="dcc-av" style={{ width: size, height: size, fontSize: size * 0.4 }}>{url ? <img src={url} alt="" /> : name.slice(0, 1).toUpperCase()}</span>;
}

function Conversation({ chat, userId, onBack }: { chat: Chat; userId: string; onBack: () => void }) {
  const supabase = getSupabase();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("chat_messages").select("id,sender_id,kind,body,created_at,delivered_at,read_at,deleted_at")
      .eq("conversation_id", chat.conv_id).order("created_at", { ascending: false }).limit(60);
    setMsgs(((data as Msg[] | null) ?? []).reverse());
    void supabase.rpc("mark_read", { conv: chat.conv_id });
  }, [supabase, chat.conv_id]);

  useEffect(() => {
    void load();
    const ch = supabase.channel(`dc-conv-${chat.conv_id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${chat.conv_id}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [supabase, chat.conv_id, load]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText(""); setErr("");
    const { error } = await supabase.from("chat_messages").insert({ conversation_id: chat.conv_id, sender_id: userId, kind: "text", body });
    if (error) { setText(body); setErr(/row-level security/i.test(error.message) ? "You cannot message this user right now." : "Could not send. Try again."); return; }
    void load();
  }
  async function del(id: string) { await supabase.rpc("delete_message", { msg: id }); void load(); }

  return (
    <>
      <div className="dcc-head">
        <button className="dcc-back" onClick={onBack} aria-label="Back to chats">←</button>
        <Avatar name={chat.other_display_name} url={chat.other_avatar} size={40} />
        <b>{chat.other_display_name}{chat.other_is_verified && <i className="dcc-badge">OFFICIAL</i>}</b>
      </div>
      <div className="dcc-msgs">
        {msgs.length === 0 && <p className="dcc-empty">No messages yet. Say hello.</p>}
        {msgs.map((m) => {
          const mine = m.sender_id === userId;
          return (
            <div key={m.id} className={`dcc-bub ${mine ? "me" : "them"}`}>
              {m.deleted_at ? <i>Message deleted</i> : m.kind === "text" ? m.body : <i>{m.kind === "image" ? "Photo" : "Voice message"}</i>}
              <span className="dcc-foot">{fmt(m.created_at)}
                {mine && <b className={m.read_at ? "rd" : ""}> {m.read_at || m.delivered_at ? "✓✓" : "✓"}</b>}
                {mine && !m.deleted_at && <button onClick={() => void del(m.id)} aria-label="Delete message">✕</button>}
              </span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {err && <p className="dcc-err" role="alert">{err}</p>}
      <form className="dcc-form" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" maxLength={4000} autoComplete="off" />
        <button disabled={!text.trim()}>SEND</button>
      </form>
    </>
  );
}

function Row({ p, children }: { p: Person; children: ReactNode }) {
  return (
    <div className="dcc-row" style={{ cursor: "default" }}>
      <Avatar name={p.display_name} url={p.avatar_url} />
      <span className="dcc-meta"><b>{p.display_name}</b><span className="dcc-prev">@{p.username}</span></span>
      {children}
    </div>
  );
}

function Friends({ userId, onMessage }: { userId: string; onMessage: (id: string) => void }) {
  const supabase = getSupabase();
  const [sub, setSub] = useState<"all" | "incoming" | "sent">("all");
  const [friends, setFriends] = useState<Person[]>([]);
  const [reqs, setReqs] = useState<Req[]>([]);
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<Person[]>([]);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const P = "id,username,display_name,avatar_url";
    const [f, r] = await Promise.all([
      supabase.from("friendships").select(`user_a,user_b,a:profiles!friendships_user_a_fkey(${P}),b:profiles!friendships_user_b_fkey(${P})`),
      supabase.from("friend_requests").select(`id,sender_id,receiver_id,sender:profiles!friend_requests_sender_id_fkey(${P}),receiver:profiles!friend_requests_receiver_id_fkey(${P})`),
    ]);
    type FRow = { user_a: string; a: Person; b: Person };
    setFriends(((f.data ?? []) as unknown as FRow[]).map((x) => (x.user_a === userId ? x.b : x.a)));
    setReqs((r.data ?? []) as unknown as Req[]);
  }, [supabase, userId]);

  useEffect(() => {
    void load();
    const ch = supabase.channel(`dc-friends-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "friend_requests" }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "friendships" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [supabase, userId, load]);

  useEffect(() => {
    if (term.trim().length < 2) { setFound([]); return; }
    const t = window.setTimeout(async () => {
      const { data } = await supabase.rpc("search_users", { q: term });
      setFound((data as Person[] | null) ?? []);
    }, 350);
    return () => window.clearTimeout(t);
  }, [term, supabase]);

  async function act(p: Act, ok = "") { const { error } = await p; setNote(error ? error.message : ok); void load(); }
  const incoming = reqs.filter((r) => r.receiver_id === userId);
  const sent = reqs.filter((r) => r.sender_id === userId);
  const cancel = (id: string) => act(supabase.from("friend_requests").delete().eq("id", id));
  const accept = (id: string) => act(supabase.rpc("accept_friend_request", { req: id }), "You are now friends.");

  return (
    <>
      <input className="dcc-search" placeholder="Search people by username" value={term} onChange={(e) => setTerm(e.target.value)} autoCapitalize="none" />
      {note && <p className="dcc-err" role="status">{note}</p>}
      <div className="dcc-scroll">
        {term.trim().length >= 2 ? (
          <>
            {found.length === 0 && <p className="dcc-note">No users found.</p>}
            {found.map((p) => {
              const out = sent.find((r) => r.receiver_id === p.id);
              const inc = incoming.find((r) => r.sender_id === p.id);
              return (
                <Row key={p.id} p={p}>
                  {friends.some((f) => f.id === p.id) ? <span className="dcc-prev">Friends</span>
                    : out ? <button className="dcc-act alt" onClick={() => void cancel(out.id)}>CANCEL</button>
                    : inc ? <button className="dcc-act" onClick={() => void accept(inc.id)}>ACCEPT</button>
                    : <button className="dcc-act" onClick={() => void act(supabase.rpc("send_friend_request", { target: p.id }), "Request sent.")}>ADD</button>}
                </Row>
              );
            })}
          </>
        ) : (
          <>
            <div className="dcc-sub">
              <button className={sub === "all" ? "on" : ""} onClick={() => setSub("all")}>FRIENDS {friends.length}</button>
              <button className={sub === "incoming" ? "on" : ""} onClick={() => setSub("incoming")}>REQUESTS {incoming.length}</button>
              <button className={sub === "sent" ? "on" : ""} onClick={() => setSub("sent")}>SENT {sent.length}</button>
            </div>
            {sub === "all" && (friends.length === 0 ? <p className="dcc-note">No friends yet. Search a username above.</p> : friends.map((p) => (
              <Row key={p.id} p={p}>
                <button className="dcc-act" onClick={() => onMessage(p.id)}>MESSAGE</button>
                <button className="dcc-act alt" onClick={() => { if (window.confirm(`Remove ${p.display_name}?`)) void act(supabase.rpc("remove_friend", { other: p.id })); }}>REMOVE</button>
              </Row>
            )))}
            {sub === "incoming" && (incoming.length === 0 ? <p className="dcc-note">No incoming requests.</p> : incoming.map((r) => (
              <Row key={r.id} p={r.sender}>
                <button className="dcc-act" onClick={() => void accept(r.id)}>ACCEPT</button>
                <button className="dcc-act alt" onClick={() => void cancel(r.id)}>REJECT</button>
              </Row>
            )))}
            {sub === "sent" && (sent.length === 0 ? <p className="dcc-note">No sent requests.</p> : sent.map((r) => (
              <Row key={r.id} p={r.receiver}><button className="dcc-act alt" onClick={() => void cancel(r.id)}>CANCEL</button></Row>
            )))}
          </>
        )}
      </div>
    </>
  );
}

export default function ChatApp({ userId }: { userId: string }) {
  const supabase = getSupabase();
  const [tab, setTab] = useState<"chats" | "friends">("chats");
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const loadChats = useCallback(async () => {
    const { data } = await supabase.rpc("get_chat_list");
    const list = ((data as Chat[] | null) ?? []).map((c) => ({ ...c, unread: Number(c.unread) }));
    setChats(list);
    list.forEach((c) => { if (c.unread > 0) void supabase.rpc("mark_delivered", { conv: c.conv_id }); });
    return list;
  }, [supabase]);

  useEffect(() => {
    void loadChats();
    let t: number | undefined;
    const ch = supabase.channel(`dc-chats-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, () => { window.clearTimeout(t); t = window.setTimeout(() => void loadChats(), 250); })
      .subscribe();
    return () => { window.clearTimeout(t); void supabase.removeChannel(ch); };
  }, [supabase, userId, loadChats]);

  const open = chats?.find((c) => c.conv_id === openId) ?? null;
  const needle = q.trim().toLowerCase();
  const shown = (chats ?? []).filter((c) => `${c.other_display_name} ${c.other_username}`.toLowerCase().includes(needle));
  async function openWith(id: string) {
    const c = (await loadChats()).find((x) => x.other_id === id);
    if (c) { setOpenId(c.conv_id); setTab("chats"); }
  }

  return (
    <div className={`dcc ${open ? "open" : ""}`}>
      <style>{CSS}</style>
      <aside className="dcc-side">
        <div className="dcc-tabs">
          <button className={tab === "chats" ? "on" : ""} onClick={() => setTab("chats")}>CHATS</button>
          <button className={tab === "friends" ? "on" : ""} onClick={() => setTab("friends")}>FRIENDS</button>
        </div>
        {tab === "chats" ? (
          <>
            <input className="dcc-search" placeholder="Search chats" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="dcc-scroll">
              {chats === null && <p className="dcc-note">Loading…</p>}
              {chats !== null && shown.length === 0 && <p className="dcc-note">No chats found.</p>}
              {shown.map((c) => (
                <button key={c.conv_id} className={`dcc-row ${c.conv_id === openId ? "sel" : ""}`} onClick={() => setOpenId(c.conv_id)}>
                  <Avatar name={c.other_display_name} url={c.other_avatar} />
                  <span className="dcc-meta">
                    <span className="dcc-top"><b>{c.other_display_name}{c.other_is_verified && <i className="dcc-badge">OFFICIAL</i>}</b><time>{fmt(c.last_at)}</time></span>
                    <span className="dcc-bot"><span className="dcc-prev">{c.last_sender === userId && "You: "}{preview(c)}</span>{c.unread > 0 && <em className="dcc-unread">{c.unread}</em>}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : <Friends userId={userId} onMessage={(id) => void openWith(id)} />}
      </aside>
      <section className="dcc-main">
        {open ? <Conversation key={open.conv_id} chat={open} userId={userId} onBack={() => setOpenId(null)} /> : <p className="dcc-empty">Select a chat to start messaging</p>}
      </section>
    </div>
  );
}
