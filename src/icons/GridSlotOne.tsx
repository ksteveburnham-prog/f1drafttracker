import { Svg, type IconProps } from "./Svg";

/** Grid slot with a 1: pole bonus. */
export default function GridSlotOne(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 20V8h7" />
      <path d="M15 7.5 17.2 6v8.5M15.2 14.5h4" />
    </Svg>
  );
}
