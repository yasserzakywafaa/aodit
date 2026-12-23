import { useEffect, useLayoutEffect, useState } from "react";

import { prefersReducedMotion } from "./tokens";

export interface TextDecodeOptions {
  /** False: plain text. Turning it on plays the effect. */
  play?: boolean;
  /** Time between glyph swaps, in ms. */
  stepMs?: number;
  /** Long texts lock several letters per step to end within this, in ms. */
  maxMs?: number;
}

export interface TextDecodeFrame {
  /** The text this frame belongs to. */
  text: string;
  /** Letters that are final, from the start of the text. */
  locked: string;
  /** The rest, each with the glyph to show in its place. */
  pending: { char: string; glyph: string }[];
}

/** Glyphs of similar width, so a swap hardly touches its neighbours. */
const GLYPH_SETS: [RegExp, string][] = [
  [/[0-9]/, "0123456789"],
  [/[fijlrt]/, "fijlrt"],
  [/\p{Lu}/u, "ABCDEFGHKLNPRSTUVXYZ"],
  [/\p{Ll}/u, "abcdeghknopqsuvxyz"],
];
/** Letters that join up: swapping one would reshape the word. */
const JOINED_SCRIPT = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Mongolian}\p{Script=Devanagari}]/u;

const randomGlyph = (char: string) => {
  const glyphs = GLYPH_SETS.find(([test]) => test.test(char))?.[1];
  return glyphs ? glyphs[Math.floor(Math.random() * glyphs.length)] : char;
};

const frameAt = (text: string, chars: string[], lockedCount: number): TextDecodeFrame => ({
  text,
  locked: chars.slice(0, lockedCount).join(""),
  pending: chars.slice(lockedCount).map((char) => ({ char, glyph: randomGlyph(char) })),
});

// Before the first paint in the browser; React 18 warns about layout effects on the server.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Random glyphs that lock into the real text from the start, for a headline
 * or a status label, never body copy. Returns the frame to draw, or null when
 * the plain text should be shown: on the server, when done, with reduced
 * motion, and for joined scripts such as Arabic.
 */
export const useTextDecode = (
  text: string,
  { play = true, stepMs = 32, maxMs = 900 }: TextDecodeOptions = {},
): TextDecodeFrame | null => {
  const [frame, setFrame] = useState<TextDecodeFrame | null>(null);

  useBrowserLayoutEffect(() => {
    if (!play || !text || JOINED_SCRIPT.test(text) || prefersReducedMotion()) return;

    const chars = [...text];
    const perStep = Math.max(1, Math.ceil((chars.length * stepMs) / maxMs));
    let locked = 0;
    let lastSwap = 0;
    let request = 0;

    const tick = (now: number) => {
      lastSwap ||= now;
      if (now - lastSwap >= stepMs) {
        lastSwap = now;
        locked += perStep;
        if (locked >= chars.length) {
          setFrame(null);
          return;
        }
        setFrame(frameAt(text, chars, locked));
      }
      request = requestAnimationFrame(tick);
    };

    setFrame(frameAt(text, chars, 0));
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
      setFrame(null);
    };
  }, [text, play, stepMs, maxMs]);

  // A frame of the previous text is never shown.
  return frame?.text === text ? frame : null;
};
