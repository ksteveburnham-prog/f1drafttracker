import { Svg, type IconProps, ACCENT } from "./Svg";

/** Speedometer with the needle at the redline: top speed. */
export default function Speedometer(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0" />
      <path d="M18.4 9.1a8.5 8.5 0 0 1 1.4 8.4" stroke={ACCENT.red} strokeWidth={2.25} />
      <path d="M6.6 9.2l1.3 1M12 5.5v1.6M3.8 13h1.6" />
      <path d="M12 15 18 10.6" />
      <circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none" />
    </Svg>
  );
}
