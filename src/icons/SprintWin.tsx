import { Svg, type IconProps } from "./Svg";

/** Lightning bolt with a chequered flag: sprint win. */
export default function SprintWin(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M11 3 4 12.5h5.5l-1 7.5 7-10h-5.5Z" />
      <path d="M17 21v-7.5" />
      <path d="M17 13.5h4.5v4H17" />
      <rect x="17" y="13.5" width="2.25" height="2" fill="currentColor" stroke="none" />
      <rect x="19.25" y="15.5" width="2.25" height="2" fill="currentColor" stroke="none" />
    </Svg>
  );
}
