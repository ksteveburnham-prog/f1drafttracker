import type { CSSProperties, ReactNode } from "react";

/** Shared props for every icon (brief §6.1). `title` becomes the tooltip and
 * the aria-label; without it the icon is decorative and hidden from screen
 * readers. */
export interface IconProps {
  size?: number;
  title?: string;
  className?: string;
  style?: CSSProperties;
}

/** 24×24 grid, 1.75px stroke, round caps and joins, currentColor. */
export function Svg({ size = 24, title, className, style, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flexShrink: 0, ...style }}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** Pit-wall accent colours used inside a few icons. */
export const ACCENT = {
  red: "rgb(225,6,0)",
  purple: "rgb(170,90,255)",
  green: "rgb(39,152,62)",
  yellow: "rgb(255,209,0)",
  grey: "rgb(96,96,102)",
} as const;
