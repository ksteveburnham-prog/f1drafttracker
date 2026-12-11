import { Svg, type IconProps } from "./Svg";

/** Pit-stop wheel gun. */
export default function WheelGun(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 8.5h10.5a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-3l-1.3 6H6.3l1-6H3Z" />
      <path d="M15.5 10h3v3h-3M18.5 9h2.5v5h-2.5" />
      <path d="M4.5 13.5c-1.8 1.6-1.6 4.4.5 6" />
    </Svg>
  );
}
