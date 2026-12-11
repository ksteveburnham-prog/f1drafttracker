import { Svg, type IconProps } from "./Svg";

/** Two cars side by side, wheel to wheel. */
export default function WheelToWheel(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6.5 3.5v15M3.75 4.5h5.5M4.25 18.5h4.5" />
      <rect x="3" y="6.5" width="1.6" height="3" rx=".5" fill="currentColor" stroke="none" />
      <rect x="8.4" y="6.5" width="1.6" height="3" rx=".5" fill="currentColor" stroke="none" />
      <rect x="3" y="13.5" width="1.6" height="3.5" rx=".5" fill="currentColor" stroke="none" />
      <rect x="8.4" y="13.5" width="1.6" height="3.5" rx=".5" fill="currentColor" stroke="none" />
      <path d="M17.5 5.5v15M14.75 6.5h5.5M15.25 20.5h4.5" />
      <rect x="14" y="8.5" width="1.6" height="3" rx=".5" fill="currentColor" stroke="none" />
      <rect x="19.4" y="8.5" width="1.6" height="3" rx=".5" fill="currentColor" stroke="none" />
      <rect x="14" y="15.5" width="1.6" height="3.5" rx=".5" fill="currentColor" stroke="none" />
      <rect x="19.4" y="15.5" width="1.6" height="3.5" rx=".5" fill="currentColor" stroke="none" />
    </Svg>
  );
}
