export default function BanScreen() {
  return (
    <div role="alert" style={{ position: "fixed", inset: 0, zIndex: 10000, background: "#000", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
      <div>
        <h1 style={{ margin: 0, color: "#ff1f1f", fontWeight: 900, textTransform: "uppercase", fontSize: "clamp(30px,8vw,84px)", lineHeight: 1.05, letterSpacing: "-.02em" }}>
          YOU&apos;RE BANNED BY ADMIN
        </h1>
        <p style={{ margin: "18px auto 0", maxWidth: 420, color: "#8a8a8a", fontSize: 15, lineHeight: 1.5 }}>
          Your access to DEVIL CHATS has been restricted by an administrator.
        </p>
      </div>
    </div>
  );
}
