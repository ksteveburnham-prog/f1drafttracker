import { Svg, type IconProps } from "./Svg";

/** ×2 badge: Yuki substitute double. */
export default function TimesTwo(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2.5" y="6" width="19" height="12" rx="3" />
      <path d="m6.5 9.5 4 5M10.5 9.5l-4 5" />
      <path d="M13.4 10.4c.4-.9 1.2-1.4 2.2-1.4 1.3 0 2.2.8 2.2 2 0 1.7-2.5 2.6-4.3 4.5h4.6" />
    </Svg>
  );
}
