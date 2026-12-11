import { Svg, type IconProps } from "./Svg";

/** Waved flag (green): success or track clear. */
export default function GreenFlag(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 21V3.5" />
      <path d="M5 4.5c3-1.5 5 1.5 8 0s4.8-1.4 6-.5v8.5c-1.2-.9-3-1-6 .5s-5 1.5-8 0Z" fill="currentColor" fillOpacity=".3" />
      <path d="m8.8 8.6 1.9 1.9 3.6-3.6" />
    </Svg>
  );
}
