import { Box } from "@mui/material";
import {
  ThemeSwitcher as SharedThemeSwitcher,
  type ThemeSwitcherProps,
} from "@yasserzakywafaa/client-core/web";
import { useRef } from "react";

import { startThemeWipe } from "./motion/themeWipe";

/**
 * client-core's theme switcher; the new theme opens in a circle from the
 * pressed button. Pilot only: from client-core 1.6.0 on this is
 * `<ThemeSwitcher wipe />` and the file can go.
 */
const ThemeSwitcher = ({ onChange, ...props }: ThemeSwitcherProps) => {
  const pressedRef = useRef<Element | null>(null);

  return (
    <Box
      sx={{ display: "contents" }}
      onClickCapture={(event) => {
        pressedRef.current = (event.target as Element).closest("button");
      }}
    >
      <SharedThemeSwitcher
        {...props}
        onChange={(preference) =>
          startThemeWipe(() => void onChange(preference), { origin: pressedRef.current })
        }
      />
    </Box>
  );
};

export default ThemeSwitcher;
