import { Svg, type IconProps } from "./Svg";

/** Coin with a chequered edge: race-win money. */
export default function RaceWinCoin(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9.25" strokeWidth={1.5} />
      <circle cx="12" cy="12" r="7.6" strokeWidth={2.6} strokeDasharray="2.984 2.984" strokeLinecap="butt" />
      <circle cx="12" cy="12" r="5.9" strokeWidth={1.25} />
      <path d="M12 9.2v5.6M13.6 10.3c-.3-.6-.9-.9-1.6-.9-.9 0-1.6.5-1.6 1.2 0 1.6 3.3.9 3.3 2.6 0 .7-.7 1.3-1.7 1.3-.8 0-1.4-.4-1.7-1" strokeWidth={1.25} />
    </Svg>
  );
}
