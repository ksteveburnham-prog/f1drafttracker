import type { FormLevel, FormTrend } from "../rules/form";
import { ACCENT, Svg, type IconProps } from "./Svg";

export interface FormGaugeProps extends IconProps {
  level: FormLevel; // 0 = no completed race (empty outline)
  color: string; // team colour
  trend?: FormTrend | null;
  dnf?: boolean;
}

const CX = 12, CY = 13, R = 8;
const START = 210, SWEEP = 240, SEGMENTS = 6, GAP = 6; // degrees

/** Lift dark team colours (Cadillac, Williams, Ferrari) so the gauge reads on
 * the dark background; the hue stays the team's. */
export function legible(color: string): string {
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return color;
  const [r, g, b] = m.slice(1, 4).map(Number);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum >= 0.35) return color;
  const t = Math.min(0.6, 0.35 - lum + 0.3); // how far to blend toward white
  const mix = (c: number) => Math.round(c + (255 - c) * t);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}

function point(deg: number) {
  const rad = (deg * Math.PI) / 180;
  return [CX + R * Math.cos(rad), CY - R * Math.sin(rad)];
}

function arc(from: number, to: number) {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** Constructor form gauge (brief §6.3): a six-segment arc in the team colour,
 * a trend arrow and a red DNF dot. Replaces the 2026 emoji scale. */
export default function FormGauge({ level, color, trend = null, dnf = false, ...props }: FormGaugeProps) {
  const seg = SWEEP / SEGMENTS;
  const fill = legible(color);
  return (
    <Svg {...props}>
      {Array.from({ length: SEGMENTS }, (_, i) => {
        const from = START - i * seg - (i === 0 ? 0 : GAP / 2);
        const to = START - (i + 1) * seg + (i === SEGMENTS - 1 ? 0 : GAP / 2);
        const filled = i < level;
        return (
          <path
            key={i}
            d={arc(from, to)}
            stroke={filled ? fill : "currentColor"}
            strokeOpacity={filled ? 1 : level === 0 ? 0.55 : 0.28}
            strokeWidth={filled ? 2.6 : 1.75}
            strokeDasharray={level === 0 ? "1.2 1.6" : undefined}
            strokeLinecap={filled ? "butt" : "round"}
          />
        );
      })}
      {trend === "up" && <path d="m9.5 17 2.5-2.5 2.5 2.5M12 14.5V20" stroke={ACCENT.green} />}
      {trend === "down" && <path d="m9.5 17.5 2.5 2.5 2.5-2.5M12 20v-5.5" stroke={ACCENT.red} />}
      {trend === "steady" && <path d="M9.5 17.5h5" stroke={ACCENT.grey} />}
      {dnf && <circle cx="20.3" cy="4.2" r="2.1" fill={ACCENT.red} stroke="none" />}
    </Svg>
  );
}
