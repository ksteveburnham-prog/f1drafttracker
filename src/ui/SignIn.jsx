// Sign in by emailed link.
import { useEffect, useState } from "react";
import { linkError, sendLink } from "../lib/auth";
import { Banner, C, FONT } from "./kit";
import { useLeague } from "./league";

export default function SignIn({ onClose }) {
  const { me } = useLeague();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const [error, setError] = useState(linkError);
  useEffect(() => { if (me) onClose(); }, [me]); // signed in, perhaps from the link in another tab
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await sendLink(email);
      setSentTo(email.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const button = { background: C.red, border: "none", borderRadius: 10, padding: "13px 18px", color: "#fff", fontFamily: FONT.label, fontWeight: 700, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 };

  return (
    <div onClick={e => { if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(0,0,0,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <form role="dialog" aria-modal="true" aria-label="Sign in" onSubmit={submit} style={{ width: "100%", maxWidth: 400, background: C.bg, border: `1px solid ${C.borderStrong}`, borderRadius: 16, padding: 24, display: "flex", flexDirection: "column", gap: 16, color: C.textBody }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <b style={{ fontFamily: FONT.display, fontSize: 16, letterSpacing: "0.06em", color: C.textPrimary }}>SIGN IN</b>
          <button type="button" onClick={onClose} style={{ background: "none", border: "none", color: C.textMuted, cursor: "pointer", fontFamily: FONT.body, fontSize: 14, padding: 6 }}>Close</button>
        </div>
        {error && <Banner kind="error">{error}</Banner>}
        {sentTo ? (
          <span style={{ fontSize: 15, lineHeight: 1.5 }}>We emailed a link to <b style={{ color: C.textPrimary }}>{sentTo}</b>. Open it on this device to sign in.</span>
        ) : (
          <>
            <span style={{ fontSize: 14, lineHeight: 1.5, color: C.textMuted }}>Players get a sign-in link by email. You stay signed in on this device.</span>
            <input
              type="email" required autoFocus autoComplete="email" aria-label="Email address" placeholder="Email address"
              value={email} onChange={e => setEmail(e.target.value)}
              style={{ background: "rgba(0,0,0,.35)", border: `1px solid ${C.borderStrong}`, borderRadius: 10, padding: "13px 14px", color: C.textPrimary, fontFamily: FONT.body, fontSize: 16 }}
            />
            <button type="submit" disabled={busy} style={button}>{busy ? "Sending…" : "Email me a link"}</button>
          </>
        )}
      </form>
    </div>
  );
}
