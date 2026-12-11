import { Svg, type IconProps } from "./Svg";

/** Rear wing with the DRS flap open: active-constructor boost. */
export default function DrsFlap(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 5.5v13M20 5.5v13" />
      <path d="M4 15.5h16" />
      <path d="M4.5 10.2 19.5 6.8" />
      <path d="M12 15.5V8.6" />
      <path d="M8 19.5h8" />
    </Svg>
  );
}
