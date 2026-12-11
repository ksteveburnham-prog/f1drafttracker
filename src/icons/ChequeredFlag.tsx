import { Svg, type IconProps } from "./Svg";

/** Chequered flag. */
export default function ChequeredFlag(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 21V3.5" />
      <path d="M5 4h13v9H5" />
      <g fill="currentColor" stroke="none">
        <rect x="5" y="4" width="3.25" height="3" />
        <rect x="11.5" y="4" width="3.25" height="3" />
        <rect x="8.25" y="7" width="3.25" height="3" />
        <rect x="14.75" y="7" width="3.25" height="3" />
        <rect x="5" y="10" width="3.25" height="3" />
        <rect x="11.5" y="10" width="3.25" height="3" />
      </g>
    </Svg>
  );
}
