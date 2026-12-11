import { Svg, type IconProps, ACCENT } from "./Svg";

/** Stopwatch with a purple hand: fastest lap. */
export default function Stopwatch(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M9.5 2.75h5M12 2.75V6" />
      <path d="m18.4 6.6 1.3-1.3" />
      <path d="m12 13.5 3.4-3.4" stroke={ACCENT.purple} strokeWidth={2.25} />
      <circle cx="12" cy="13.5" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}
