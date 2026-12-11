import { Svg, type IconProps } from "./Svg";

/** Team-radio headset. */
export default function RadioHeadset(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2" />
      <rect x="3" y="13" width="4" height="6" rx="1.5" />
      <rect x="17" y="13" width="4" height="6" rx="1.5" />
      <path d="M19 19c0 1.6-2 2.5-5 2.5h-1" />
      <circle cx="12" cy="21.5" r=".9" fill="currentColor" stroke="none" />
    </Svg>
  );
}
