import { Svg, type IconProps } from "./Svg";

/** Pole grid slot: picks first. */
export default function PoleSlot(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 13V5h7" />
      <path d="M12.5 21v-8h7" />
      <path d="m8 8.5 3-1.5v4.5Z" fill="currentColor" />
    </Svg>
  );
}
