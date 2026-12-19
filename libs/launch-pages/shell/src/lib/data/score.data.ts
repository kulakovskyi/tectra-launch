/** One beat of the score, in seconds (84 beats a minute). */
export const SCORE_BEAT = 60 / 84;

/** The main progression, a chord every two bars: Dm9, B♭maj7, Fadd9, Csus2. */
export const SCORE_BRIGHT: readonly (readonly number[])[] = [
  [50, 57, 62, 64, 69],
  [46, 53, 57, 62, 65],
  [41, 48, 57, 60, 67],
  [48, 55, 60, 62, 67],
];

/** The darker turn near the black hole: Dm, B♭m, Gm, A7♭9. */
export const SCORE_DARK: readonly (readonly number[])[] = [
  [50, 57, 60, 65],
  [46, 53, 56, 61],
  [43, 50, 55, 58],
  [45, 52, 55, 58],
];

/** The order the arpeggio walks the chord tones in, over one bar of eighths. */
export const SCORE_ARPEGGIO: readonly number[] = [0, 2, 4, 1, 3, 4, 2, 5, 0, 3, 5, 2, 4, 6, 3, 1];
