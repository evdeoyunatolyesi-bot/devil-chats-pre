"use client";

import Link from "next/link";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, MeshTransmissionMaterial, ContactShadows } from "@react-three/drei";
import { Suspense, useRef } from "react";
import * as THREE from "three";

function LiquidCore() {
  const core = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Group>(null);
  useFrame((state, delta) => {
    if (core.current) {
      core.current.rotation.y += delta * 0.12;
      core.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.28) * 0.12;
    }
    if (ring.current) ring.current.rotation.z += delta * 0.08;
  });
  return <group>
    <Float speed={1.15} rotationIntensity={0.22} floatIntensity={0.45}>
      <mesh ref={core} scale={[1.18, 1.18, 0.78]}>
        <icosahedronGeometry args={[1, 5]} />
        <MeshTransmissionMaterial backside samples={8} resolution={512} thickness={1.15} roughness={0.08} chromaticAberration={0.035} anisotropy={0.35} distortion={0.22} distortionScale={0.28} temporalDistortion={0.12} metalness={0.72} color="#d8dce2" />
      </mesh>
      <group ref={ring}>
        <mesh rotation={[1.1, 0.3, 0.2]}><torusGeometry args={[1.62, 0.018, 12, 180]} /><meshStandardMaterial color="#e7e9ed" metalness={1} roughness={0.2} /></mesh>
        <mesh rotation={[0.4, 1.1, 0.8]}><torusGeometry args={[1.78, 0.009, 8, 180]} /><meshStandardMaterial color="#8c929b" metalness={1} roughness={0.24} /></mesh>
      </group>
    </Float>
    {Array.from({ length: 17 }).map((_, i) => <Float key={i} speed={0.7 + (i % 4) * 0.25} floatIntensity={0.6} rotationIntensity={0.5}>
      <mesh position={[Math.sin(i * 8.2) * (1.45 + (i % 3) * 0.18), Math.cos(i * 5.7) * (1.25 + (i % 4) * 0.13), Math.sin(i * 2.4) * 0.8]} scale={0.025 + (i % 4) * 0.014}>
        <sphereGeometry args={[1, 24, 24]} /><meshPhysicalMaterial color="#f5f7fa" metalness={0.2} roughness={0.02} transmission={0.94} thickness={0.8} ior={1.33} />
      </mesh>
    </Float>)}
    <ContactShadows position={[0, -1.8, 0]} opacity={0.32} scale={6} blur={2.5} far={4} />
  </group>;
}

function Scene() {
  return <Canvas camera={{ position: [0, 0, 5.4], fov: 38 }} dpr={[1, 1.7]} gl={{ antialias: true, alpha: true }}>
    <ambientLight intensity={0.9} /><directionalLight position={[4, 5, 4]} intensity={3.2} /><pointLight position={[-4, -2, 3]} intensity={2.4} color="#aeb8c7" />
    <Suspense fallback={null}><LiquidCore /><Environment preset="studio" /></Suspense>
  </Canvas>;
}

export default function LandingPage() {
  return <main className="landing">
    <header className="nav-wrap"><Link href="/" className="wordmark">DEVIL<span>CHATS</span><i>®</i></Link><nav><a href="#home">Home</a><a href="#features">Features</a><a href="#about">About</a><a href="https://t.me/Tivoxs" target="_blank" rel="noreferrer">Contact</a></nav><Link className="nav-cta" href="/chat">Enter <span>↗</span></Link></header>
    <section id="home" className="hero"><div className="hero-copy"><div className="eyebrow"><span className="live-dot"/> ANONYMOUS • REAL CONNECTIONS</div><h1>Meet strangers.<br/><em>Keep it real.</em></h1><p className="hero-sub">A quiet corner of the internet to talk freely, meet new people and share a moment — without putting your identity first.</p><div className="hero-actions"><Link href="/chat" className="primary-cta">Start chatting <span>↗</span></Link><a href="#about" className="text-cta">Discover the experience <span>↓</span></a></div><div className="hero-footnote"><span>01 / 04</span><span>NO PROFILES. NO PRESSURE.</span></div></div>
      <div className="visual-stage"><div className="stage-grid"/><div className="orbit-label label-top">FIG. 01 — LIQUID METAL</div><div className="scene"><Scene/></div><div className="orbit-label label-bottom">A DIFFERENT KIND OF CONNECTION</div><div className="side-index">D C — 001</div></div></section>
    <section className="ticker" aria-label="Site principles"><div>ANONYMITY <b>✳</b> CONNECTION <b>✳</b> OPEN CONVERSATIONS <b>✳</b> NEW PERSPECTIVES <b>✳</b> ANONYMITY <b>✳</b></div></section>
    <section id="features" className="feature-section"><div className="section-kicker">WHAT MAKES US DIFFERENT <span>02 — FEATURES</span></div><div className="feature-heading"><h2>Less noise.<br/><em>More human.</em></h2><p>Everything you need to start a conversation. Nothing you need to pretend.</p></div><div className="feature-grid"><article><span>01</span><div className="feature-symbol">◉</div><h3>Stay anonymous</h3><p>Choose a display name and keep your personal identity private.</p></article><article><span>02</span><div className="feature-symbol">⌘</div><h3>Find your space</h3><p>Meet someone new or create a private room with a password.</p></article><article><span>03</span><div className="feature-symbol">)))</div><h3>Talk your way</h3><p>Send messages, voice notes and connect through voice calls.</p></article></div></section>
    <section id="about" className="manifesto"><div className="manifesto-top"><span>03 — A SMALL REMINDER</span><span>DEVIL CHATS / EST. 2026</span></div><div className="quote-mark">“</div><blockquote>No need to grieve over those who left—move on, meet new people, and let the past fade away.</blockquote><div className="quote-author">— ASHU</div><div className="manifesto-bottom"><span>THE NEXT CONVERSATION COULD CHANGE YOUR DAY.</span><Link href="/chat">START A CONVERSATION ↗</Link></div></section>
    <footer className="footer"><div className="footer-brand">DEVIL<br/><span>CHATS</span></div><div className="footer-meta"><span>ANONYMOUS BY CHOICE.</span><span>© {new Date().getFullYear()} DEVIL CHATS</span></div><a href="https://t.me/Tivoxs" target="_blank" rel="noreferrer" className="footer-contact">CONTACT ADMIN ↗</a></footer>
  </main>;
}
