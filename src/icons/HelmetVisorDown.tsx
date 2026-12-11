import { Svg, type IconProps } from "./Svg";

/** Helmet, visor down: spoiler shield on. */
export default function HelmetVisorDown(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 15C3.5 8.6 8 4.5 13.5 4.5 18 4.5 21 7.6 21 12v5a2 2 0 0 1-2 2H8.2C5.6 19 3.5 17.4 3.5 15Z" />
      <path d="M9 10.3h12v3.9H10.6A1.6 1.6 0 0 1 9 12.6Z" fill="currentColor" fillOpacity=".85" />
      <path d="M7 16.2h5" />
    </Svg>
  );
}
