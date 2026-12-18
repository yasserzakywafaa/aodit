import { useLocation } from "react-router-dom";

import {
  getEffectiveRegion,
  getRegionFromPathname,
  type Region,
} from "src/application/shared/regionContent";
import { useHydrated } from "@yasserzakywafaa/client-core/web/framework";

/**
 * getEffectiveRegion for the current location. The prerendered HTML only
 * knows the path, so ?region= and the region cookie apply after hydration.
 */
export const useEffectiveRegion = (): Region => {
  const { pathname, search } = useLocation();
  return useHydrated()
    ? getEffectiveRegion(pathname, search)
    : getRegionFromPathname(pathname);
};
