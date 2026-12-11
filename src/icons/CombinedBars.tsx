import { Svg, type IconProps } from "./Svg";

/** Two stacked bars with a plus: Prop 2. */
export default function CombinedBars(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3.5" y="13" width="6" height="7" rx=".8" />
      <rect x="3.5" y="5" width="6" height="8" rx=".8" fill="currentColor" fillOpacity=".3" />
      <path d="M17 8.5v7M13.5 12h7" />
    </Svg>
  );
}
