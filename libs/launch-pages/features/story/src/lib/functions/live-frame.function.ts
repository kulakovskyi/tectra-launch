/**
 * The outline of the broadcast frame: a rounded rectangle with a notch under the top logo pill and
 * one over the bottom install pill. It starts at the top centre and runs clockwise, so a dash of half
 * its length drawn from both ends meets at the bottom.
 */
export function liveFramePath(width: number, height: number, rem: number): string {
  const inset = 0.5 * rem;
  const radius = 1.1 * rem;
  const notchTop = { half: 6.6 * rem, depth: 3.0 * rem };
  const notchBottom = { half: 8.8 * rem, depth: 2.9 * rem };
  const left = inset;
  const right = width - inset;
  const top = inset;
  const bottom = height - inset;
  const cx = width / 2;
  const r = radius;
  const slope = 1.2 * rem;
  return [
    `M${cx},${top + notchTop.depth}`,
    `L${cx + notchTop.half - slope},${top + notchTop.depth}`,
    `Q${cx + notchTop.half},${top + notchTop.depth} ${cx + notchTop.half + slope * 0.4},${top + notchTop.depth * 0.5}`,
    `Q${cx + notchTop.half + slope * 0.8},${top} ${cx + notchTop.half + slope * 1.6},${top}`,
    `L${right - r},${top}`,
    `Q${right},${top} ${right},${top + r}`,
    `L${right},${bottom - r}`,
    `Q${right},${bottom} ${right - r},${bottom}`,
    `L${cx + notchBottom.half + slope * 1.6},${bottom}`,
    `Q${cx + notchBottom.half + slope * 0.8},${bottom} ${cx + notchBottom.half + slope * 0.4},${bottom - notchBottom.depth * 0.5}`,
    `Q${cx + notchBottom.half},${bottom - notchBottom.depth} ${cx + notchBottom.half - slope},${bottom - notchBottom.depth}`,
    `L${cx},${bottom - notchBottom.depth}`,
    `L${cx - notchBottom.half + slope},${bottom - notchBottom.depth}`,
    `Q${cx - notchBottom.half},${bottom - notchBottom.depth} ${cx - notchBottom.half - slope * 0.4},${bottom - notchBottom.depth * 0.5}`,
    `Q${cx - notchBottom.half - slope * 0.8},${bottom} ${cx - notchBottom.half - slope * 1.6},${bottom}`,
    `L${left + r},${bottom}`,
    `Q${left},${bottom} ${left},${bottom - r}`,
    `L${left},${top + r}`,
    `Q${left},${top} ${left + r},${top}`,
    `L${cx - notchTop.half - slope * 1.6},${top}`,
    `Q${cx - notchTop.half - slope * 0.8},${top} ${cx - notchTop.half - slope * 0.4},${top + notchTop.depth * 0.5}`,
    `Q${cx - notchTop.half},${top + notchTop.depth} ${cx - notchTop.half + slope},${top + notchTop.depth}`,
    'Z',
  ].join('');
}
