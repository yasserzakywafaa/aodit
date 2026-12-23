import { Box, type SxProps, type Theme } from "@mui/material";
import { Children, type CSSProperties, type ReactNode } from "react";

import { REDUCED_MOTION, SPRING_EASING } from "./tokens";

export interface AvatarStackProps {
  /** The avatars, each `size` wide. Give each its own name (`alt` or `aria-label`). */
  children: ReactNode;
  /** Accessible name of the group. */
  label?: string;
  /** Width of one avatar, in px. */
  size?: number;
  /** Share of each avatar hidden by the next one, 0-1. */
  overlap?: number;
  /** Space between avatars when fanned out, in px. */
  gap?: number;
  sx?: SxProps<Theme>;
}

/**
 * Overlapping avatars that fan out on hover or keyboard focus. CSS only, and
 * transforms only: nothing around the stack moves, so leave room beside it.
 */
export const AvatarStack = ({
  children,
  label,
  size = 32,
  overlap = 0.35,
  gap = 4,
  sx,
}: AvatarStackProps) => {
  const hidden = Math.round(size * overlap);
  const fanOut = {
    transform: `translateX(calc(var(--index) * var(--direction) * ${hidden + gap}px))`,
  };
  return (
    <Box
      component="ul"
      role="list"
      aria-label={label}
      sx={[
        {
          "--direction": 1,
          "&:dir(rtl)": { "--direction": -1 },
          display: "inline-flex",
          listStyle: "none",
          m: 0,
          p: 0,
          "& > li": {
            position: "relative",
            display: "flex",
            transition: `transform 420ms ${SPRING_EASING}`,
            transitionDelay: "calc(var(--index) * 15ms)",
            [REDUCED_MOTION]: { transition: "none" },
          },
          "& > li + li": { marginInlineStart: `${-hidden}px` },
          // Keeps the pointer inside the group while it crosses the gaps.
          "& > li::after": { content: '""', position: "absolute", inset: `0 ${-gap}px`, zIndex: -1 },
          // A ring in the page's colour separates the overlapping edges.
          "& > li > *": {
            boxShadow: (theme) => `0 0 0 2px ${(theme.vars ?? theme).palette.background.paper}`,
          },
          "@media (hover: hover)": { "&:hover > li": fanOut },
          "&:focus-within > li": fanOut,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {Children.toArray(children).map((child, index) => (
        <li key={index} style={{ "--index": index } as CSSProperties}>
          {child}
        </li>
      ))}
    </Box>
  );
};
