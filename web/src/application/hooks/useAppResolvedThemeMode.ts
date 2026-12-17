import { useResolvedThemeMode } from "@yasserzakywafaa/client-core/web";
import { useHydrated } from "src/framework/react-router/useHydrated";

import { useApplicationContext } from "../store/Provider";

/** Pages are prerendered light (as before); hydration starts light too. */
const PRERENDER_THEME_MODE = "light";

export const useAppResolvedThemeMode = () => {
  const {
    store: {
      state: { themePreference },
    },
  } = useApplicationContext();
  const resolved = useResolvedThemeMode(themePreference);

  return useHydrated() ? resolved : PRERENDER_THEME_MODE;
};
