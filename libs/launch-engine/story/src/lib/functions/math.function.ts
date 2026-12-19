/** Limits `value` to the range `min`…`max`. */
export function clamp(value: number, min = 0, max = 1): number {
  return value < min ? min : value > max ? max : value;
}

/** Linear blend from `a` to `b`. */
export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Where `value` sits between `start` and `end`, limited to 0…1. */
export function range(value: number, start: number, end: number): number {
  return clamp((value - start) / (end - start));
}

/** Hermite step between `edge0` and `edge1`, like GLSL. */
export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = range(value, edge0, edge1);
  return t * t * (3 - 2 * t);
}

/** Cubic ease in and out. */
export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Strong ease out (expo). */
export function easeOut(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/** Ease in (cubic). */
export function easeIn(t: number): number {
  return t * t * t;
}

/** Rises 0→1 over `fadeIn` of the progress, holds, then falls 1→0 over the last `fadeOut`. */
export function window01(t: number, fadeIn: number, fadeOut: number): number {
  if (t <= 0 || t >= 1) return 0;
  return Math.min(smoothstep(0, fadeIn, t), 1 - smoothstep(1 - fadeOut, 1, t));
}

/** Frame-rate independent approach of `current` to `target`. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return mix(current, target, 1 - Math.exp(-lambda * dt));
}

/** Small deterministic pseudo random number 0…1 for an integer seed. */
export function hash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
