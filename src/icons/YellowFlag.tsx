import { Svg, type IconProps } from "./Svg";

/** Waved flag (yellow): error or warning. */
export default function YellowFlag(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 21V3.5" />
      <path d="M5 4.5c3-1.5 5 1.5 8 0s4.8-1.4 6-.5v8.5c-1.2-.9-3-1-6 .5s-5 1.5-8 0Z" fill="currentColor" fillOpacity=".3" />
    </Svg>
  );
}
