import { Box, type SxProps, type Theme } from "@mui/material";
import { keyframes } from "@mui/material/styles";

import { REDUCED_MOTION } from "./tokens";

export interface CheckDrawProps {
  /** Width and height: px or any CSS length. */
  size?: number | string;
  /** Accessible name. Without it the mark is decorative (the text beside it says "saved"). */
  title?: string;
  sx?: SxProps<Theme>;
}

const draw = keyframes({ from: { strokeDashoffset: 1 }, to: { strokeDashoffset: 0 } });

/** A check mark that draws itself when it appears: the circle (300 ms), then the tick (200 ms). */
export const CheckDraw = ({ size = 20, title, sx }: CheckDrawProps) => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    role={title ? "img" : undefined}
    aria-label={title}
    aria-hidden={title ? undefined : true}
    focusable="false"
    sx={[
      {
        width: size,
        height: size,
        flexShrink: 0,
        color: "success.main",
        fill: "none",
        stroke: "currentcolor",
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "& > *": { strokeDasharray: 1, animation: `${draw} 300ms ease-out both` },
        "& > path": { animationDuration: "200ms", animationDelay: "300ms" },
        [REDUCED_MOTION]: { "& > *": { animation: "none", strokeDasharray: "none" } },
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    <circle cx="12" cy="12" r="10" pathLength={1} />
    <path d="M7.5 12.5l3 3 6-6.5" pathLength={1} />
  </Box>
);
