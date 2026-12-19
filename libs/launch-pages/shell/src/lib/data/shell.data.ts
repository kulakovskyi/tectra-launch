export const LOOP_PUSH = 0.32;

export const LOOP_BURN_SECONDS = 3.2;

export const LOOP_LAND_SECONDS = 0.9;

export const LAUNCH_SCROLL_EASE = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
