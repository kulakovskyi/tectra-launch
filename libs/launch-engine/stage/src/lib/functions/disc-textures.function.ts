import { CanvasTexture, LinearFilter } from 'three';
import { hash } from '@launch-engine/story';

/** Fine circular scratches across a disc, as seen in a glancing light. */
export function createScratchTexture(size = 1024): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  context.fillStyle = '#000';
  context.fillRect(0, 0, size, size);
  context.lineCap = 'round';
  for (let i = 0; i < 700; i++) {
    const radius = (0.32 + hash(i) * 0.64) * size * 0.5;
    const start = hash(i + 0.5) * Math.PI * 2;
    const length = 0.05 + hash(i + 0.7) * 0.5;
    context.strokeStyle = `rgba(255,255,255,${0.15 + hash(i + 0.9) * 0.5})`;
    context.lineWidth = 0.6 + hash(i + 0.3) * 0.8;
    context.beginPath();
    context.arc(size / 2, size / 2, radius, start, start + length);
    context.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  return texture;
}

/** The printed cover of the feature disc: the tectra label art. */
export function createCoverTexture(size = 1024): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  const mid = size / 2;
  const gradient = c.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#050a2e');
  gradient.addColorStop(0.45, '#0f1d6e');
  gradient.addColorStop(0.75, '#1c1460');
  gradient.addColorStop(1, '#070420');
  c.fillStyle = gradient;
  c.fillRect(0, 0, size, size);

  const glow = c.createRadialGradient(mid * 0.7, mid * 1.4, 10, mid * 0.7, mid * 1.4, mid);
  glow.addColorStop(0, 'rgba(255,70,150,0.3)');
  glow.addColorStop(1, 'rgba(255,80,160,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, size, size);

  c.save();
  c.fillStyle = 'rgba(190,200,255,0.92)';
  c.font = `400 ${size * 0.062}px Michroma, 'Arial Black', sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.save();
  c.translate(mid, mid * 0.52);
  c.rotate(-0.12);
  c.fillText('TECTRA', 0, 0);
  c.restore();

  c.font = `700 ${size * 0.018}px 'Space Mono', monospace`;
  c.fillStyle = 'rgba(200,210,255,0.85)';
  const ring = 'TECTRA-NG · AN ANGULAR UI KIT · 130+ COMPONENTS · TOKENS · THEMES · ICONS · MIT · SIGNALS · ZONELESS · ';
  const ringRadius = size * 0.455;
  for (let i = 0; i < ring.length; i++) {
    const angle = -Math.PI / 2 + (i / ring.length) * Math.PI * 2;
    c.save();
    c.translate(mid + Math.cos(angle) * ringRadius, mid + Math.sin(angle) * ringRadius);
    c.rotate(angle + Math.PI / 2);
    c.fillText(ring[i], 0, 0);
    c.restore();
  }

  const tiles = [
    { x: 0.36, fill: '#ff6fb1', stroke: '#ffd1e6' },
    { x: 0.5, fill: '#f1f2ff', stroke: '#ffffff' },
    { x: 0.64, fill: 'rgba(0,0,0,0)', stroke: '#c9b8ff' },
  ];
  for (const tile of tiles) {
    const x = tile.x * size;
    const y = size * 0.72;
    const s = size * 0.11;
    c.save();
    c.translate(x, y);
    c.strokeStyle = tile.stroke;
    c.lineWidth = size * 0.006;
    c.fillStyle = tile.fill === 'rgba(0,0,0,0)' ? 'rgba(0,0,0,0)' : `${tile.fill}33`;
    roundRect(c, -s / 2, -s / 2, s, s, s * 0.14);
    c.fill();
    c.stroke();
    c.lineWidth = size * 0.012;
    c.strokeStyle = tile.fill === 'rgba(0,0,0,0)' ? tile.stroke : tile.fill;
    c.beginPath();
    c.moveTo(-s * 0.28, s * 0.12);
    c.lineTo(0, -s * 0.16);
    c.lineTo(s * 0.28, s * 0.12);
    c.moveTo(-s * 0.28, s * 0.3);
    c.lineTo(0, s * 0.02);
    c.lineTo(s * 0.28, s * 0.3);
    c.stroke();
    c.restore();
  }

  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(mid + size * 0.16, mid - size * 0.08, size * 0.035, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ff6fb1';
  c.beginPath();
  c.arc(mid + size * 0.16, mid - size * 0.08, size * 0.035, -Math.PI / 2, Math.PI / 2);
  c.fill();

  c.font = `700 ${size * 0.016}px 'Space Mono', monospace`;
  c.fillStyle = 'rgba(210,215,255,0.8)';
  c.textAlign = 'left';
  c.fillText('TX', size * 0.2, mid - size * 0.07);
  c.fillText('2026', size * 0.2, mid - size * 0.045);
  c.fillText('© MIT', size * 0.2, mid + size * 0.04);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    c.beginPath();
    c.arc(mid + Math.cos(angle) * size * 0.018, size * 0.84 + Math.sin(angle) * size * 0.018, size * 0.005, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
