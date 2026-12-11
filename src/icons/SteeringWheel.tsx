import { Svg, type IconProps } from "./Svg";

/** F1 steering wheel with display. */
export default function SteeringWheel(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 7.5h14a2 2 0 0 1 2 2V14a3.5 3.5 0 0 1-3.5 3.5h-1.8l-1.2 2.5H9.5l-1.2-2.5H6.5A3.5 3.5 0 0 1 3 14V9.5a2 2 0 0 1 2-2Z" />
      <rect x="9" y="9.75" width="6" height="3.5" rx=".7" />
      <circle cx="6.5" cy="12" r=".9" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="12" r=".9" fill="currentColor" stroke="none" />
    </Svg>
  );
}
