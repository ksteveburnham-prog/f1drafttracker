import { Svg, type IconProps } from "./Svg";

/** Price tag: best value pick. */
export default function ValueTag(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 12.2V4h8.2l9.3 9.3-8.2 8.2Z" />
      <circle cx="7.4" cy="8.4" r="1.4" />
      <path d="m10.8 15.2 4.4-4.4M12.6 10.8h2.6v2.6" />
    </Svg>
  );
}
