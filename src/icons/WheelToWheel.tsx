import { Svg, type IconProps } from "./Svg";

/** Two cars side by side. */
export default function WheelToWheel(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 4.5h7M3.5 17.5h7" />
      <rect x="5" y="5.5" width="4" height="11" rx="2" />
      <path d="M13.5 6.5h7M13.5 19.5h7" />
      <rect x="15" y="7.5" width="4" height="11" rx="2" />
    </Svg>
  );
}
