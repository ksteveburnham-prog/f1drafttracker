// Dev-only icon sheet at /icons (brief §6.1.4): every icon at 16, 20, 24 and
// 32px on the dark background, with its name and usage rule.
import { AppMark } from "../icons";
import IconKey from "./IconKey";
import { C, FONT } from "./kit";

export default function IconSheet() {
  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.textBody, fontFamily: FONT.body, padding: "28px 24px 60px" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <AppMark size={30} style={{ color: C.red }} />
          <span style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 20, letterSpacing: "0.1em", color: C.textPrimary }}>ICON SHEET <span style={{ color: C.red }}>2027</span></span>
          <span style={{ marginLeft: "auto", fontSize: 12, color: C.textFaint }}>24×24 grid · 1.75px stroke · round caps · currentColor · dev only</span>
        </div>
        <IconKey sizes={[16, 20, 24, 32]} />
      </div>
    </div>
  );
}
