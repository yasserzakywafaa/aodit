import { flushSync } from "react-dom";

import { prefersReducedMotion } from "./tokens";

export interface ThemeWipeOptions {
  /** The toggle that was pressed: the new theme grows from its centre. Default: the middle of the screen. */
  origin?: Element | null;
  /** Milliseconds. */
  duration?: number;
}

/** How long to wait for <html> to change when the app switches its theme in an effect (MUI does). */
const ROOT_CHANGE_TIMEOUT = 100;

/** The browser's own cross-fade off, and no colour transitions while the new theme is captured. */
const WIPE_CSS = `
::view-transition { pointer-events: none; }
::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
::view-transition-new(root) { z-index: 1; }
`;
const FREEZE_CSS = "*, *::before, *::after { transition: none !important; }";

/** A constructed stylesheet: no <style> tag, so a strict CSP allows it. */
const adoptStyles = (css: string) => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  return () => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet);
  };
};

/** Runs `update`, then waits until <html> has its new class or attribute (or the timeout). */
const updateRoot = (update: () => void) =>
  new Promise<void>((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      observer.disconnect();
      resolve();
    };
    const observer = new MutationObserver(done);
    const timer = setTimeout(done, ROOT_CHANGE_TIMEOUT);
    observer.observe(document.documentElement, { attributes: true });
    try {
      flushSync(update);
    } catch (error) {
      done();
      reject(error);
    }
  });

/**
 * Switches the theme with a circle that opens from the toggle (View
 * Transitions API, no library). `update` sets the app's theme state.
 * Without browser support, or with reduced motion, it just runs `update`.
 */
export const startThemeWipe = (
  update: () => void,
  { origin, duration = 500 }: ThemeWipeOptions = {},
): void => {
  if (
    typeof document.startViewTransition !== "function" ||
    typeof document.adoptedStyleSheets === "undefined" ||
    prefersReducedMotion()
  ) {
    update();
    return;
  }

  const rect = origin?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;

  const removeWipe = adoptStyles(WIPE_CSS);
  const removeFreeze = adoptStyles(FREEZE_CSS);
  const transition = document.startViewTransition(() => updateRoot(update));

  transition.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0% at ${x}px ${y}px)`, `circle(150% at ${x}px ${y}px)`] },
        { duration, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
      );
    })
    // Skipped (hidden tab, or a newer transition took over): the theme has still changed.
    .catch(() => {})
    .finally(removeFreeze);
  transition.finished.catch(() => {}).finally(removeWipe);
};
