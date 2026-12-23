import { Box, type SxProps, type Theme } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import type { CSSProperties } from "react";

import { visuallyHidden } from "./visuallyHidden";
import { OUT_EASING, REDUCED_MOTION } from "./tokens";

export interface AnimatedNumberProps {
  value: number;
  /** The text to show, e.g. `(n) => n.toFixed(2)` or an `Intl.NumberFormat`'s `format`. Default: `String`. */
  format?: (value: number) => string;
  /** Roll up from 0 when it appears. Leave off for text that is in the server's HTML. */
  animateOnMount?: boolean;
  /** Milliseconds. */
  duration?: number;
  sx?: SxProps<Theme>;
}

const rollIn = keyframes({ from: { transform: "translate(-50%, 0)" } });

/** Digits are keyed from the right, so the units column stays the units column when 9 becomes 10. */
const toParts = (text: string) => {
  const chars = [...text];
  let digitsLeft = chars.filter((char) => /[0-9]/.test(char)).length;
  return chars.map((char, index) =>
    /[0-9]/.test(char)
      ? { key: `digit-${digitsLeft--}`, char, isDigit: true }
      : { key: `text-${chars.length - index}`, char, isDigit: false },
  );
};

/**
 * A number whose digits roll to their new value, like an odometer. CSS only:
 * each digit is a 0-9 column moved by a transform. Screen readers and copying
 * get the plain number. Characters other than 0-9 are shown as they are.
 */
export const AnimatedNumber = ({
  value,
  format = String,
  animateOnMount = false,
  duration = 700,
  sx,
}: AnimatedNumberProps) => {
  const text = format(value);
  return (
    <Box
      component="span"
      sx={[
        {
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
          "& .number-digit": {
            position: "relative",
            display: "inline-block",
            clipPath: "inset(0)",
          },
          "& .number-digit > span": { visibility: "hidden" },
          "& .number-digit::before": {
            content: '"0\\A 1\\A 2\\A 3\\A 4\\A 5\\A 6\\A 7\\A 8\\A 9"',
            whiteSpace: "pre",
            textAlign: "center",
            position: "absolute",
            top: 0,
            left: "50%",
            transform: "translate(-50%, calc(var(--digit) * -10%))",
            transition: `transform ${duration}ms ${OUT_EASING}`,
            animation: animateOnMount ? `${rollIn} ${duration}ms ${OUT_EASING}` : undefined,
            [REDUCED_MOTION]: { transition: "none", animation: "none" },
          },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <span style={visuallyHidden}>{text}</span>
      {/* Always left to right: in RTL pages the separate digits would be reversed. */}
      <span aria-hidden dir="ltr" style={{ unicodeBidi: "isolate", userSelect: "none" }}>
        {toParts(text).map(({ key, char, isDigit }) =>
          isDigit ? (
            <span key={key} className="number-digit" style={{ "--digit": char } as CSSProperties}>
              <span>{char}</span>
            </span>
          ) : (
            <span key={key}>{char}</span>
          ),
        )}
      </span>
    </Box>
  );
};
