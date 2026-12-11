import { ACCENT, Svg, type IconProps } from "./Svg";

export interface StartLightsProps extends IconProps {
  /** How many of the five lights are lit (0–5). */
  lit?: number;
  /** Race day: all five lit and pulsing. */
  pulse?: boolean;
}

/** Lights lit for a countdown (brief §6.2): one light at 5+ days out, one
 * more each day after that, all five on race day. */
export function lightsForCountdown(msUntilRace: number): number {
  const days = Math.floor(Math.max(0, msUntilRace) / 86400000);
  if (days >= 5) return 1;
  if (days >= 3) return 2;
  return 5 - days; // 2 days → 3, 1 day → 4, race day → 5
}

/** Five start lights on a gantry. */
export default function StartLights({ lit = 0, pulse = false, ...props }: StartLightsProps) {
  const xs = [4.4, 8.2, 12, 15.8, 19.6];
  return (
    <Svg {...props}>
      <path d="M12 7V3.5" />
      <rect x="2" y="7" width="20" height="10" rx="2.2" />
      {xs.map((cx, i) => (
        <circle
          key={cx}
          cx={cx}
          cy="12"
          r="1.55"
          fill={i < lit ? ACCENT.red : "none"}
          stroke={i < lit ? ACCENT.red : "currentColor"}
          strokeWidth={i < lit ? 1 : 1.25}
          style={pulse && i < lit ? { animation: "lightPulse 1.1s ease-in-out infinite" } : undefined}
        />
      ))}
    </Svg>
  );
}
