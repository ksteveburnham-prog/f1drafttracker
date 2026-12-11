import { Svg, type IconProps } from "./Svg";

/** Hex wheel nut. */
export default function WheelNut(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3 19.8 7.5v9L12 21l-7.8-4.5v-9Z" />
      <circle cx="12" cy="12" r="3.6" />
      <path d="M12 3v2.2M19.8 16.5l-1.9-1.1M4.2 16.5l1.9-1.1" />
    </Svg>
  );
}
