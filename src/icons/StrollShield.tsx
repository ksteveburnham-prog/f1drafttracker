import { Svg, type IconProps } from "./Svg";

/** Shield with a 6: the Stroll rule. */
export default function StrollShield(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3 19.5 6v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6Z" />
      <path d="M14 8.4a2.6 2.6 0 0 0-2-1c-1.8 0-2.9 1.6-2.9 4.3 0 2.1 1 3.4 2.8 3.4 1.5 0 2.6-1.1 2.6-2.6s-1-2.5-2.5-2.5c-1.2 0-2.2.7-2.8 1.7" />
    </Svg>
  );
}
