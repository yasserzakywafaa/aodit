import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  buildLocalizedPath,
  detectInitialLocale,
} from "@yasserzakywafaa/client-core/web/i18n";

/**
 * "/" sends visitors to their stored or detected locale.
 *
 * Not client-core's <LocaleRedirect>: it rebuilds its routing helper on every
 * render and lists it as an effect dependency. With the data router the
 * redirect waits for /__manifest, the router re-renders meanwhile, and each
 * re-render navigated again and cancelled the request, in a loop. Here the
 * dependencies are stable, so it navigates once.
 */
export default function LocaleRedirectRoute() {
  const navigate = useNavigate();
  const { search, hash } = useLocation();

  useEffect(() => {
    navigate(
      { pathname: buildLocalizedPath(detectInitialLocale()), search, hash },
      { replace: true },
    );
  }, [navigate, search, hash]);

  return null;
}
