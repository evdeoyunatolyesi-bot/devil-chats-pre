"use client";

import { Component, FormEvent, ReactNode, useEffect, useMemo, useRef, useState, Suspense } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import * as THREE from "three";
import { getSupabase } from "@/lib/supabase";
import AuthGate from "@/components/AuthGate";
import BanScreen from "@/components/BanScreen";
import { useAuthStatus } from "@/lib/useAuthStatus";

type Message = { id: string; match_id?: string; room_id?: string; sender_id: string; body: string; created_at: string };
type Match = { id: string; user_a: string; user_b: string; status: string };
type Room = { room_id: string; room_code: string; room_name: string };
type Presence = { user_id: string; anon_name: string; last_seen: string };
type VoiceSignal = { id: string; chat_key: string; sender_id: string; target_id: string; signal_type: string; payload: any };

const FEATURES: [string, string, string][] = [
  ["01", "Anonymous Random Chat", "Meet new people without sharing your personal identity."],
  ["02", "Public & Private Rooms", "Find a random chat partner or create a password-protected room."],
  ["03", "Real-time Messages", "Send messages instantly while you are connected."],
  ["04", "Voice Messages & Calls", "Send voice messages or start a live one-to-one voice call."],
  ["05", "Online Presence", "See people who are currently online."],
  ["06", "Custom Chat Name", "Choose a nickname to represent you in conversations."],
];

function Svg({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return <svg className="dc-ico" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}
const IconHome = () => <Svg><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/></Svg>;
const IconFeatures = () => <Svg><rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/></Svg>;
const IconAbout = () => <Svg><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6v.01"/></Svg>;
const IconMail = () => <Svg><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7.5 8 5.5 8-5.5"/></Svg>;
const IconChat = () => <Svg size={20}><path d="M20.5 11.5c0 4-3.8 7-8.5 7-1.1 0-2.2-.2-3.2-.5L4 19.5l1.4-3.6C4.2 14.8 3.5 13.2 3.5 11.5c0-4 3.8-7 8.5-7s8.5 3 8.5 7Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></Svg>;
const IconArrow = () => <Svg size={18}><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></Svg>;
const FEATURE_ICONS: ReactNode[] = [
  <Svg size={22} key="a"><path d="M3 3l18 18"/><path d="M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a14 14 0 0 1-2.6 3.3M6.5 7.6A14.6 14.6 0 0 0 2.5 12c1 2 4.5 6 9.5 6 1.5 0 2.8-.4 4-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></Svg>,
  <Svg size={22} key="b"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></Svg>,
  <Svg size={22} key="c"><path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z"/></Svg>,
  <Svg size={22} key="d"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/></Svg>,
  <Svg size={22} key="e"><circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5c.6-3 3-4.8 6-4.8s5.4 1.8 6 4.8"/><path d="M16 5.6a3.2 3.2 0 0 1 0 5.8"/><path d="M18 14.9c1.6.6 2.8 2 3.2 4.6"/></Svg>,
  <Svg size={22} key="f"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z"/><path d="M14.5 6.5l3 3"/></Svg>,
];

class SafeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error("3D scene failed:", err); }
  render() { return this.state.failed ? null : this.props.children; }
}

function ChromeSculpture() {
  const group = useRef<THREE.Group>(null);
  const drops = useRef<THREE.Group>(null);
  const viewport = useThree((st) => st.viewport);
  const fit = Math.min(1, viewport.width / 3.9, viewport.height / 3.7);
  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.16;
      group.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.22) * 0.08;
      group.current.position.y = Math.sin(state.clock.elapsedTime * 0.7) * 0.07;
    }
    if (drops.current) {
      drops.current.rotation.y -= delta * 0.035;
      drops.current.children.forEach((child, i) => {
        child.position.y += Math.sin(state.clock.elapsedTime * 0.8 + i) * delta * 0.025;
      });
    }
  });
  const chrome = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#d9dce2", metalness: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }), []);
  const darkChrome = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#454851", metalness: 1, roughness: 0.16, clearcoat: 1 }), []);
  const positions: [number, number, number][] = [[-1.45,.9,.2],[-1.1,-.8,.7],[1.45,.9,-.2],[1.55,-.65,.3],[.5,1.35,.4],[-.4,1.45,-.3],[.9,-1.25,.2],[-1.55,.05,-.3],[.15,-1.45,.5],[1.25,.1,-.7]];
  return <>
    <group ref={group} scale={0.92 * fit}>
      <mesh material={chrome} rotation={[0.35,0.2,0.4]}><torusKnotGeometry args={[0.78,0.19,240,32,2,3]} /></mesh>
      <mesh material={darkChrome} rotation={[1.15,0.4,-0.5]} scale={[1.04,1.04,1.04]}><torusKnotGeometry args={[0.63,0.105,220,24,3,5]} /></mesh>
      <mesh material={chrome} rotation={[0.2,1.1,0.9]} scale={[0.78,0.78,0.78]}><torusGeometry args={[1.18,0.035,16,180]} /></mesh>
      <mesh material={darkChrome} rotation={[1.05,0.2,0.15]} scale={[0.88,0.88,0.88]}><torusGeometry args={[1.18,0.022,12,180]} /></mesh>
    </group>
    <group ref={drops} scale={fit}>
      {positions.map((pos, i) => <mesh key={i} position={pos} scale={i % 3 === 0 ? 0.095 : 0.055} material={chrome}><sphereGeometry args={[1,32,32]} /></mesh>)}
    </group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-1.65 * fit,0]} scale={fit}><circleGeometry args={[1.65,64]} /><meshBasicMaterial color="#aeb2ba" transparent opacity={0.12} /></mesh>
  </>;
}

