import { Svg, type IconProps } from "./Svg";

/** Low front view of a car: wheels, nose and front wing. */
export default function AppMark(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2.75" y="8" width="4" height="9" rx="1.5" />
      <rect x="17.25" y="8" width="4" height="9" rx="1.5" />
      <path d="M6.75 12.5h2M15.25 12.5h2" />
      <path d="M8.75 16 10.2 9.5h3.6l1.45 6.5Z" />
      <path d="M10.9 9.5 11.4 5.75h1.2l.5 3.75" />
      <path d="M11 16v3.25M13 16v3.25" />
      <path d="M2.5 19.75h19M2.5 19.75V17.5M21.5 19.75V17.5" />
    </Svg>
  );
}
