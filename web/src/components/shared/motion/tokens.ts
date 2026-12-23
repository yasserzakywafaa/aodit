/** Overshoots a little, then settles: for things that pop or spread. */
export const SPRING_EASING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
/** Quick start, soft landing: for things that move to a place. */
export const OUT_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
/** The same query as an `sx` key. */
export const REDUCED_MOTION = `@media ${REDUCED_MOTION_QUERY}` as const;

/** Read once, for code that starts an animation. In a component, use `useReducedMotion`. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia(REDUCED_MOTION_QUERY).matches;
