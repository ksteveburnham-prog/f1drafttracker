import { Svg, type IconProps } from "./Svg";

/** One arrow passing another: most places gained. */
export default function OvertakeArrows(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 20v-8.5M5.5 14 8 11.5l2.5 2.5" />
      <path d="M15.5 20V4M13 6.5 15.5 4 18 6.5" />
    </Svg>
  );
}
