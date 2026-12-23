/** Original 5x7 pixel typeface. Each row is a 5-bit number, top to bottom. */
const GLYPHS: Record<string, readonly number[]> = {
  "0": [14, 27, 27, 27, 27, 27, 14], "1": [6, 14, 6, 6, 6, 6, 15],
  "2": [30, 3, 3, 14, 24, 24, 31], "3": [30, 3, 3, 14, 3, 3, 30],
  "4": [27, 27, 27, 31, 3, 3, 3], "5": [31, 24, 30, 3, 3, 3, 30],
  "6": [14, 24, 24, 30, 27, 27, 14], "7": [31, 3, 3, 6, 6, 12, 12],
  "8": [14, 27, 27, 14, 27, 27, 14], "9": [14, 27, 27, 15, 3, 3, 14],
  "°": [14, 10, 14, 0, 0, 0, 0], " ": [0, 0, 0, 0, 0, 0, 0], "-": [0, 0, 0, 14, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
};
/** Combining marks, as rows drawn above the letter (or below, for the cedilla). */
const MARKS: Record<string, { row: number; bits: readonly number[] }> = {
  "\u0301": { row: -3, bits: [2, 4] },
  "\u0302": { row: -3, bits: [4, 10] },
  "\u0303": { row: -3, bits: [13, 18] },
  "\u0327": { row: 7, bits: [4, 12] },
};

/** Whether every character has its own drawing. Letters that change when capitalized, such as "ß", do not. */
export const hasGlyphs = (text: string) =>
  text.toUpperCase().toLowerCase() === text.toLowerCase() &&
  [...text.toUpperCase().normalize("NFD")].every((char) => GLYPHS[char] ?? MARKS[char]);

/** Text drawn as crisp SVG pixels, exposed to assistive tech as plain text. */
export function PixelText({ text, className }: { text: string; className: string }) {
  let path = "";
  let x = -6;
  const paint = (rows: readonly number[], fromRow: number) =>
    rows.forEach((bits, row) => {
      // One rectangle per horizontal run, so no seams show between pixels.
      for (const run of bits.toString(2).padStart(5, "0").matchAll(/1+/g)) {
        path += `M${x + run.index} ${fromRow + row}h${run[0].length}v1h-${run[0].length}z`;
      }
    });
  for (const char of text.toUpperCase().normalize("NFD")) {
    const mark = MARKS[char];
    if (mark) paint(mark.bits, mark.row);
    else {
      x += 6;
      paint(GLYPHS[char] ?? GLYPHS["-"]!, 0);
    }
  }
  return (
    <svg className={`pixel-text ${className}`} role="img" aria-label={text} viewBox={`0 -3 ${x + 6} 13`}>
      <path d={path} className="pixel-outline" />
      <path d={path} />
    </svg>
  );
}
