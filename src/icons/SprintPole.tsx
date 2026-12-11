import { Svg, type IconProps } from "./Svg";

/** Lightning bolt with a grid slot: sprint pole. */
export default function SprintPole(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M11 3 4 12.5h5.5l-1 7.5 7-10h-5.5Z" />
      <path d="M15.5 21v-6h5.5" />
      <path d="m18 18.5 2.2-1.2v2.4Z" fill="currentColor" />
    </Svg>
  );
}
