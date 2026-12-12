import { Svg, type IconProps } from "./Svg";

/** Two solid chevrons pointing up: active-constructor boost. Filled, so it
 * reads at 13px and can't be mistaken for the outlined overtake arrows. */
export default function Boost(props: IconProps) {
  return (
    <Svg {...props}>
      <path fill="currentColor" d="M12 3.5 20 11v3.5L12 7.5l-8 7V11Z" />
      <path fill="currentColor" d="M12 10.5 20 18v3.5l-8-7-8 7V18Z" />
    </Svg>
  );
}
