import { Svg, type IconProps } from "./Svg";

/** Low front view of a car: wheels, nose and front wing. */
export default function AppMark(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2.5" y="9" width="4" height="7.5" rx="1.3" />
      <rect x="17.5" y="9" width="4" height="7.5" rx="1.3" />
      <path d="M6.5 12.5h2.2M15.3 12.5h2.2" />
      <path d="M8.7 15.5 10 8.5h4l1.3 7" />
      <path d="M10.6 8.5 11.2 5.5h1.6l.6 3" />
      <path d="M2.5 19.5h19M3 17.5v2M21 17.5v2" />
      <path d="M10.5 15.5 12 19.5l1.5-4" />
    </Svg>
  );
}
