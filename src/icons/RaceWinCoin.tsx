import { Svg, type IconProps } from "./Svg";

/** Coin with a chequered edge: race-win money. */
export default function RaceWinCoin(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" strokeDasharray="2.2 2.25" strokeWidth={2.5} strokeLinecap="butt" />
      <circle cx="12" cy="12" r="5.5" />
      <rect x="10" y="10" width="2" height="2" fill="currentColor" stroke="none" />
      <rect x="12" y="12" width="2" height="2" fill="currentColor" stroke="none" />
    </Svg>
  );
}
