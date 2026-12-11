import { Svg, type IconProps } from "./Svg";

/** Pit garage with a roller door. */
export default function GarageDoor(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 9.5 12 5l9 4.5" />
      <path d="M5 8.5V20M19 8.5V20M3.5 20h17" />
      <path d="M7.5 20v-8.5h9V20" />
      <path d="M7.5 14.3h9M7.5 17.1h9" />
    </Svg>
  );
}
