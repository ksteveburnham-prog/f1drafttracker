import { Svg, type IconProps } from "./Svg";

/** Helmet, visor up: spoiler shield off. */
export default function HelmetVisorUp(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 15C3.5 8.6 8 4.5 13.5 4.5 18 4.5 21 7.6 21 12v5a2 2 0 0 1-2 2H8.2C5.6 19 3.5 17.4 3.5 15Z" />
      <path d="m9.2 8.6 10.6-1.7.9 2.2-10.8 1.4Z" />
      <path d="M10 12.8h11" />
      <path d="M7 16.2h5" />
    </Svg>
  );
}
