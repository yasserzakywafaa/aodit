import { Box, type SxProps, type Theme } from "@mui/material";

import { useTextDecode, type TextDecodeOptions } from "./useTextDecode";
import { visuallyHidden } from "./visuallyHidden";

export interface DecodeTextProps extends TextDecodeOptions {
  text: string;
  sx?: SxProps<Theme>;
}

/**
 * Text that decodes into place (see `useTextDecode`). The real letters keep
 * their space and only a glyph is drawn over each, so nothing around it moves.
 */
export const DecodeText = ({ text, sx, ...options }: DecodeTextProps) => {
  const frame = useTextDecode(text, options);
  return (
    <Box
      component="span"
      sx={[
        {
          "& [data-glyph]": { position: "relative", WebkitTextFillColor: "transparent" },
          "& [data-glyph]::before": {
            content: "attr(data-glyph)",
            position: "absolute",
            inset: 0,
            textAlign: "center",
            WebkitTextFillColor: "currentcolor",
          },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {frame ? (
        <>
          <span style={visuallyHidden}>{text}</span>
          <span aria-hidden>
            {frame.locked}
            {frame.pending.map(({ char, glyph }, index) =>
              glyph === char ? (
                char
              ) : (
                <span key={index} data-glyph={glyph}>
                  {char}
                </span>
              ),
            )}
          </span>
        </>
      ) : (
        text
      )}
    </Box>
  );
};