function SlideToStart({ onOpen }: { onOpen: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLButtonElement>(null);
  const st = useRef({ drag: false, off: 0, x: 0, max: 0, done: false, touched: false });
  const timers = useRef<number[]>([]);
  const [done, setDone] = useState(false);

  const paint = (x: number, snap = false) => {
    const k = knob.current, t = track.current;
    if (!k || !t) return;
    st.current.x = x;
    k.style.transition = snap ? "transform .45s cubic-bezier(.22,1,.36,1)" : "none";
    k.style.transform = `translate3d(${x}px,0,0)`;
    t.style.setProperty("--p", String(st.current.max ? x / st.current.max : 0));
  };
  const measure = () => {
    const k = knob.current, t = track.current;
    if (k && t) st.current.max = Math.max(0, t.clientWidth - k.offsetWidth - 16);
  };
  const finish = () => {
    if (st.current.done) return;
    st.current.done = true;
    measure();
    paint(st.current.max, true);
    setDone(true);
    try { navigator.vibrate?.(18); } catch {}
    timers.current.push(window.setTimeout(onOpen, 650));
  };
  const nudge = () => {
    measure();
    paint(Math.min(34, st.current.max * 0.3), true);
    timers.current.push(window.setTimeout(() => { if (!st.current.drag && !st.current.done) paint(0, true); }, 320));
  };
  useEffect(() => {
    const t = window.setTimeout(() => { if (!st.current.touched) nudge(); }, 1800);
    timers.current.push(t);
    return () => timers.current.forEach((id) => window.clearTimeout(id));
  }, []);

  return (
    <div ref={track} className={`dc-slide ${done ? "is-done" : ""}`}>
      <span className="dc-slide-fill" aria-hidden="true" />
      <span className="dc-slide-label" aria-hidden="true"><b>Start Chatting</b><em className="dc-slide-sub">SCROLL TO OPEN ›››</em></span>
      <span className="dc-slide-end" aria-hidden="true"><IconArrow /></span>
      <span className="dc-slide-done" aria-hidden="true">Opening…</span>
      <button
        ref={knob}
        type="button"
        className="dc-slide-knob"
        aria-label="Slide right to start chatting"
        onPointerDown={(e) => {
          if (st.current.done) return;
          st.current.touched = true;
          measure();
          st.current.drag = true;
          st.current.off = e.clientX - st.current.x;
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.style.cursor = "grabbing";
        }}
        onPointerMove={(e) => {
          if (!st.current.drag) return;
          paint(Math.min(st.current.max, Math.max(0, e.clientX - st.current.off)));
        }}
        onPointerUp={(e) => {
          if (!st.current.drag) return;
          st.current.drag = false;
          e.currentTarget.style.cursor = "grab";
          if (st.current.max && st.current.x >= st.current.max * 0.82) finish();
          else if (st.current.x < 6) nudge();
          else paint(0, true);
        }}
        onPointerCancel={() => { st.current.drag = false; if (!st.current.done) paint(0, true); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") { e.preventDefault(); finish(); } }}
      ><IconChat /></button>
    </div>
  );
}

export default function Home() {
  const [userId, setUserId] = useState("");
  const [view, setView] = useState<"home" | "chat">("home");
  const [mode, setMode] = useState<"random" | "private">("random");
  const [match, setMatch] = useState<Match | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("Ready when you are.");
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [roomPassword, setRoomPassword] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [joinPassword, setJoinPassword] = useState("");
  const [presenceList, setPresenceList] = useState<Presence[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [nameStatus, setNameStatus] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const [recording, setRecording] = useState(false);
  const [voiceUrls, setVoiceUrls] = useState<Record<string, string>>({});
  const [callState, setCallState] = useState<"idle" | "calling" | "ringing" | "connected">("idle");
  const [incomingOffer, setIncomingOffer] = useState<VoiceSignal | null>(null);
  const [callPeerName, setCallPeerName] = useState("");
  const [micMuted, setMicMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [callSeconds, setCallSeconds] = useState(0);
  const callStartedAtRef = useRef<number | null>(null);
  const callStateRef = useRef(callState);
  callStateRef.current = callState;
  const pollRef = useRef<number | null>(null);
  const featuresRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLElement>(null);
  const [staticFeatures, setStaticFeatures] = useState(false);
  const artRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLElement>(null);
  const [artVisible, setArtVisible] = useState(true);
  const supabase = getSupabase();

  const auth = useAuthStatus();
  useEffect(() => { setUserId(auth.status === "in" && auth.userId ? auth.userId : ""); }, [auth.status, auth.userId]);
  useEffect(() => { if (new URLSearchParams(window.location.search).get("login")) setView("chat"); }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages]);

  // Load the saved display name for this anonymous account.
  useEffect(() => {
    if (!userId) return;
    let active = true;
    (async () => {
      const { data } = await supabase.from("user_presence").select("anon_name").eq("user_id", userId).maybeSingle();
      const savedName = data?.anon_name || `Guest-${userId.slice(0, 4).toUpperCase()}`;
      if (active) { setDisplayName(savedName); setNameDraft(savedName); }
    })();
    return () => { active = false; };
  }, [userId, supabase]);

  // Save the chosen name and refresh the public presence list every 30 seconds.
  useEffect(() => {
    if (!userId || !displayName) return;
    let active = true;
    const updatePresence = async () => {
      await supabase.from("user_presence").upsert({
        user_id: userId, anon_name: displayName, last_seen: new Date().toISOString()
      }, { onConflict: "user_id" });
      const { data } = await supabase.from("user_presence")
        .select("user_id, anon_name, last_seen")
        .order("last_seen", { ascending: false })
        .limit(30);
      if (active && data) setPresenceList(data as Presence[]);
    };
    void updatePresence();
    const timer = window.setInterval(() => { void updatePresence(); }, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userId, displayName, supabase]);

  async function saveDisplayName(e: FormEvent) {
    e.preventDefault();
    const clean = nameDraft.trim().replace(/\s+/g, " ");
    if (!clean || clean.length > 24) {
      setNameStatus("Name must be 1–24 characters.");
      return;
    }
    if (!userId) {
      setNameStatus("Please wait: your anonymous session is still starting.");
      return;
    }

    setNameStatus("Saving name…");
    const { error } = await supabase.from("user_presence").upsert({
      user_id: userId,
      anon_name: clean,
      last_seen: new Date().toISOString(),
    }, { onConflict: "user_id" });

    if (error) {
      console.error("Could not save chat name:", error);
      setNameStatus(`Could not save name: ${error.message}. Check that supabase/schema.sql was run.`);
      return;
    }

    setDisplayName(clean);
    setNameDraft(clean);
    setNameStatus("Name saved successfully!");
    const { data } = await supabase
      .from("user_presence")
      .select("user_id, anon_name, last_seen")
      .order("last_seen", { ascending: false })
      .limit(30);
    if (data) setPresenceList(data as Presence[]);
  }


  useEffect(() => {
    if (!match) return;
    const channel = supabase.channel(`match-${match.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${match.id}` },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) => prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]);
        }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [match?.id, supabase]);

  useEffect(() => {
    if (!room) return;
    const channel = supabase.channel(`private-room-${room.room_id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_messages", filter: `room_id=eq.${room.room_id}` },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) => prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]);
        }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [room?.room_id, supabase]);

  const chatKey = match ? `match:${match.id}` : room ? `room:${room.room_id}` : "";

  function closeVoiceCall() {
    peerRef.current?.close();
    peerRef.current = null;
    pendingIceRef.current = [];
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setCallState("idle");
    setMicMuted(false);
    setCallSeconds(0);
    callStartedAtRef.current = null;
    setIncomingOffer(null);
    setCallPeerName("");
  }

  async function getVoiceTargets() {
    if (match) return [match.user_a === userId ? match.user_b : match.user_a];
    if (room) {
      const { data } = await supabase.from("private_room_members").select("user_id").eq("room_id", room.room_id).neq("user_id", userId).limit(1);
      return (data || []).map((row: any) => row.user_id as string);
    }
    return [];
  }

  async function sendVoiceSignal(targetId: string, signalType: string, payload: any = {}) {
    if (!chatKey || !userId) return;
    const { error } = await supabase.from("voice_signals").insert({
      chat_key: chatKey, sender_id: userId, target_id: targetId, signal_type: signalType, payload
    });
    if (error) setStatus(`Voice connection error: ${error.message}`);
  }

  async function makePeerConnection(targetId: string) {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    peerRef.current = pc;
    pc.onicecandidate = event => { if (event.candidate) void sendVoiceSignal(targetId, "ice", event.candidate.toJSON()); };
    pc.ontrack = event => { if (remoteAudioRef.current) remoteAudioRef.current.srcObject = event.streams[0]; };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") { setCallState("connected"); if (!callStartedAtRef.current) callStartedAtRef.current = Date.now(); }
      if (["failed", "closed"].includes(pc.connectionState)) closeVoiceCall();
    };
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    localStreamRef.current = stream;
    stream.getTracks().forEach(track => pc.addTrack(track, stream));
    return pc;
  }

  async function startVoiceCall() {
    if (!chatKey || callState !== "idle") return;
    try {
      const targets = await getVoiceTargets();
      const target = targets[0];
      if (!target) { setStatus("No other room member is available for a call."); return; }
      const person = presenceList.find(p => p.user_id === target);
      setCallPeerName(person?.anon_name || "CHAT MEMBER");
      setCallState("calling");
      const pc = await makePeerConnection(target);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendVoiceSignal(target, "offer", offer);
      setStatus("Calling… keep this chat open.");
    } catch (error) {
      closeVoiceCall();
      setStatus(error instanceof Error ? error.message : "Microphone access failed. Allow microphone permission.");
    }
  }

  async function acceptVoiceCall() {
    if (!incomingOffer) return;
    try {
      const offerSignal = incomingOffer;
      const pc = await makePeerConnection(offerSignal.sender_id);
      await pc.setRemoteDescription(new RTCSessionDescription(offerSignal.payload));
      for (const candidate of pendingIceRef.current.splice(0)) {
        try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch { /* stale ICE candidate */ }
      }
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendVoiceSignal(offerSignal.sender_id, "answer", answer);
      setCallPeerName(presenceList.find(p => p.user_id === offerSignal.sender_id)?.anon_name || "CHAT MEMBER");
      setIncomingOffer(null);
      setCallState("connected");
      callStartedAtRef.current = Date.now();
    } catch (error) {
      closeVoiceCall();
      setStatus(error instanceof Error ? error.message : "Could not accept the call.");
    }
  }

  function toggleMicrophone() {
    const next = !micMuted;
    localStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setMicMuted(next);
  }

  function toggleSpeaker() {
    const next = !speakerOn;
    setSpeakerOn(next);
    // Browsers do not expose a universal Android earpiece/loudspeaker switch.
    // Keep remote audio at normal playback volume; the phone/browser controls its route.
    if (remoteAudioRef.current) remoteAudioRef.current.volume = next ? 1 : 0.7;
  }

  useEffect(() => {
    if (callState !== "connected" || !callStartedAtRef.current) return;
    const update = () => setCallSeconds(Math.floor((Date.now() - (callStartedAtRef.current || Date.now())) / 1000));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  function formatCallTime(total: number) {
    const mins = Math.floor(total / 60).toString().padStart(2, "0");
    const secs = (total % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  }

  async function hangUp() {
    const targets = await getVoiceTargets();
    if (targets[0]) await sendVoiceSignal(targets[0], "hangup", {});
    closeVoiceCall();
  }

  async function startRecording() {
    if (!chatKey || recording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorderRef.current = recorder;
      recordedChunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data.size) recordedChunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (!blob.size) return;
        if (blob.size > 8 * 1024 * 1024) { setStatus("Voice message is too large (8 MB max)."); return; }
        const conversationId = chatKey.split(":")[1];
        const extension = blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm";
        const path = `${conversationId}/${userId}-${Date.now()}.${extension}`;
        const contentType = blob.type.split(";")[0] || "audio/webm";
        const { error: uploadError } = await supabase.storage.from("voice-messages").upload(path, blob, { contentType, upsert: false });
        if (uploadError) { setStatus(`Voice upload failed: ${uploadError.message}`); return; }
        const body = `__VOICE__:${path}`;
        const query = room
          ? supabase.from("room_messages").insert({ room_id: room.room_id, sender_id: userId, body })
          : supabase.from("messages").insert({ match_id: match!.id, sender_id: userId, body });
        const { error } = await query;
        if (error) setStatus("Voice message could not be sent.");
      };
      recorder.start();
      setRecording(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Allow microphone access to record a voice message.");
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    setRecording(false);
  }

  // Resolve private voice-message files into short-lived playback URLs.
  useEffect(() => {
    const pending = messages.filter(m => m.body.startsWith("__VOICE__:") && !voiceUrls[m.id]);
    if (!pending.length) return;
    let active = true;
    (async () => {
      const entries = await Promise.all(pending.map(async m => {
        const path = m.body.slice("__VOICE__:".length);
        const { data } = await supabase.storage.from("voice-messages").createSignedUrl(path, 60 * 60);
        return data?.signedUrl ? [m.id, data.signedUrl] as const : null;
      }));
      if (active) setVoiceUrls(prev => ({ ...prev, ...Object.fromEntries(entries.filter(Boolean) as [string, string][]) }));
    })();
    return () => { active = false; };
  }, [messages, voiceUrls, supabase]);

  // Listen for WebRTC call setup, answers, and ICE candidates addressed to this user.
  useEffect(() => {
    if (!chatKey || !userId) return;
    const channel = supabase.channel(`voice-${chatKey}-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "voice_signals", filter: `target_id=eq.${userId}` }, async payload => {
        const signal = payload.new as VoiceSignal;
        if (signal.chat_key !== chatKey) return;
        if (signal.signal_type === "offer") {
          if (callStateRef.current === "idle") setIncomingOffer(signal);
        } else if (signal.signal_type === "answer" && peerRef.current) {
          try {
            await peerRef.current.setRemoteDescription(new RTCSessionDescription(signal.payload));
            for (const candidate of pendingIceRef.current.splice(0)) {
              try { await peerRef.current?.addIceCandidate(new RTCIceCandidate(candidate)); } catch { /* stale ICE candidate */ }
            }
          } catch { closeVoiceCall(); }
        } else if (signal.signal_type === "ice" && signal.payload) {
          if (peerRef.current?.remoteDescription) {
            try { await peerRef.current.addIceCandidate(new RTCIceCandidate(signal.payload)); } catch { /* stale ICE candidate */ }
          } else pendingIceRef.current.push(signal.payload as RTCIceCandidateInit);
        } else if (signal.signal_type === "hangup") {
          closeVoiceCall();
        }
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [chatKey, userId, supabase]);

  function stopPolling() {
    if (pollRef.current !== null) { window.clearInterval(pollRef.current); pollRef.current = null; }
  }

  useEffect(() => () => { stopPolling(); closeVoiceCall(); }, []);

  async function findPartner() {
    if (!userId || busy) return;
    stopPolling();
    setBusy(true); setConnected(false); setMatch(null); setRoom(null); setMessages([]);
    setStatus("Finding someone...");
    try {
      const { data, error } = await supabase.rpc("find_stranger");
      if (error) throw error;
      const found = data as Match | null;
      if (found?.id) {
        setMatch(found); setConnected(true); setStatus("You're connected. Say hello!");
        const { data: oldMessages } = await supabase.from("messages").select("*").eq("match_id", found.id).order("created_at");
        if (oldMessages) setMessages(oldMessages as Message[]);
      } else {
        setStatus("You're in the queue. Keep this tab open while we find a match.");
        let attempts = 0;
        const timer = window.setInterval(async () => {
          attempts++;
          const { data: result } = await supabase.rpc("get_my_active_match");
          if (pollRef.current !== timer) return; // user left or restarted the search
          if (result && (result as Match).id) {
            stopPolling();
            const m = result as Match;
            setMatch(m); setConnected(true); setStatus("You're connected. Say hello!");
            const { data: oldMessages } = await supabase.from("messages").select("*").eq("match_id", m.id).order("created_at");
            if (oldMessages) setMessages(oldMessages as Message[]);
            setBusy(false);
          } else if (attempts >= 60) {
            stopPolling(); setStatus("No match yet. Try again in a moment."); setBusy(false);
          }
        }, 2000);
        pollRef.current = timer;
        return;
      }
    } catch (e) { setStatus(e instanceof Error ? e.message : "Something went wrong."); }
    setBusy(false);
  }

  async function ensureRoomSession() {
    let { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw new Error(`Could not read login session: ${error.message}`);

    if (!session) {
      const result = await supabase.auth.signInAnonymously();
      if (result.error) throw new Error(`Anonymous sign-in failed: ${result.error.message}`);
      session = result.data.session;
    }

    if (!session?.access_token || !session.user?.id) {
      throw new Error("No active login session. Refresh the page and try again.");
    }

    // Keep the page's user ID in sync with the authenticated Supabase user.
    setUserId(session.user.id);
    return session;
  }

  async function createRoom(e: FormEvent) {
    e.preventDefault();
    if (!roomName.trim() || roomPassword.length < 4) {
      setStatus("Enter a room name and a password with at least 4 characters.");
      return;
    }

    setBusy(true);
    setStatus("Checking login session...");
    try {
      await ensureRoomSession();
      setStatus("Creating your private room...");

      const { data, error } = await supabase.rpc("create_private_room", {
        p_room_name: roomName.trim(),
        p_password: roomPassword,
      });
      if (error) throw new Error(`Create room failed (${error.code || "Supabase"}): ${error.message}${error.details ? ` — ${error.details}` : ""}${error.hint ? ` Hint: ${error.hint}` : ""}`);

      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.room_id) throw new Error("Room was not created: Supabase returned no room ID.");

      const newRoom: Room = {
        room_id: result.room_id,
        room_code: result.room_code,
        room_name: result.room_name,
      };
      setRoom(newRoom);
      setMatch(null);
      setMessages([]);
      setConnected(true);
      setStatus(`Room created! Your room code is ${newRoom.room_code}. Share it with your friend.`);

      const { data: oldMessages, error: messagesError } = await supabase
        .from("room_messages")
        .select("*")
        .eq("room_id", newRoom.room_id)
        .order("created_at");
      if (messagesError) setStatus(`Room created, but messages could not load: ${messagesError.message}`);
      else if (oldMessages) setMessages(oldMessages as Message[]);
    } catch (error) {
      console.error("Create private room error:", error);
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom(e: FormEvent) {
    e.preventDefault();
    if (!roomCode.trim() || !joinPassword) {
      setStatus("Enter both room code and password.");
      return;
    }

    setBusy(true);
    setStatus("Checking login session...");
    try {
      await ensureRoomSession();
      setStatus("Checking room code and password...");

      const { data, error } = await supabase.rpc("join_private_room", {
        p_room_code: roomCode.trim().toUpperCase(),
        p_password: joinPassword,
      });
      if (error) throw new Error(`Join room failed (${error.code || "Supabase"}): ${error.message}${error.details ? ` — ${error.details}` : ""}${error.hint ? ` Hint: ${error.hint}` : ""}`);

      const result = Array.isArray(data) ? data[0] : data;
      if (!result?.room_id) throw new Error("Room not found or password is incorrect.");

      const joined: Room = {
        room_id: result.room_id,
        room_code: result.room_code,
        room_name: result.room_name,
      };
      setRoom(joined);
      setMatch(null);
      setMessages([]);
      setConnected(true);
      setStatus(`You joined ${joined.room_name}.`);

      const { data: oldMessages, error: messagesError } = await supabase
        .from("room_messages")
        .select("*")
        .eq("room_id", joined.room_id)
        .order("created_at");
      if (messagesError) setStatus(`Joined room, but messages could not load: ${messagesError.message}`);
      else if (oldMessages) setMessages(oldMessages as Message[]);
    } catch (error) {
      console.error("Join private room error:", error);
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || (!match && !room) || !userId) return;
    if (body.length > 1000) { setStatus("Message is too long (maximum 1000 characters)."); return; }
    setDraft("");
    const query = room
      ? supabase.from("room_messages").insert({ room_id: room.room_id, sender_id: userId, body }).select().single()
      : supabase.from("messages").insert({ match_id: match!.id, sender_id: userId, body }).select().single();
    const { data, error } = await query;
    if (error) { setDraft(body); setStatus("Message could not be sent."); return; }
    // Show my own message right away; realtime de-duplicates by id.
    if (data) { const sent = data as Message; setMessages((prev) => prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]); }
  }

  async function leaveChat() {
    stopPolling();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
      recorderRef.current.stream.getTracks().forEach(track => track.stop());
      setRecording(false);
    }
    closeVoiceCall();
    if (match) await supabase.rpc("leave_match", { p_match_id: match.id });
    setMatch(null); setRoom(null); setMessages([]); setConnected(false); setBusy(false);
    setStatus("You left the conversation.");
  }


  function goToSection(e: { preventDefault(): void }, id: string) {
    e.preventDefault();
    setView("home");
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  // Smooth scroll motion. Reveals use IntersectionObserver (cheap, no per-frame work);
  // the per-frame code only touches transform/class, never blur or layout.
  useEffect(() => {
    if (view !== "home") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const section = featuresRef.current;
    const list = trackRef.current;
    const cleanups: Array<() => void> = [];

    // Pause the 3D scene while it is off-screen (saves battery on phones).
    if (artRef.current && "IntersectionObserver" in window) {
      const vis = new IntersectionObserver(([en]) => setArtVisible(en.isIntersecting), { rootMargin: "80px" });
      vis.observe(artRef.current);
      cleanups.push(() => vis.disconnect());
    }

    if (reduce || !("IntersectionObserver" in window)) {
      setStaticFeatures(true);
      return () => cleanups.forEach((fn) => fn());
    }
    setStaticFeatures(false);

    // Generic reveal for sections.
    const items = Array.from(document.querySelectorAll<HTMLElement>(".dc-home [data-reveal]"));
    const revealIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("dc-in");
        revealIO.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
    items.forEach((el) => { el.classList.add(el.dataset.reveal === "fade" ? "dc-pre-fade" : "dc-pre"); revealIO.observe(el); });
    cleanups.push(() => { revealIO.disconnect(); items.forEach((el) => el.classList.remove("dc-pre", "dc-pre-fade", "dc-in")); });

    // Feature cards: reveal one by one, highlight the one nearest the middle, fill the rail.
    if (section && list) {
      const cards = Array.from(list.querySelectorAll<HTMLElement>(".dc-feature-card"));
      const cardIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add("is-on");
          cardIO.unobserve(en.target);
          onScroll();
        });
      }, { rootMargin: "0px 0px -14% 0px", threshold: 0.2 });
      cards.forEach((c) => cardIO.observe(c));
      cleanups.push(() => cardIO.disconnect());

      let raf = 0;
      let activeIdx = -1;
      const clamp = (x: number) => Math.min(1, Math.max(0, x));
      const update = () => {
        raf = 0;
        const vh = window.innerHeight;
        const listRect = list.getBoundingClientRect();
        let best = Infinity, active = -1;
        cards.forEach((card, i) => {
          if (!card.classList.contains("is-on")) return;
          const r = card.getBoundingClientRect();
          const d = Math.abs(r.top + r.height / 2 - vh * 0.5);
          if (r.top < vh * 0.7 && r.bottom > vh * 0.2 && d < best) { best = d; active = i; }
        });
        if (active !== activeIdx) {
          activeIdx = active;
          cards.forEach((card, i) => card.classList.toggle("is-active", i === active));
        }
        const rail = barRef.current?.parentElement;
        const p = clamp((vh * 0.72 - listRect.top) / Math.max(1, listRect.height - vh * 0.1));
        if (barRef.current) barRef.current.style.transform = `scaleY(${p})`;
        if (headRef.current && rail) headRef.current.style.transform = `translate3d(0, ${p * rail.offsetHeight}px, 0)`;
      };
      const onScroll = () => { if (!raf) raf = window.requestAnimationFrame(update); };
      update();
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      cleanups.push(() => {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        if (raf) window.cancelAnimationFrame(raf);
      });
    }
    return () => cleanups.forEach((fn) => fn());
  }, [view]);

  // Top progress bar, nav shadow once scrolled, gentle hero parallax.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const run = () => {
      raf = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      navRef.current?.classList.toggle("is-stuck", y > 12);
      const art = artRef.current;
      if (art && !reduce) {
        const t = Math.min(1, y / (window.innerHeight * 0.9));
        art.style.transform = `translate3d(0, ${t * 36}px, 0) scale(${1 - t * 0.05})`;
        art.style.opacity = String(1 - t * 0.5);
      }
    };
    const onScroll = () => { if (!raf) raf = window.requestAnimationFrame(run); };
    run();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [view]);

  function relativeActive(lastSeen: string) {
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(lastSeen).getTime()) / 1000));
    if (seconds < 90) return "Active now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
    return `${Math.floor(seconds / 86400)} days ago`;
  }

  if (auth.status === "banned") return <BanScreen />;

  return (
    <main className="shell">
      <div className="dc-progress" aria-hidden="true"><i ref={progressRef} /></div>
      {(incomingOffer || callState !== "idle") && (
        <div className="dc-call-overlay" role="dialog" aria-modal="true" aria-label="Devil Chats voice call">
          <div className="dc-call-screen">
            <div className="dc-call-brand">DEVIL CHATS<span>.</span></div>
            <div className="dc-call-main">
              <div className="dc-call-avatar">{(callPeerName || (incomingOffer ? "GUEST" : "DC")).slice(0, 1).toUpperCase()}</div>
              <div className="dc-call-name">{incomingOffer ? (presenceList.find(p => p.user_id === incomingOffer.sender_id)?.anon_name || "Someone") : (callPeerName || "Chat member")}</div>
              <div className="dc-call-state">{incomingOffer ? "INCOMING VOICE CALL" : callState === "calling" ? "RINGING…" : callState === "connected" ? `CONNECTED · ${formatCallTime(callSeconds)}` : "CONNECTING…"}</div>
              {incomingOffer ? (
                <div className="dc-call-actions dc-incoming-actions">
                  <button className="dc-call-btn dc-reject" onClick={() => { void sendVoiceSignal(incomingOffer.sender_id, "hangup", {}); pendingIceRef.current = []; setIncomingOffer(null); }} type="button"><b>✕</b><span>Decline</span></button>
                  <button className="dc-call-btn dc-accept" onClick={acceptVoiceCall} type="button"><b>☎</b><span>Accept</span></button>
                </div>
              ) : (
                <div className="dc-call-actions">
                  <button className={`dc-call-btn dc-control ${micMuted ? "dc-control-active" : ""}`} onClick={toggleMicrophone} type="button"><b>{micMuted ? "🔇" : "🎙"}</b><span>{micMuted ? "Unmute" : "Mute"}</span></button>
                  <button className={`dc-call-btn dc-control ${speakerOn ? "dc-control-active" : ""}`} onClick={toggleSpeaker} type="button"><b>🔊</b><span>Speaker {speakerOn ? "On" : "Off"}</span></button>
                  <button className="dc-call-btn dc-reject" onClick={hangUp} type="button"><b>☎</b><span>{callState === "calling" ? "Cancel" : "End call"}</span></button>
                </div>
              )}
              <div className="dc-call-tip">Please use headphones for better experience.</div>
              <div className="dc-call-foot">Private · Voice connection</div>
            </div>
            <div className="dc-call-outline-logo" aria-hidden="true">DEVIL CHATS</div>
          </div>
        </div>
      )}
      <style jsx global>{`
        .dc-3d-scene{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0;isolation:isolate}
        .dc-3d-scene:before{content:"";position:absolute;width:260px;height:260px;left:-110px;top:28%;border-radius:50%;background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.95),rgba(104,190,245,.32) 38%,rgba(48,137,210,.08) 68%,transparent 72%);filter:blur(1px);animation:dc-float 13s ease-in-out infinite}
        .dc-orb{position:absolute;display:block;border-radius:50%;background:radial-gradient(circle at 28% 24%,rgba(255,255,255,.98),rgba(177,225,255,.72) 18%,rgba(76,164,224,.34) 48%,rgba(61,139,206,.08) 72%);border:1px solid rgba(255,255,255,.8);box-shadow:inset -12px -16px 28px rgba(48,128,190,.14),0 18px 48px rgba(70,145,198,.12);backdrop-filter:blur(4px);animation:dc-float 10s ease-in-out infinite}
        .dc-orb-one{width:94px;height:94px;right:7%;top:19%}.dc-orb-two{width:48px;height:48px;left:8%;top:72%;animation-delay:-3s}.dc-orb-three{width:30px;height:30px;right:17%;bottom:12%;animation-delay:-6s}
        .dc-crystal{position:absolute;width:72px;height:72px;right:12%;top:55%;background:linear-gradient(135deg,rgba(255,255,255,.8),rgba(125,198,239,.2));border:1px solid rgba(255,255,255,.9);clip-path:polygon(50% 0,100% 35%,78% 100%,22% 100%,0 35%);filter:drop-shadow(0 15px 20px rgba(62,138,190,.16));animation:dc-spin 18s linear infinite}
        .dc-ring{position:absolute;width:100px;height:100px;left:12%;top:16%;border:8px solid rgba(119,192,235,.18);border-top-color:rgba(255,255,255,.9);border-radius:50%;transform:rotateX(62deg) rotateZ(-24deg);box-shadow:0 8px 28px rgba(66,143,194,.1);animation:dc-spin 24s linear infinite}
        .dc-triangle{position:absolute;display:block;width:68px;height:62px;right:27%;top:39%;clip-path:polygon(50% 0,0 100%,100% 100%);background:linear-gradient(145deg,rgba(255,255,255,.92),rgba(91,174,229,.28));filter:drop-shadow(0 12px 20px rgba(55,133,190,.18));animation:dc-drift 17s ease-in-out infinite,dc-turn 22s linear infinite}
        .dc-bubble{position:absolute;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 30% 25%,#fff,rgba(151,218,255,.62) 42%,rgba(74,160,218,.15));box-shadow:0 4px 18px rgba(72,153,207,.18);animation:dc-float 8s ease-in-out infinite}
        .dc-bubble-one{left:28%;bottom:19%}.dc-bubble-two{right:31%;top:70%;width:11px;height:11px;animation-delay:-4s}
        .dc-waterdrop{position:absolute;width:28px;height:36px;left:18%;top:48%;border-radius:55% 45% 60% 40%;transform:rotate(35deg);background:linear-gradient(145deg,rgba(255,255,255,.9),rgba(98,187,239,.34));box-shadow:inset -4px -5px 10px rgba(49,133,190,.12),0 10px 24px rgba(58,144,202,.12);animation:dc-drift 12s ease-in-out infinite}
        @keyframes dc-turn{to{transform:rotateY(360deg) rotateZ(360deg)}}@keyframes dc-drift{0%,100%{translate:0 0}50%{translate:14px -20px}}
        @keyframes dc-float{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-22px,12px)}}@keyframes dc-spin{to{transform:rotate(360deg)}}
        .shell> :not(.dc-3d-scene){position:relative;z-index:1}
        @media(prefers-reduced-motion:reduce){.dc-3d-scene *,.dc-3d-scene:before{animation:none!important}}
        @media(max-width:600px){.dc-orb-one{width:58px;height:58px;right:3%}.dc-crystal{width:46px;height:46px;right:4%}.dc-ring{width:58px;height:58px;left:3%}}
        .dc-call-overlay{position:fixed;inset:0;z-index:9999;display:block;padding:0;background:rgba(224,241,253,.94);backdrop-filter:blur(22px);overflow:hidden}
        .dc-call-screen{position:relative;width:100%;height:100%;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:clamp(24px,5vh,54px) 20px 18px;text-align:center;overflow:hidden}
        .dc-call-brand{position:relative;z-index:2;font-size:clamp(25px,5vw,38px);letter-spacing:2px;font-weight:600;color:#174568}.dc-call-brand span{color:#268cdb}
        .dc-call-main{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;width:min(100%,480px);margin:auto;padding:24px 12px}
        .dc-call-avatar{width:116px;height:116px;margin-top:8px;border-radius:50%;display:grid;place-items:center;font-size:42px;font-weight:800;background:linear-gradient(145deg,#d9efff,#a9d8f7);border:2px solid #55a9e9;box-shadow:0 0 0 10px rgba(64,157,218,.08),0 0 40px rgba(64,157,218,.18);color:#15527f}
        .dc-call-name{margin-top:24px;font-size:clamp(24px,5vw,32px);font-weight:750;max-width:100%;overflow-wrap:anywhere;color:#173d5c}.dc-call-state{margin-top:10px;color:#278bd2;font-size:12px;letter-spacing:2px;font-weight:800}
        .dc-call-actions{display:flex;align-items:center;justify-content:center;gap:clamp(22px,6vw,42px);margin-top:clamp(38px,8vh,76px);width:100%}.dc-incoming-actions{gap:clamp(44px,12vw,76px)}
        .dc-call-outline-logo{position:relative;z-index:1;width:100%;font-size:clamp(42px,12vw,150px);line-height:.9;letter-spacing:-.055em;font-weight:800;white-space:nowrap;color:transparent;-webkit-text-stroke:1.5px rgba(46,105,191,.5);text-shadow:0 5px 0 rgba(93,163,220,.06);user-select:none}
        .dc-call-btn{border:0;background:transparent;color:#fff;display:flex;flex-direction:column;align-items:center;gap:10px;min-width:68px;font-size:12px;cursor:pointer}.dc-call-btn b{width:62px;height:62px;border-radius:50%;display:grid;place-items:center;font-size:24px;box-shadow:0 8px 24px rgba(0,0,0,.35)}
        .dc-accept b{background:#f45cae;color:#fff}.dc-reject b{background:#e62946;color:#fff}.dc-control b{background:#29262d;color:#fff;border:1px solid #48414a}.dc-control-active b{background:#3c1825;border-color:#f45cae}.dc-call-tip{margin-top:24px;color:#287db5;font-size:12px;font-weight:700;line-height:1.5}.dc-call-foot{margin-top:18px;color:#817780;font-size:10px;letter-spacing:1px}
        @media(max-width:420px){.dc-call-screen{padding-top:26px;padding-bottom:14px}.dc-call-avatar{width:96px;height:96px}.dc-call-outline-logo{-webkit-text-stroke:1px rgba(46,105,191,.45)}}
      `}</style>
      <style jsx global>{`
        :root{color-scheme:light}
        body{background:radial-gradient(ellipse at 12% 0%,rgba(126,198,255,.38),transparent 36%),radial-gradient(ellipse at 90% 18%,rgba(186,222,255,.65),transparent 34%),linear-gradient(145deg,#edf7ff 0%,#f8fbff 48%,#e7f3ff 100%)!important;color:#12304d}
        .shell{color:#173653!important;background:transparent!important}
        .topbar,.name-card,.chat-card,.presence-card,.features>div{background:rgba(255,255,255,.58)!important;border:1px solid rgba(255,255,255,.88)!important;box-shadow:0 12px 40px rgba(49,116,171,.10),inset 0 1px 0 rgba(255,255,255,.95)!important;backdrop-filter:blur(22px) saturate(165%)!important;-webkit-backdrop-filter:blur(22px) saturate(165%)!important;border-radius:24px!important}
        .topbar{padding:16px 22px!important}.wordmark{color:#123b62!important;font-size:clamp(21px,3.2vw,30px)!important;font-weight:1000!important;letter-spacing:2px!important;text-shadow:0 1px 0 #fff,0 2px 0 #c5e2f7,0 4px 0 #8bbfe3,0 8px 18px rgba(39,111,165,.22)!important;transform:translateX(5px)}.dot{color:#2588df!important}.privacy-pill{color:#39749f!important;background:rgba(225,242,255,.78)!important;border:1px solid rgba(108,177,229,.22)!important}
        .privacy-pill i,.state.online i,.presence-total i{background:#2b9be8!important;box-shadow:0 0 12px rgba(43,155,232,.45)!important}
        .hero .eyebrow,.eyebrow{color:#4387b8!important}.hero h1{color:#153b5c!important}.hero h1 span{color:#268cdb!important}.intro,.subline,.name-hint,.presence-caption{color:#63819a!important}
        .name-card,.chat-card,.presence-card{padding:24px!important}label,.room-form h3,.card-title,.presence-heading h2,.features h3{color:#174568!important}
        input,.composer input{background:rgba(255,255,255,.72)!important;border:1px solid rgba(112,174,218,.35)!important;color:#173b59!important;box-shadow:inset 0 1px 3px rgba(45,105,151,.04)!important}input::placeholder,.composer input::placeholder{color:#8ba8bf!important}input:focus{outline:none!important;border-color:#55a9e9!important;box-shadow:0 0 0 4px rgba(67,164,231,.13)!important}
        button.primary,.send,.name-form button{background:linear-gradient(135deg,#48b4f5,#247fd0)!important;color:white!important;border:1px solid rgba(255,255,255,.72)!important;box-shadow:0 8px 22px rgba(43,139,207,.24)!important}
        .mode-tabs{background:rgba(220,239,253,.72)!important;border:1px solid rgba(122,183,224,.22)!important;border-radius:16px!important;padding:5px!important}.mode-tabs button{color:#527895!important}.mode-tabs button.active{background:rgba(255,255,255,.9)!important;color:#176db0!important;box-shadow:0 4px 14px rgba(42,117,170,.12)!important;border-radius:12px!important}
        .state{color:#7993a8!important}.state.online{color:#2185c8!important}.chat-window{background:rgba(235,247,255,.56)!important;border:1px solid rgba(142,194,230,.25)!important;border-radius:20px!important}.empty-state h2{color:#214b6c!important}.empty-state p,.system-note{color:#6d8ca4!important}
        .message{border:1px solid rgba(131,184,221,.25)!important;box-shadow:0 5px 18px rgba(49,110,157,.07)!important}.message.mine{background:linear-gradient(135deg,#d8efff,#c6e6fb)!important;color:#16466b!important}.message.theirs{background:rgba(255,255,255,.88)!important;color:#234966!important}.sender,.message time{color:#6689a5!important}
        .room-share,.room-form{background:rgba(244,250,255,.68)!important;border:1px solid rgba(135,190,228,.28)!important;border-radius:18px!important}.voice-button,.danger{border:1px solid rgba(93,163,211,.28)!important;background:rgba(255,255,255,.72)!important;color:#2878b2!important;border-radius:14px!important}.call-button{background:linear-gradient(135deg,#dff2ff,#bfe3fb)!important;color:#176ca9!important}
        .presence-person{background:rgba(255,255,255,.56)!important;border:1px solid rgba(133,186,222,.2)!important;border-radius:14px!important}.presence-name{color:#244e6e!important}.presence-time{color:#7b9ab2!important}.presence-avatar{background:linear-gradient(135deg,#b9e3ff,#72b9ec)!important;color:#15527f!important}
        .quote-card{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;min-height:clamp(220px,30vw,390px);margin:34px 0 24px;padding:clamp(28px,6vw,76px);border:0;border-radius:30px;background:linear-gradient(120deg,#174cf2 0%,#2455f6 58%,#315ff8 100%);box-shadow:0 18px 44px rgba(30,76,210,.18);text-align:left;color:#fff}.quote-copy{position:relative;z-index:2;width:min(760px,76%);font-size:clamp(25px,4.2vw,56px);line-height:1.12;letter-spacing:-.045em;font-weight:850}.quote-card strong{display:block;margin-top:22px;color:rgba(255,255,255,.82);font-size:clamp(13px,1.5vw,17px);letter-spacing:2px;font-weight:700}.quote-orbit{position:absolute;z-index:1;width:clamp(230px,36vw,520px);aspect-ratio:1;border:clamp(28px,5vw,70px) solid rgba(255,255,255,.10);border-radius:50%;right:-5%;top:50%;transform:translateY(-50%);pointer-events:none}.name-status.success{color:#138b4d!important;font-weight:800!important}.message audio.voice-player{display:block;width:min(280px,100%);max-width:100%;margin:8px 0 0 auto;position:relative;right:0}.features>div{padding:22px!important}.features>div b{color:#278bd2!important}.features p,footer{color:#6c8ba4!important}.status-text,.name-status{color:#447caa!important}
        .dc-call-overlay{background:rgba(224,241,253,.94)!important;backdrop-filter:blur(22px)!important}
        .dc-call-tip{color:#287db5!important}.dc-call-brand{color:#174568!important}.dc-call-brand span{color:#268cdb!important}.dc-call-avatar{background:linear-gradient(145deg,#d9efff,#a9d8f7)!important;border-color:#55a9e9!important;color:#15527f!important;box-shadow:0 0 0 10px rgba(64,157,218,.08),0 0 40px rgba(64,157,218,.18)!important}.dc-call-name{color:#173d5c!important}.dc-call-state{color:#278bd2!important}.dc-control b{background:#e5f3fc!important;color:#216b9f!important;border-color:#b6d9ef!important}.dc-control-active b{background:#cceaff!important;border-color:#55a9e9!important}.dc-call-foot{color:#7593aa!important}
        /* Brand and quote-card layout refinements */
        .topbar{position:relative!important;display:flex!important;justify-content:center!important;align-items:center!important;min-height:76px!important}
        .topbar .wordmark{position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)!important;font-family:Arial,Helvetica,sans-serif!important;font-size:clamp(27px,4.2vw,40px)!important;font-weight:700!important;letter-spacing:2.5px!important;white-space:nowrap!important;text-shadow:0 2px 0 #d8edfc,0 5px 12px rgba(39,111,165,.18)!important}
        .topbar .privacy-pill{margin-left:auto!important;position:relative!important;z-index:2!important}
        .quote-card{min-height:clamp(118px,16vw,174px)!important;margin:26px 0 28px!important;padding:24px clamp(20px,4vw,42px)!important;border:1px solid rgba(255,255,255,.9)!important;border-radius:24px!important;background:linear-gradient(135deg,rgba(228,244,255,.88),rgba(201,231,250,.72),rgba(239,249,255,.92))!important;box-shadow:0 12px 32px rgba(49,116,171,.12),inset 0 1px 0 #fff!important;color:#174568!important;backdrop-filter:blur(18px) saturate(150%)!important}
        .quote-copy{width:min(760px,82%)!important;font-size:clamp(15px,2.1vw,23px)!important;line-height:1.38!important;letter-spacing:-.015em!important;font-weight:650!important;color:#285777!important}
        .quote-card strong{margin-top:9px!important;color:#278bd2!important;font-size:12px!important;letter-spacing:2px!important}
        .quote-orbit{width:160px!important;border-width:18px!important;border-color:rgba(92,177,229,.13)!important;right:2%!important}
        .quote-shape{position:absolute;display:block;pointer-events:none;z-index:1}
        .quote-sphere{width:42px;height:42px;right:18%;top:16%;border-radius:50%;background:radial-gradient(circle at 28% 24%,#fff,rgba(143,210,248,.78) 35%,rgba(70,157,215,.24) 72%);box-shadow:inset -5px -7px 12px rgba(49,133,190,.12),0 8px 20px rgba(58,144,202,.12);animation:dc-float 8s ease-in-out infinite}
        .quote-triangle{width:30px;height:28px;right:8%;bottom:17%;clip-path:polygon(50% 0,0 100%,100% 100%);background:linear-gradient(145deg,#fff,rgba(91,174,229,.35));filter:drop-shadow(0 5px 10px rgba(55,133,190,.16));animation:dc-drift 10s ease-in-out infinite}
        .quote-drop{width:17px;height:23px;right:31%;bottom:17%;border-radius:55% 45% 60% 40%;transform:rotate(35deg);background:linear-gradient(145deg,#fff,rgba(98,187,239,.42));box-shadow:0 5px 12px rgba(58,144,202,.12);animation:dc-drift 9s ease-in-out infinite}
        .quote-dot{width:10px;height:10px;right:13%;top:22%;border-radius:50%;background:radial-gradient(circle at 30% 25%,#fff,#8fd2f8);box-shadow:0 3px 10px rgba(72,153,207,.2);animation:dc-float 7s ease-in-out infinite}
        .dc-bottom-logo{width:100%;margin:22px auto 28px;text-align:center;white-space:nowrap;font-family:Arial,Helvetica,sans-serif;font-size:clamp(48px,11vw,132px);line-height:.98;font-weight:900;letter-spacing:-.055em;color:#eaf7ff;-webkit-text-stroke:1.5px #559bd0;text-shadow:0 1px 0 #fff,0 3px 0 #c4e2f6,0 6px 0 #8abfe2,0 10px 0 #5799c8,0 18px 24px rgba(39,111,165,.25);transform:perspective(500px) rotateX(8deg)}
        .dc-bottom-logo span{color:#4b9dd7;-webkit-text-stroke:0;text-shadow:0 2px 0 #d5edfc,0 6px 0 #8abfe2,0 12px 18px rgba(39,111,165,.2)}
        @media(max-width:600px){.topbar{min-height:68px!important;padding:14px 12px!important}.topbar .wordmark{font-size:clamp(22px,6vw,30px)!important;letter-spacing:1.5px!important}.topbar .privacy-pill{font-size:8px!important;padding:6px 7px!important}.quote-card{min-height:128px!important;padding:20px 16px!important;margin:20px 0!important}.quote-copy{width:82%!important;font-size:15px!important}.quote-orbit{right:-12%!important;width:130px!important}.quote-sphere{right:14%;width:30px;height:30px}.quote-triangle{right:5%;width:23px;height:22px}.dc-bottom-logo{font-size:clamp(42px,10.5vw,76px);margin:18px auto 24px;-webkit-text-stroke:1px #559bd0}}
        @media(max-width:600px){.dc-triangle{right:8%;width:44px;height:40px}.dc-waterdrop{left:5%;width:20px;height:27px}.quote-card{min-height:230px;padding:26px 22px;border-radius:24px}.quote-copy{width:88%;font-size:clamp(25px,7vw,36px)}.quote-orbit{right:-26%;width:240px}.topbar,.name-card,.chat-card,.presence-card{border-radius:20px!important}.name-card,.chat-card,.presence-card{padding:17px!important}}
        /* Devil Chats monochrome, responsive landing-page refresh */
        body{background:#fff!important;color:#080808!important}.shell{max-width:1180px!important;padding:18px clamp(14px,4vw,42px) 28px!important;color:#080808!important}
        .dc-nav{display:flex!important;justify-content:center!important;gap:14px!important;min-height:76px!important;padding:10px 18px!important;border:1px solid #d8d8d8!important;background:rgba(255,255,255,.92)!important;border-radius:48px!important;box-shadow:0 5px 22px rgba(0,0,0,.06)!important}
        .dc-nav .wordmark{position:static!important;transform:none!important;color:#050505!important;font-size:38px!important;text-shadow:none!important;margin-right:10px}
        .dc-top-logo{margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;justify-content:center;white-space:nowrap;font-family:Arial,Helvetica,sans-serif;font-size:clamp(17px,2.2vw,25px);font-weight:1000;letter-spacing:-1.2px;line-height:.9;color:#f8f8f8;-webkit-text-stroke:.55px #555;text-shadow:0 1px 0 #fff,0 2px 0 #c8c8c8,0 3px 0 #888,0 5px 0 #444,0 7px 10px #0005;transform:perspective(180px) rotateX(7deg)}.dc-top-logo small{margin-top:5px;font-size:7px;letter-spacing:3px;color:#777;-webkit-text-stroke:0;text-shadow:none;font-weight:800}
        @media(max-width:600px){.dc-top-logo{font-size:16px;letter-spacing:-.8px}.dc-top-logo small{font-size:6px;letter-spacing:2px}}.dc-nav-links{display:flex;align-items:center;justify-content:center;gap:5px;padding:5px;border:1px solid #d0d0d0;border-radius:40px;background:#fff}.dc-nav-links a,.dc-nav-links button{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:30px;padding:11px 17px;background:transparent;color:#111;text-decoration:none;font-size:15px;font-weight:650;white-space:nowrap}.dc-nav-links .selected{background:#050505;color:#fff}.privacy-pill{background:#fff!important;border:1px solid #d4d4d4!important;color:#111!important;border-radius:30px!important}.privacy-pill i{background:#159447!important;box-shadow:none!important}
        .dc-home{position:relative;z-index:2}.dc-landing-hero{min-height:clamp(550px,70vw,730px);display:grid;grid-template-columns:1fr 1.1fr;align-items:center;gap:12px;padding:34px 0 45px;overflow:hidden}.dc-hero-copy{position:relative;z-index:3}.dc-hero-copy .eyebrow{color:#171717!important;font-size:12px;letter-spacing:3px;font-weight:800}.dc-hero-copy h1{font-size:clamp(76px,11vw,150px);line-height:.79;letter-spacing:-.075em;font-weight:1000;color:#050505;margin:24px 0 24px}.dc-hero-copy p{border-left:4px solid #111;padding:7px 0 7px 18px;font-size:clamp(17px,2vw,23px);line-height:1.35;color:#161616!important;font-weight:550}.dc-start{margin-top:16px;border:0;border-radius:40px;background:#050505;color:white;padding:16px 24px;display:flex;align-items:center;gap:14px;font-size:17px;font-weight:700;box-shadow:0 8px 20px #0002}.dc-start b{font-size:23px}.dc-metal-art{position:relative;min-height:470px;height:100%;display:grid;place-items:center;perspective:900px}.dc-metal-core{position:relative;width:clamp(230px,32vw,390px);height:clamp(230px,32vw,390px);border-radius:48% 52% 44% 56%;background:radial-gradient(circle at 34% 23%,#fff 0 3%,#bcbec2 8%,#303136 15%,#f8f8f8 23%,#55575d 31%,#050505 39%,#aeb0b4 47%,#17181b 58%,#f5f5f5 67%,#25262a 76%,#080808 88%);box-shadow:inset 18px 14px 28px #fff9,inset -28px -24px 38px #000c,0 38px 38px #0003;transform:rotateX(17deg) rotateY(-22deg);animation:dc-metal-hover 8s ease-in-out infinite}.dc-metal-core:before,.dc-metal-core:after{content:"";position:absolute;inset:13%;border:clamp(18px,3vw,34px) solid transparent;border-top-color:#f8f8f8;border-right-color:#34363a;border-bottom-color:#080808;border-left-color:#b9bbc0;border-radius:50%;transform:rotate(35deg);filter:drop-shadow(5px 8px 5px #0008)}.dc-metal-core:after{inset:26%;transform:rotate(125deg);border-width:clamp(14px,2.3vw,26px);border-top-color:#17181b;border-right-color:#f4f4f4;border-bottom-color:#55575d;border-left-color:#080808}.dc-metal-core i{position:absolute;display:block;width:60%;height:19%;left:20%;top:41%;border:13px solid #111;border-top-color:#fff;border-left-color:#aaa;border-radius:50%;transform:rotate(-35deg);box-shadow:0 8px 12px #0008}.dc-metal-orbit{position:absolute;width:112%;height:35%;border:8px solid transparent;border-top-color:#111;border-bottom-color:#777;border-radius:50%;transform:rotate(-24deg);z-index:2;filter:drop-shadow(0 5px 3px #0006)}.dc-metal-orbit-b{width:92%;height:48%;transform:rotate(55deg);border-width:5px;border-top-color:#aaa;border-bottom-color:#111}.dc-metal-drop{position:absolute;width:clamp(8px,1.5vw,18px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 28% 22%,#fff 0 8%,#aaa 18%,#101114 48%,#fff 70%,#333 100%);box-shadow:0 5px 10px #0004;animation:dc-droplet-float 7s ease-in-out infinite}.dc-drop-1{left:12%;top:25%}.dc-drop-2{left:25%;top:12%;width:10px}.dc-drop-3{right:12%;top:18%}.dc-drop-4{right:4%;top:43%;width:22px}.dc-drop-5{left:7%;bottom:22%;width:20px}.dc-drop-6{right:19%;bottom:14%}.dc-drop-7{left:39%;top:9%;width:7px}.dc-drop-8{right:28%;top:28%;width:8px}.dc-drop-9{left:20%;bottom:12%;width:9px}.dc-drop-10{right:8%;bottom:31%;width:8px}.dc-drop-11{left:34%;top:75%;width:6px}.dc-drop-12{right:37%;top:15%;width:7px}.dc-drop-13{right:24%;bottom:8%;width:12px}.dc-art-shadow{position:absolute;bottom:6%;width:75%;height:22px;border-radius:50%;background:#0002;filter:blur(13px)}@keyframes dc-metal-hover{0%,100%{transform:translateY(0) rotateX(17deg) rotateY(-22deg)}50%{transform:translateY(-16px) rotateX(22deg) rotateY(18deg)}}@keyframes dc-droplet-float{0%,100%{translate:0 0}50%{translate:7px -15px}}
        .dc-home-features,.dc-about{padding:55px 0;border-top:1px solid #e5e5e5}.dc-home-features h2,.dc-about h2{font-size:clamp(38px,6vw,64px);letter-spacing:-.055em;margin:10px 0 26px;color:#050505}.dc-feature-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.dc-feature-grid article{border:1px solid #dedede;border-radius:22px;padding:24px;background:linear-gradient(145deg,#fff,#f7f7f7);min-height:160px}.dc-feature-grid b{font-size:12px;letter-spacing:2px;color:#777}.dc-feature-grid h3{color:#080808!important;font-size:20px;margin:15px 0 8px}.dc-feature-grid p,.dc-about p{color:#555!important;line-height:1.65}.dc-about{max-width:850px}.dc-about p{font-size:18px}.dc-about a{display:inline-block;margin-top:14px;color:#fff;background:#050505;border-radius:30px;padding:12px 20px;text-decoration:none}.quote-card{background:linear-gradient(135deg,#050505,#262626)!important;border:1px solid #555!important;box-shadow:0 18px 42px #0002!important;min-height:150px!important;padding:25px 30px!important;border-radius:22px!important}.quote-copy{color:#e5e5e5!important;font-size:clamp(16px,2.2vw,24px)!important}.quote-card strong{color:#aaa!important}.quote-orbit{border-color:#ffffff18!important}.quote-sphere,.quote-triangle,.quote-drop,.quote-dot{filter:grayscale(1)}.dc-bottom-logo{color:#111!important;-webkit-text-stroke:1px #777!important;text-shadow:0 1px 0 #fff,0 3px 0 #aaa,0 6px 0 #555,0 9px 0 #222,0 16px 22px #0004!important}.dc-chat-heading{text-align:center;padding:24px 0 18px}.dc-chat-heading button{float:left;border:1px solid #ccc;background:#fff;border-radius:30px;padding:10px 16px;color:#111}.dc-chat-heading h1{font-size:clamp(28px,5vw,48px);letter-spacing:3px;margin:0;color:#050505}.dc-chat-heading span{font-size:10px;letter-spacing:3px;color:#777}.name-status.success{color:#111!important}.dc-call-overlay{background:rgba(255,255,255,.97)!important;color:#050505!important}.dc-call-brand,.dc-call-name{color:#050505!important}.dc-call-state,.dc-call-tip{color:#333!important}.dc-call-avatar{background:linear-gradient(145deg,#fff,#ddd)!important;border:2px solid #111!important;color:#111!important;box-shadow:0 0 0 10px #0000000a!important}.dc-accept b,.dc-reject b,.dc-control b,.dc-control-active b{background:#050505!important;color:#fff!important;border:1px solid #555!important}.dc-call-btn{color:#111!important}.dc-call-outline-logo{-webkit-text-stroke:1.5px #999!important}.dc-metal-art,.dc-metal-art *{pointer-events:none}
        .dc-metal-art canvas{width:100%!important;height:100%!important;display:block}.dc-metal-art{overflow:visible}
        @media(max-width:700px){.dc-metal-art canvas{min-height:320px}}
        @media(max-width:700px){.shell{padding:10px 12px 24px!important}.dc-nav{min-height:64px!important;padding:7px 9px!important;gap:5px!important;border-radius:24px!important}.dc-nav .wordmark{font-size:29px!important;margin:0 3px}.dc-nav-links{gap:0;padding:3px;flex:1;min-width:0}.dc-nav-links a,.dc-nav-links button{padding:9px 7px;font-size:12px;gap:4px}.dc-nav-links a span,.dc-nav-links button span{font-size:10px}.privacy-pill{font-size:0!important;padding:9px!important;min-width:30px}.privacy-pill i{width:8px;height:8px}.dc-landing-hero{grid-template-columns:1fr;min-height:unset;padding:58px 4px 22px;gap:0}.dc-hero-copy h1{font-size:clamp(68px,17vw,105px);margin:20px 0}.dc-hero-copy p{font-size:17px}.dc-metal-art{min-height:320px;margin-top:4px}.dc-metal-core{width:min(70vw,290px);height:min(70vw,290px)}.dc-metal-orbit{width:105%}.dc-home-features,.dc-about{padding:38px 0}.dc-feature-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.dc-feature-grid article{padding:16px;min-height:150px;border-radius:17px}.dc-feature-grid h3{font-size:16px}.dc-feature-grid p{font-size:13px}.dc-about p{font-size:16px}.quote-card{min-height:130px!important;padding:22px 18px!important}.quote-copy{font-size:16px!important;width:82%!important}.dc-bottom-logo{font-size:clamp(42px,11vw,78px)!important;white-space:normal!important}.dc-chat-heading{padding:20px 0}.dc-chat-heading button{float:none;display:block;margin:0 auto 14px}.dc-chat-heading h1{font-size:28px}}
        @media(max-width:380px){.dc-nav-links a,.dc-nav-links button{padding:8px 5px}.dc-nav-links a span,.dc-nav-links button span{font-size:9px}.dc-nav .wordmark{font-size:24px!important}.dc-feature-grid{grid-template-columns:1fr}}
        @media(prefers-reduced-motion:reduce){.dc-metal-core,.dc-metal-drop{animation:none!important}}
        /* Voice calls appear as a compact centered dialog over the chat, not a full-screen call page. */
        .dc-call-overlay{position:fixed!important;inset:0!important;z-index:9999!important;display:grid!important;place-items:center!important;padding:18px!important;background:rgba(0,0,0,.24)!important;backdrop-filter:blur(5px)!important;overflow-y:auto!important}
        .dc-call-screen{width:min(420px,calc(100vw - 36px))!important;height:auto!important;min-height:0!important;max-height:calc(100dvh - 36px)!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:10px!important;padding:26px 20px 22px!important;border:1px solid #dedede!important;border-radius:28px!important;background:linear-gradient(145deg,#fff,#f5f5f5)!important;box-shadow:0 24px 80px rgba(0,0,0,.24)!important;overflow-y:auto!important}
        .dc-call-brand{font-size:clamp(23px,5vw,30px)!important;letter-spacing:2px!important;color:#080808!important}
        .dc-call-main{width:100%!important;margin:0!important;padding:10px 4px!important}
        .dc-call-avatar{width:88px!important;height:88px!important;margin-top:0!important;background:linear-gradient(145deg,#fff,#ddd)!important;border:2px solid #111!important;color:#111!important;box-shadow:0 0 0 8px #0000000a!important}
        .dc-call-name{margin-top:16px!important;color:#080808!important;font-size:clamp(22px,5vw,28px)!important}
        .dc-call-state{color:#555!important}
        .dc-call-actions{margin-top:26px!important;gap:clamp(26px,8vw,48px)!important}
        .dc-call-btn{color:#111!important}
        .dc-call-btn b,.dc-accept b,.dc-reject b,.dc-control b,.dc-control-active b{background:#050505!important;color:#fff!important;border:1px solid #555!important}
        .dc-call-tip{margin-top:20px!important;color:#333!important;font-size:12px!important}
        .dc-call-foot{margin-top:8px!important;color:#777!important}
        .dc-call-outline-logo{margin-top:8px!important;font-size:clamp(28px,8vw,52px)!important;line-height:1!important;color:transparent!important;-webkit-text-stroke:1px #999!important;white-space:normal!important}
        @media(max-width:480px){.dc-call-overlay{padding:12px!important}.dc-call-screen{width:calc(100vw - 28px)!important;max-height:calc(100dvh - 28px)!important;padding:22px 16px 18px!important;border-radius:24px!important}.dc-call-avatar{width:78px!important;height:78px!important}.dc-call-actions{margin-top:22px!important}}
        /* Icons, nav and primary button */
        .dc-ico{flex:none;display:block}
        .dc-nav-links a,.dc-nav-links button{gap:9px!important;transition:background .2s,color .2s}
        .dc-nav-links a:hover,.dc-nav-links button:not(.selected):hover{background:#f0f0f0}
        .dc-nav-links .selected .dc-ico{color:#fff}
        .dc-start{gap:10px;padding:8px 8px 8px 10px;font-size:16px;font-weight:650;letter-spacing:.01em;cursor:pointer;transition:transform .2s,box-shadow .2s}
        .dc-start:hover{transform:translateY(-2px);box-shadow:0 12px 26px #0003}
        .dc-start-ico,.dc-start-arrow{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none}
        .dc-start-ico{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.18)}
        .dc-start-arrow{background:#fff;color:#050505;margin-left:6px;transition:transform .25s}
        .dc-start:hover .dc-start-arrow{transform:translateX(3px)}
        /* Features: vertical timeline, scroll-driven sequential reveal. */
        .dc-home-features{padding:72px 0 90px!important;position:relative}
        .dc-feat-layout{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(28px,6vw,84px);align-items:start}
        .dc-feat-intro{position:sticky;top:40px}
        .dc-feat-intro p{color:#555;line-height:1.65;max-width:380px;margin:0 0 28px}
        .dc-feat-count{display:flex;align-items:baseline;gap:8px;font-variant-numeric:tabular-nums}
        .dc-feat-count b{font-size:clamp(56px,8vw,96px);letter-spacing:-.06em;line-height:1;color:#050505}
        .dc-feat-count span{color:#888;font-weight:700;font-size:15px}
        .dc-feat-list{position:relative;display:flex;flex-direction:column;gap:clamp(70px,17vh,150px);padding:10px 0 12vh 46px}
        .dc-feat-rail{position:absolute;left:11px;top:10px;bottom:12vh;width:2px;border-radius:2px;background:#e4e4e4;overflow:hidden}
        .dc-feat-rail i{display:block;height:100%;background:#050505;transform-origin:top;transform:scaleY(0)}
        .dc-feature-card{position:relative;display:flex;gap:18px;align-items:flex-start;opacity:0;will-change:transform,opacity,filter;border:1px solid #dedede;border-radius:22px;padding:24px;background:linear-gradient(145deg,#fff,#f7f7f7);box-shadow:0 10px 30px rgba(0,0,0,.06)}
        .dc-feat-dot{position:absolute;left:-43px;top:30px;width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid #cfcfcf;transition:background .3s,border-color .3s,box-shadow .3s}
        .dc-feature-card.is-on .dc-feat-dot{background:#050505;border-color:#050505;box-shadow:0 0 0 5px rgba(0,0,0,.08)}
        .dc-feat-icon{flex:none;width:50px;height:50px;border-radius:15px;display:grid;place-items:center;background:#050505;color:#fff}
        .dc-feature-card b{font-size:12px;letter-spacing:2px;color:#777}
        .dc-feature-card h3{color:#080808!important;font-size:20px;margin:8px 0 8px}
        .dc-feature-card p{color:#555!important;line-height:1.65;margin:0}
        .dc-feat-head{position:absolute;left:5px;top:10px;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:#050505;box-shadow:0 0 0 6px rgba(0,0,0,.08),0 0 22px 4px rgba(0,0,0,.28);z-index:2;will-change:transform}
        .dc-feature-card{transition:background .45s,border-color .45s,box-shadow .45s;transform-origin:50% 100%}
        .dc-feat-icon{will-change:transform}
        .dc-feat-body{position:relative;z-index:1;min-width:0}
        .dc-feature-card:after{content:attr(data-num);position:absolute;right:22px;bottom:6px;font-size:88px;font-weight:900;line-height:1;letter-spacing:-.06em;color:transparent;-webkit-text-stroke:1px #e6e6e6;pointer-events:none;transition:-webkit-text-stroke-color .45s}
        .dc-feature-card.is-active{background:#050505;border-color:#050505;box-shadow:0 26px 60px rgba(0,0,0,.28)}
        .dc-feature-card.is-active h3{color:#fff!important}
        .dc-feature-card.is-active p{color:#b8b8b8!important}
        .dc-feature-card.is-active b{color:#8a8a8a}
        .dc-feature-card.is-active .dc-feat-icon{background:#fff;color:#050505}
        .dc-feature-card.is-active:after{-webkit-text-stroke-color:rgba(255,255,255,.16)}
        .dc-features-static .dc-feat-head{display:none}
        .dc-features-static .dc-feat-intro{position:static}
        .dc-features-static .dc-feature-card{opacity:1!important;transform:none!important;filter:none!important}
        .dc-features-static .dc-feat-list{gap:16px}
        .dc-features-static .dc-feat-dot{background:#050505;border-color:#050505}
        @media(max-width:800px){.dc-feat-layout{grid-template-columns:1fr;gap:18px}.dc-feat-intro{position:static}.dc-feat-intro p{margin-bottom:12px}.dc-feat-count{display:none}.dc-feat-list{padding-left:36px;gap:clamp(48px,12vh,90px)}.dc-feat-dot{left:-35px}.dc-feature-card{padding:18px;gap:14px}.dc-feat-icon{width:44px;height:44px}.dc-feature-card h3{font-size:18px}}
        /* ===== Chat page layout (monochrome) ===== */
        .shell .name-card,.shell .chat-card,.shell .presence-card{display:flex;flex-direction:column;gap:14px;margin:0 0 18px;padding:clamp(18px,3vw,28px)!important;background:#fff!important;border:1px solid #dedede!important;border-radius:24px!important;box-shadow:0 8px 28px rgba(0,0,0,.06)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
        .shell .name-card{gap:10px}
        .shell .name-form{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px}
        .shell label{color:#111!important;font-size:12px;font-weight:800;letter-spacing:2px;white-space:nowrap}
        .shell input,.shell .composer input{background:#fff!important;border:1px solid #cfcfcf!important;color:#080808!important;border-radius:14px!important;padding:14px 16px;box-shadow:none!important}
        .shell input::placeholder{color:#9a9a9a!important}
        .shell input:focus{border-color:#050505!important;box-shadow:0 0 0 3px rgba(0,0,0,.08)!important}
        .shell button.primary,.shell .send,.shell .name-form button{background:#050505!important;color:#fff!important;border:1px solid #050505!important;border-radius:14px!important;padding:14px 22px;font-size:14px;font-weight:700;letter-spacing:.5px;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.16)!important}
        .shell button.secondary-button{background:#fff!important;color:#050505!important;border:1px solid #050505!important;box-shadow:none!important}
        .shell .name-hint,.shell .name-status{display:block;font-size:13px;color:#666!important}
        .shell .mode-tabs{display:inline-flex;align-self:flex-start;gap:4px;padding:5px!important;background:#f2f2f2!important;border:1px solid #dedede!important;border-radius:999px!important}
        .shell .mode-tabs button{background:transparent;color:#555!important;border-radius:999px!important;padding:11px 22px;font-size:14px;font-weight:700;letter-spacing:.5px}
        .shell .mode-tabs button.active{background:#050505!important;color:#fff!important;box-shadow:none!important}
        .shell .room-intro h2{margin:0 0 6px;font-size:clamp(22px,3vw,30px);letter-spacing:-.03em;color:#050505!important}
        .shell .room-intro p{margin:0;color:#666}
        .shell .room-forms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:16px}
        .shell .room-form{display:flex;flex-direction:column;gap:10px;padding:18px!important;background:#fafafa!important;border:1px solid #e2e2e2!important;border-radius:18px!important}
        .shell .room-form h3{margin:0 0 4px;font-size:13px;letter-spacing:2px;color:#080808!important}
        .shell .card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
        .shell .card-title{font:700 22px 'Space Grotesk',sans-serif;color:#050505!important}
        .shell .subline{margin-top:3px;font-size:13px;color:#666!important}
        .shell .state{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid #d8d8d8;border-radius:999px;background:#fff;font-size:11px;font-weight:800;letter-spacing:1.5px;color:#777!important}
        .shell .state i{display:block;width:8px;height:8px;border-radius:50%;background:#bbb}
        .shell .state.online{color:#0f7a3d!important;border-color:#b8e0c8}
        .shell .state.online i{background:#159447!important;box-shadow:0 0 0 4px rgba(21,148,71,.15)!important}
        .shell .room-share{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:14px 18px!important;background:#fafafa!important;border:1px dashed #bdbdbd!important;border-radius:16px!important}
        .shell .room-share small{display:block;font-size:10px;letter-spacing:2px;color:#777}
        .shell .room-share strong{font:700 26px 'Space Grotesk',sans-serif;letter-spacing:4px;color:#050505}
        .shell .room-share p{margin:0;flex:1;min-width:200px;font-size:13px;color:#555}
        .shell .chat-window{display:flex;flex-direction:column;height:clamp(320px,46vh,520px);overflow:hidden;background:#fafafa!important;border:1px solid #e2e2e2!important;border-radius:20px!important}
        .shell .empty-state{margin:auto;padding:24px;text-align:center;max-width:420px}
        .shell .orbit{width:76px;height:76px;margin:0 auto 18px;border-radius:50%;display:grid;place-items:center;background:#fff;border:2px solid #050505;box-shadow:0 0 0 8px rgba(0,0,0,.05)}
        .shell .orbit span{font:700 30px 'Space Grotesk',sans-serif;color:#050505}
        .shell .empty-state h2{margin:0 0 6px;font-size:clamp(20px,3vw,26px);color:#050505!important}
        .shell .empty-state p{margin:0;font-size:14px;color:#666!important}
        .shell .messages{flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:10px}
        .shell .system-note{align-self:center;text-align:center;font-size:12px;padding:8px 14px;border-radius:999px;background:#fff;border:1px solid #e2e2e2;color:#666!important}
        .shell .message{display:flex;flex-direction:column;gap:4px;max-width:min(78%,520px);padding:10px 14px;border-radius:16px;overflow-wrap:anywhere}
        .shell .message p{margin:0;white-space:pre-wrap;line-height:1.45;color:inherit}
        .shell .message.mine{align-self:flex-end;background:#050505!important;color:#fff!important;border-color:#050505!important;border-bottom-right-radius:4px}
        .shell .message.theirs{align-self:flex-start;background:#fff!important;color:#080808!important;border-bottom-left-radius:4px}
        .shell .sender{font-size:11px;font-weight:800;letter-spacing:1px}
        .shell .message time{align-self:flex-end;font-size:10px}
        .shell .message.mine .sender,.shell .message.mine time{color:rgba(255,255,255,.7)!important}
        .shell .message.theirs .sender,.shell .message.theirs time{color:#777!important}
        .shell .message audio.voice-player{margin:4px 0 0}
        .shell .composer{display:flex;gap:10px;padding:0;border:0}
        .shell .composer input{flex:1}
        .shell .voice-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
        .shell .voice-button,.shell .danger{background:#fff!important;color:#050505!important;border:1px solid #cfcfcf!important;border-radius:14px!important;padding:12px 18px;font-size:13px;font-weight:700;letter-spacing:.5px;box-shadow:none}
        .shell .voice-button.recording{background:#e62946!important;color:#fff!important;border-color:#e62946!important}
        .shell .call-button{background:#050505!important;color:#fff!important;border-color:#050505!important}
        .shell .danger{color:#c4182f!important;border-color:#f0b9c1!important}
        .shell .call-status{font-size:13px;color:#555}
        .shell .actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
        .shell .status-text{margin:0;font-size:13px;color:#666!important}
        .shell .spinner{display:inline-block;width:14px;height:14px;margin-right:8px;vertical-align:-2px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:dc-spin .8s linear infinite}
        .shell .presence-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
        .shell .presence-heading h2{margin:4px 0 0;font-size:clamp(24px,3.5vw,34px);letter-spacing:-.04em;color:#050505!important}
        .shell .presence-total{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid #d8d8d8;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:1.5px;color:#111}
        .shell .presence-total i{display:block;width:8px;height:8px;border-radius:50%;background:#159447!important;box-shadow:none!important}
        .shell .presence-caption{margin:0;font-size:13px;color:#666!important}
        .shell .presence-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
        .shell .presence-person{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#fafafa!important;border:1px solid #e2e2e2!important;border-radius:14px!important}
        .shell .presence-avatar{position:relative;flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#050505!important;color:#fff!important}
        .shell .presence-avatar.is-online:after{content:"";position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;background:#159447;border:2px solid #fff}
        .shell .presence-name{flex:1;min-width:0;font-size:14px;font-weight:700;color:#080808!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .shell .presence-time{font-size:11px;color:#777!important;white-space:nowrap}
        .shell .presence-empty{font-size:14px;color:#777}
        @media(max-width:700px){.shell .name-form{grid-template-columns:1fr}.shell .name-form button{width:100%}.shell .room-forms{grid-template-columns:1fr}.shell .mode-tabs{display:flex;width:100%}.shell .mode-tabs button{flex:1;padding:11px 8px;font-size:12px}.shell .composer button{padding:14px 16px}.shell .message{max-width:88%}.shell .voice-button{flex:1}.shell .actions button{width:100%}.shell .presence-list{grid-template-columns:1fr}.shell .presence-heading{align-items:flex-start;flex-direction:column}}

        /* ===== Polish v2: fitted 3D, sticky tab-bar nav, smooth scroll motion ===== */
        html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
        .shell{overflow-x:clip}
        .shell img,.shell canvas,.shell audio{max-width:100%}
        .shell h1,.shell h2,.shell h3,.shell p{overflow-wrap:anywhere}
        .dc-home section[id]{scroll-margin-top:92px}
        .shell>.dc-progress{position:fixed;left:0;right:0;top:0;height:3px;z-index:80;pointer-events:none}
        .dc-progress i{display:block;height:100%;background:#050505;transform-origin:0 50%;transform:scaleX(0);will-change:transform}
        .shell>.topbar.dc-nav{position:sticky;top:max(8px,env(safe-area-inset-top));z-index:60;background:rgba(255,255,255,.78)!important;-webkit-backdrop-filter:saturate(1.5) blur(14px);backdrop-filter:saturate(1.5) blur(14px);transition:box-shadow .35s ease,background .35s ease}
        .shell>.topbar.dc-nav.is-stuck{background:rgba(255,255,255,.9)!important;box-shadow:0 10px 30px rgba(0,0,0,.12)!important}
        .dc-nav-links a:active,.dc-nav-links button:active,.dc-start:active{transform:scale(.97)}
        /* 3D art: fixed box so the canvas can never grow past the screen */
        .shell .dc-metal-art{position:relative;display:block;width:100%;max-width:100%;height:clamp(300px,42vw,520px);min-height:0;overflow:hidden;perspective:none;contain:layout paint;will-change:transform,opacity}
        .shell .dc-metal-art>div:first-child{position:absolute!important;inset:0;width:100%!important;height:100%!important}
        .shell .dc-metal-art canvas{display:block;width:100%!important;height:100%!important;min-height:0!important}
        .dc-art-shadow{left:12.5%}
        /* Hero entrance */
        @keyframes dc-rise{from{opacity:0;transform:translate3d(0,22px,0)}to{opacity:1;transform:none}}
        @keyframes dc-fadein{from{opacity:0}to{opacity:1}}
        .dc-hero-copy>*{animation:dc-rise .9s cubic-bezier(.22,1,.36,1) both}
        .dc-hero-copy>:nth-child(2){animation-delay:.08s}.dc-hero-copy>:nth-child(3){animation-delay:.16s}.dc-hero-copy>:nth-child(4){animation-delay:.24s}
        .dc-metal-art>div:first-child{animation:dc-fadein 1.2s ease .2s both}
        /* Scroll reveals */
        .dc-pre{opacity:0;transform:translate3d(0,26px,0);transition:opacity .8s cubic-bezier(.22,1,.36,1),transform .8s cubic-bezier(.22,1,.36,1)}
        .dc-pre-fade{opacity:0;transition:opacity 1s ease}
        .dc-pre.dc-in{opacity:1;transform:none}
        .dc-pre-fade.dc-in{opacity:1}
        /* Feature cards: calm slide-up, no blur, no 3D tilt */
        .dc-feature-card{opacity:0;transform:translate3d(0,32px,0) scale(.97);will-change:auto;transform-origin:50% 50%;transition:opacity .7s cubic-bezier(.22,1,.36,1),transform .7s cubic-bezier(.22,1,.36,1),background .45s,border-color .45s,box-shadow .45s}
        .dc-feature-card.is-on{opacity:1;transform:none}
        .dc-feat-icon{transform:scale(.7) rotate(-18deg);transition:transform .8s cubic-bezier(.34,1.56,.64,1) .12s,background .45s,color .45s}
        .dc-feature-card.is-on .dc-feat-icon{transform:none}
        .dc-feat-dot{box-sizing:content-box}
        .dc-feat-intro{top:104px}
        .dc-feat-rail i,.dc-feat-head{transition:none}
        .dc-features-static .dc-feat-icon{transform:none!important}
        @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.dc-hero-copy>*,.dc-metal-art>div:first-child{animation:none!important}.dc-pre,.dc-pre-fade{opacity:1!important;transform:none!important}}
        /* Phone layout: compact, one-screen hero, bottom-bar style nav */
        @media(max-width:800px){
          .dc-feat-intro{position:static!important}
          .dc-home-features{padding:40px 0 44px!important}
          .dc-feat-list{gap:22px!important;padding:6px 0 4vh 34px!important}
          .dc-feat-rail{left:11px;bottom:4vh}
          .dc-feat-dot{left:-31px!important;top:24px!important}
          .dc-feature-card{padding:16px!important;gap:12px!important;border-radius:18px!important}
          .dc-feature-card:after{font-size:56px;right:14px;bottom:4px}
          .dc-feature-card h3{font-size:17px!important;margin:6px 0!important}
          .dc-feature-card p{font-size:14px;line-height:1.55}
          .dc-feat-icon{width:42px;height:42px;border-radius:13px}
        }
        @media(max-width:700px){
          .shell{padding:8px 12px max(20px,env(safe-area-inset-bottom))!important}
          .dc-landing-hero{padding:26px 2px 6px!important;min-height:0!important;gap:0!important}
          .dc-hero-copy h1{font-size:clamp(54px,16.5vw,92px)!important;margin:14px 0 16px!important}
          .dc-hero-copy .eyebrow{font-size:10px;letter-spacing:2px}
          .dc-hero-copy p{font-size:15.5px!important;padding-left:14px!important}
          .dc-start{width:100%;justify-content:space-between;margin-top:20px}
          .dc-start>span:nth-child(2){flex:1;text-align:left}
          .shell .dc-metal-art{height:clamp(230px,68vw,330px);margin-top:4px}
          .dc-about{padding:34px 0!important}
          .dc-home-features h2,.dc-about h2{font-size:clamp(32px,10vw,44px);margin:8px 0 18px}
          .dc-about p{font-size:15.5px!important}
          .quote-card{margin:8px 0 18px!important}
          .dc-bottom-logo{font-size:min(10.6vw,78px)!important;white-space:nowrap!important;margin:14px auto 18px!important}
          .shell footer{display:flex;flex-direction:column;gap:6px;text-align:center;font-size:12px}
        }
        @media(max-width:600px){
          .shell>.topbar.dc-nav{padding:4px!important;min-height:0!important;border-radius:22px!important;gap:0!important}
          .dc-nav-links{width:100%;padding:2px;gap:2px;border:0!important;background:transparent!important}
          .dc-nav-links a,.dc-nav-links button{flex:1;flex-direction:column;justify-content:center;gap:3px!important;padding:8px 2px!important;border-radius:17px;line-height:1}
          .dc-nav-links a span,.dc-nav-links button span{font-size:11px!important}
        }

        /* ===== Slide-to-start + small top-right 3D on phones ===== */
        .dc-slide{--p:0;position:relative;margin-top:20px;width:min(100%,360px);height:64px;border-radius:40px;background:#050505;color:#fff;overflow:hidden;box-shadow:0 8px 20px #0002;-webkit-user-select:none;user-select:none;touch-action:pan-y;transition:box-shadow .35s}
        .dc-slide-fill{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(90deg,rgba(255,255,255,.03),rgba(255,255,255,.2));transform-origin:0 50%;transform:scaleX(var(--p));pointer-events:none}
        .dc-slide-label{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding-left:52px;pointer-events:none;opacity:calc(1 - var(--p) * 1.5);transform:translate3d(calc(var(--p) * 26px),0,0)}
        .dc-slide-label b{font-size:16px;font-weight:700;letter-spacing:.01em}
        .dc-slide-sub{font-style:normal;font-size:10px;font-weight:700;letter-spacing:.2em;background:linear-gradient(90deg,rgba(255,255,255,.3) 0%,#fff 50%,rgba(255,255,255,.3) 100%);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:dc-shimmer 2.2s linear infinite}
        @keyframes dc-shimmer{from{background-position:200% 0}to{background-position:-200% 0}}
        .dc-slide-end{position:absolute;right:8px;top:8px;width:48px;height:48px;border-radius:50%;border:1px dashed rgba(255,255,255,.35);display:grid;place-items:center;color:rgba(255,255,255,.75);opacity:calc(.95 - var(--p) * .7);pointer-events:none}
        .dc-slide-knob{position:absolute;left:8px;top:8px;width:48px;height:48px;border-radius:50%;border:0;padding:0;background:#fff;color:#050505;display:grid;place-items:center;cursor:grab;touch-action:none;z-index:2;box-shadow:0 4px 14px rgba(0,0,0,.4);will-change:transform}
        .dc-slide-knob svg{transform:rotate(calc(var(--p) * -14deg))}
        .dc-slide-knob:focus-visible{outline:2px solid #fff;outline-offset:3px}
        .dc-slide-done{position:absolute;inset:0;display:grid;place-items:center;color:#050505;font-weight:700;letter-spacing:.04em;opacity:0;transition:opacity .3s .12s;pointer-events:none}
        .dc-slide.is-done{box-shadow:0 0 0 8px rgba(5,5,5,.08),0 16px 44px rgba(0,0,0,.35)}
        .dc-slide.is-done .dc-slide-fill{transform:scaleX(1);background:#fff;transition:transform .35s cubic-bezier(.22,1,.36,1),background .35s}
        .dc-slide.is-done .dc-slide-knob{opacity:0;transition:opacity .2s}
        .dc-slide.is-done .dc-slide-done{opacity:1}
        @media(prefers-reduced-motion:reduce){.dc-slide-sub{animation:none;color:rgba(255,255,255,.7);-webkit-text-fill-color:currentColor}}
        @media(max-width:700px){
          .dc-landing-hero{position:relative}
          .shell .dc-metal-art{position:absolute!important;top:44px;right:-6px;width:min(40vw,160px);height:min(34vw,132px);margin:0;z-index:1}
          .dc-art-shadow{display:none}
          .dc-hero-copy{z-index:3}
          .dc-slide{width:100%}
        }
      `}</style>
      <header className="topbar dc-nav" ref={navRef}>
        <nav className="dc-nav-links" aria-label="Main navigation">
          <button className={view === "home" ? "selected" : ""} onClick={() => { setView("home"); window.scrollTo({top:0,behavior:"smooth"}); }}><IconHome /> <span>Home</span></button>
          <a href="#features" onClick={(e) => goToSection(e, "features")}><IconFeatures /> <span>Features</span></a>
          <a href="#about" onClick={(e) => goToSection(e, "about")}><IconAbout /> <span>About</span></a>
          <a href="https://t.me/Tivoxs" target="_blank" rel="noopener noreferrer"><IconMail /> <span>Contact</span></a>
        </nav>
      </header>

      {view === "home" && (
        <div className="dc-home" id="home">
          <section className="dc-landing-hero">
            <div className="dc-hero-copy">
              <div className="eyebrow">ANONYMOUS · REAL-TIME · SECURE</div>
              <h1>DEVIL<br/>CHATS</h1>
              <p>Meet strangers, make friends,<br/>or create your own private chat room.</p>
              <SlideToStart onOpen={() => { setView("chat"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
            </div>
            <div className="dc-metal-art" ref={artRef} aria-label="Animated reflective silver 3D sculpture with floating droplets">
              <SafeBoundary><Canvas camera={{ position: [0, 0, 4.6], fov: 42 }} dpr={[1, 1.5]} frameloop={artVisible ? "always" : "never"} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}>
                <ambientLight intensity={1.15} />
                <directionalLight position={[4, 5, 5]} intensity={3.2} />
                <directionalLight position={[-4, -2, 3]} intensity={2.4} />
                <pointLight position={[0, 2, -3]} intensity={2.5} />
                <Suspense fallback={null}>
                  <ChromeSculpture />
                  <Environment preset="studio" />
                </Suspense>
              </Canvas></SafeBoundary>
              <div className="dc-art-shadow"/>
            </div>
          </section>
          <section
            className={`dc-home-features ${staticFeatures ? "dc-features-static" : ""}`}
            id="features"
            ref={featuresRef}
          >
            <div className="dc-feat-layout">
              <div className="dc-feat-intro" data-reveal="up">
                <div className="eyebrow">WHAT YOU CAN DO</div><h2>Features</h2>
              </div>
              <div className="dc-feat-list" ref={trackRef}>
                <div className="dc-feat-rail" aria-hidden="true"><i ref={barRef} /></div>
                <span className="dc-feat-head" ref={headRef} aria-hidden="true" />
                {FEATURES.map(([num, title, text], i) => (
                  <article className="dc-feature-card" key={num} data-num={num}>
                    <span className="dc-feat-dot" aria-hidden="true" />
                    <div className="dc-feat-icon">{FEATURE_ICONS[i]}</div>
                    <div className="dc-feat-body"><b>{num}</b><h3>{title}</h3><p>{text}</p></div>
                  </article>
                ))}
              </div>
            </div>
          </section>
          <section className="dc-about" id="about" data-reveal="up"><div className="eyebrow">ABOUT THE COMMUNITY</div><h2>Talk to someone.<br/>Be anyone.</h2><p>Devil Chats is an anonymous chatting space made to help people meet, talk and build new connections. Start a random conversation or create a private room for people you choose. Be respectful, protect your privacy and keep conversations friendly.</p><a href="https://t.me/Tivoxs" target="_blank" rel="noopener noreferrer">Contact Admin ↗</a></section>
          <section className="quote-card" aria-label="Ashu quote" data-reveal="up"><div className="quote-copy">No need to grieve over those who left—move on, meet new people, and let the past fade away.<strong>~ ASHU</strong></div><span className="quote-orbit" aria-hidden="true"/><span className="quote-shape quote-sphere"/><span className="quote-shape quote-triangle"/><span className="quote-shape quote-drop"/><span className="quote-shape quote-dot"/></section>
          <div className="dc-bottom-logo" aria-label="Devil Chats 3D logo" data-reveal="fade">DEVIL CHATS</div>
          <footer><span>DEVIL CHATS © {new Date().getFullYear()}</span><span>Be respectful. Stay safe. Keep it human.</span></footer>
        </div>
      )}

      {view === "chat" && auth.status !== "in" && (auth.status === "loading" ? <p style={{ textAlign: "center", color: "#666" }}>Loading…</p> : <AuthGate onBanned={auth.markBanned} />)}
      {view === "chat" && auth.status === "in" && <>
      <div className="dc-chat-heading"><button onClick={() => setView("home")}>← Home</button><h1>DEVIL CHATS</h1><span>PUBLIC & PRIVATE CHAT ROOMS</span><button onClick={() => { void supabase.auth.signOut(); setView("home"); }}>Log out</button></div>
      <section className="name-card">
        <form onSubmit={saveDisplayName} className="name-form">
          <label htmlFor="display-name">YOUR CHAT NAME</label>
          <input id="display-name" value={nameDraft} onChange={e => setNameDraft(e.target.value)} placeholder="Choose a display name" maxLength={24} />
          <button type="submit" disabled={!userId || !nameDraft.trim()}>SAVE NAME</button>
        </form>
        <span className="name-hint">This name is shown to other people. You can use a nickname.</span>
        {nameStatus && <span className={`name-status ${nameStatus === "Name saved successfully!" ? "success" : ""}`}>{nameStatus}</span>}
      </section>

      <section className="chat-card">
        <div className="mode-tabs">
          <button className={mode === "random" ? "active" : ""} onClick={() => { setMode("random"); leaveChat(); }}>PUBLIC ROOM</button>
          <button className={mode === "private" ? "active" : ""} onClick={() => { setMode("private"); leaveChat(); }}>PRIVATE ROOM</button>
        </div>

        {mode === "private" && !room && (
          <div className="room-setup">
            <div className="room-intro"><h2>Your room. Your people.</h2><p>Create a room and share its code + password, or join a friend's room.</p></div>
            <div className="room-forms">
              <form onSubmit={createRoom} className="room-form">
                <h3>CREATE A ROOM</h3>
                <input value={roomName} onChange={e => setRoomName(e.target.value)} placeholder="Room name" maxLength={40} required />
                <input value={roomPassword} onChange={e => setRoomPassword(e.target.value)} placeholder="Set password (min. 4 characters)" type="password" minLength={4} required />
                <button className="primary" disabled={busy || !userId}>CREATE PRIVATE ROOM</button>
              </form>
              <form onSubmit={joinRoom} className="room-form">
                <h3>JOIN A ROOM</h3>
                <input value={roomCode} onChange={e => setRoomCode(e.target.value)} placeholder="Enter room code" maxLength={10} required />
                <input value={joinPassword} onChange={e => setJoinPassword(e.target.value)} placeholder="Enter room password" type="password" required />
                <button className="primary secondary-button" disabled={busy || !userId}>JOIN WITH PASSWORD</button>
              </form>
            </div>
          </div>
        )}

        <div className="card-head">
          <div><div className="card-title">{room ? room.room_name : mode === "private" ? "Private room chat" : "Stranger chat"}</div><div className="subline">Your identity stays private to other users.</div></div>
          <div className={`state ${connected ? "online" : ""}`}><i />{connected ? "CONNECTED" : "NOT CONNECTED"}</div>
        </div>

        {room && (
          <div className="room-share">
            <div><small>ROOM CODE</small><strong>{room.room_code}</strong></div>
            <p>Share this code <b>and your room password</b> with invited people. Keep the password private.</p>
          </div>
        )}

        <div className="chat-window">
          {!connected ? (
            <div className="empty-state"><div className="orbit"><span>?</span></div><h2>{mode === "private" ? "A private space for your circle." : "Someone out there is waiting."}</h2><p>{mode === "private" ? "Create a room or join one with a room code and password." : "Tap the button below to find a random chat partner."}</p></div>
          ) : (
            <div className="messages">
              <div className="system-note">Stay respectful. Never share passwords, financial details, or personal information.</div>
              {messages.map((m) => (
                <div key={m.id} className={`message ${m.sender_id === userId ? "mine" : "theirs"}`}>
                  <span className="sender">{m.sender_id === userId ? displayName || "YOU" : presenceList.find(p => p.user_id === m.sender_id)?.anon_name || "MEMBER"}</span>{m.body.startsWith("__VOICE__:") ? (voiceUrls[m.id] ? <audio className="voice-player" controls preload="none" src={voiceUrls[m.id]} /> : <p>Loading voice message…</p>) : <p>{m.body}</p>}
                  <time>{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {connected && (
          <>
            <form className="composer" onSubmit={sendMessage}>
              <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message..." maxLength={1000} aria-label="Message" />
              <button className="send" type="submit" disabled={!draft.trim()}>SEND ↗</button>
            </form>
            <div className="voice-toolbar">
              <button className={recording ? "voice-button recording" : "voice-button"} onClick={recording ? stopRecording : startRecording} type="button">{recording ? "■ STOP RECORDING" : "🎙 VOICE MESSAGE"}</button>
              {callState === "idle" && <button className="voice-button call-button" onClick={startVoiceCall} type="button">☎ LIVE VOICE CALL</button>}
              <audio ref={remoteAudioRef} autoPlay playsInline />
              {callState !== "idle" && <span className="call-status">{callState === "calling" ? `Calling ${callPeerName || "member"}…` : `Voice call · ${callPeerName || "connecting"}`}</span>}
            </div>
          </>
        )}

        <div className="actions">
          {mode === "random" && !connected && <button className="primary" onClick={findPartner} disabled={!userId || busy}>{busy ? <><span className="spinner" /> FINDING A STRANGER</> : "START ANONYMOUS CHAT"}</button>}
          {connected && <button className="danger" onClick={leaveChat}>LEAVE CHAT</button>}
          <p className="status-text">{status}</p>
        </div>
      </section>


      <section className="presence-card">
        <div className="presence-heading">
          <div><span className="eyebrow">COMMUNITY PULSE</span><h2>Who's around?</h2></div>
          <span className="presence-total"><i /> {presenceList.filter(p => Date.now() - new Date(p.last_seen).getTime() < 90000).length} ONLINE</span>
        </div>
        <p className="presence-caption">Anonymous visitors seen recently. Online status updates about every 30 seconds.</p>
        <div className="presence-list">
          {presenceList.filter(p => Date.now() - new Date(p.last_seen).getTime() < 90000).length === 0 ? <span className="presence-empty">No one is online right now.</span> : presenceList.filter(p => Date.now() - new Date(p.last_seen).getTime() < 90000).map(p => {
            const online = true;
            return <div className="presence-person" key={p.user_id}>
              <span className={`presence-avatar ${online ? "is-online" : ""}`}>{p.anon_name.slice(-2)}</span>
              <span className="presence-name">{p.anon_name}</span>
              <span className="presence-time">{relativeActive(p.last_seen)}</span>
            </div>;
          })}
        </div>
      </section>
      </>}


    </main>
  );
}
