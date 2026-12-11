import { Svg, type IconProps } from "./Svg";

/** Constructors' cup: Prop 1. */
export default function ConstructorsCup(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 4h10v4.5a5 5 0 0 1-10 0Z" />
      <path d="M7 6H4.5a2.5 2.5 0 0 0 2.8 3.5M17 6h2.5a2.5 2.5 0 0 1-2.8 3.5" />
      <path d="M12 13.5V16.5" />
      <path d="M8.5 20h7l-.6-3.5H9.1Z" />
    </Svg>
  );
}
