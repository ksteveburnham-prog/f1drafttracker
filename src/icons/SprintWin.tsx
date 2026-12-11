import { Svg, type IconProps } from "./Svg";

/** Lightning bolt with a chequered flag: sprint win. */
export default function SprintWin(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M10.5 2.5 3.5 12h5.5l-1 8 7-10h-5.5Z" />
      <path d="M16 21.5V12" />
      <path d="M16 12h6v4.25h-6" strokeWidth={1.25} />
      <rect x="16" y="12" width="2" height="2.1" fill="currentColor" stroke="none" />
      <rect x="20" y="12" width="2" height="2.1" fill="currentColor" stroke="none" />
      <rect x="18" y="14.1" width="2" height="2.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}
