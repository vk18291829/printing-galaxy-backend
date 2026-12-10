/**
 * The browser fetches each font file only when a page first shows a character from it (the ₹ sign,
 * Hindi text, an order number in mono). Text then redraws in the new font, so the page twitches the
 * first time it opens. Load every face the panel uses once, at start-up, while the login or
 * dashboard is on screen.
 */
const FACES = [
  // Latin + extended (₹, ā) for body text and headings, in the weights the panel uses.
  ...['400', '500', '600', '700'].flatMap((w) => [`${w} 1em "Inter Variable"`, `${w} 1em "Plus Jakarta Sans Variable"`]),
  '400 1em "Geist Mono Variable"',
  '400 1em "Noto Sans Devanagari Variable"',
];
const SAMPLE = 'Aa₹āé नमस्ते 0123';

export function warmFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  for (const face of FACES) void document.fonts.load(face, SAMPLE).catch(() => undefined);
}
