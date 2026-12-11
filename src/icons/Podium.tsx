import { Svg, type IconProps } from "./Svg";

/** Three-step podium. */
export default function Podium(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 20v-6h6V9h6v7h6v4H3Z" />
      <path d="M11.2 11.6 12.4 11v3.6" />
    </Svg>
  );
}
