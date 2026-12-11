import type { CSSProperties } from "react";

// Real country flags from flag-icons (MIT, https://github.com/lipis/flag-icons).
// Only the flags the 2027 calendar uses are bundled.
const FLAGS = import.meta.glob<string>(
  "../../node_modules/flag-icons/flags/4x3/{ae,at,au,az,be,bh,br,ca,cn,es,gb,hu,it,jp,mc,mx,pt,qa,sa,sg,tr,us}.svg",
  { eager: true, query: "?url", import: "default" },
);

export function flagUrl(countryCode: string): string | null {
  const key = Object.keys(FLAGS).find(k => k.endsWith(`/${countryCode.toLowerCase()}.svg`));
  return key ? FLAGS[key] : null;
}

export interface CountryFlagProps {
  code: string; // ISO 3166-1 alpha-2
  size?: number; // height in px; width is 4:3
  title?: string;
  className?: string;
  style?: CSSProperties;
}

export default function CountryFlag({ code, size = 16, title, className, style }: CountryFlagProps) {
  const url = flagUrl(code);
  const box: CSSProperties = {
    width: Math.round((size * 4) / 3), height: size, borderRadius: 2, flexShrink: 0, display: "inline-block",
    boxShadow: "0 0 0 1px rgba(255,255,255,.14)", objectFit: "cover", verticalAlign: "middle", ...style,
  };
  if (!url) return <span className={className} style={{ ...box, background: "rgb(38,38,43)" }} title={title ?? code} />;
  return <img src={url} alt={title ?? code} title={title} className={className} style={box} />;
}
