import { Svg, type IconProps } from "./Svg";

/** Telemetry trace on axes. */
export default function TelemetryTrace(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 4v16h18" />
      <path d="m6 15 3-6 3 4 3-8 3 9 2-3" />
    </Svg>
  );
}
