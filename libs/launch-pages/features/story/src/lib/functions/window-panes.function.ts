import { WindowPane } from '../types/window-pane.interface';

/** The three window panes of the station wall: two slanted panes and a wide one with a notch. */
export function windowPanes(width: number, height: number): WindowPane[] {
  const p = (points: [number, number][]) =>
    roundedPath(
      points.map(([x, y]) => [x * width, y * height]),
      height * 0.06,
    );
  const left: [number, number][] = [
    [0.06, 0.02],
    [0.315, 0.02],
    [0.255, 0.98],
    [0.0, 0.98],
    [0.0, 0.16],
  ];
  const middle: [number, number][] = [
    [0.345, 0.02],
    [0.655, 0.02],
    [0.595, 0.98],
    [0.52, 0.98],
    [0.5, 0.8],
    [0.39, 0.8],
    [0.37, 0.98],
    [0.285, 0.98],
  ];
  const right: [number, number][] = [
    [0.685, 0.02],
    [0.94, 0.02],
    [1.0, 0.2],
    [1.0, 0.8],
    [0.94, 0.98],
    [0.625, 0.98],
  ];
  return [left, middle, right].map((points) => {
    const xs = points.map(([x]) => x * width);
    const ys = points.map(([, y]) => y * height);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { path: p(points), cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
  });
}

function roundedPath(points: number[][], radius: number): string {
  const n = points.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const [px, py] = points[(i - 1 + n) % n];
    const [cx, cy] = points[i];
    const [nx, ny] = points[(i + 1) % n];
    const inLength = Math.hypot(cx - px, cy - py);
    const outLength = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(radius, inLength / 2, outLength / 2);
    const ax = cx + ((px - cx) / inLength) * r;
    const ay = cy + ((py - cy) / inLength) * r;
    const bx = cx + ((nx - cx) / outLength) * r;
    const by = cy + ((ny - cy) / outLength) * r;
    d += `${i === 0 ? 'M' : 'L'}${ax.toFixed(1)},${ay.toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
  }
  return `${d}Z`;
}
