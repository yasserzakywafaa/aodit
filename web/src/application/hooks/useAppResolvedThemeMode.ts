import { useColorScheme } from "@mui/material/styles";
import { useHydrated } from "src/framework/react-router/useHydrated";

import { DEFAULT_THEME_PREFERENCE } from "../store/state";

/**
 * The scheme in use ("light" | "dark") for code that must branch in JS (a
 * third-party widget's own theme prop). Styles should use theme.applyStyles
 * instead: this is the default (dark) until hydration, like the HTML.
 */
export const useAppResolvedThemeMode = (): "light" | "dark" => {
  const { colorScheme } = useColorScheme();
  return useHydrated() && colorScheme ? colorScheme : DEFAULT_THEME_PREFERENCE;
};
