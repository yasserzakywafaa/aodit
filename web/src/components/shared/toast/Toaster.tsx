import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { CSSProperties } from "react";
import { Toaster as SonnerToaster, type ToasterProps as SonnerToasterProps } from "sonner";

import { CheckDraw } from "../motion/CheckDraw";

export interface ToasterProps extends SonnerToasterProps {
  /** Corner radius, in px. Default: the theme's. */
  radius?: number;
}

const TYPES = ["success", "info", "warning", "error"] as const;

/**
 * Stacked toasts that expand on hover or focus (sonner), in the app's MUI
 * theme. Mount it once, near the root and inside the ThemeProvider: toasts
 * then outlive page changes. Every sonner prop still works.
 */
export const Toaster = ({ radius, icons, style, ...props }: ToasterProps) => {
  const theme = useTheme();
  const { palette } = theme.vars ?? theme;
  return (
    // The icon carries the type's colour; the toast itself stays neutral.
    <Box
      sx={{
        display: "contents",
        ...Object.fromEntries(
          TYPES.map((type) => [
            `& [data-sonner-toast][data-type="${type}"] [data-icon]`,
            { color: `${type}.main` },
          ]),
        ),
      }}
    >
      <SonnerToaster
        position="top-right"
        icons={{ success: <CheckDraw />, ...icons }}
        style={
          {
            "--normal-bg": palette.background.paper,
            "--normal-text": palette.text.primary,
            "--normal-border": palette.divider,
            "--border-radius": `${radius ?? theme.shape.borderRadius}px`,
            fontFamily: theme.typography.fontFamily,
            ...style,
          } as CSSProperties
        }
        {...props}
      />
    </Box>
  );
};
