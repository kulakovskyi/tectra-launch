import {
  CanvasTexture,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  WebGLRenderer,
} from 'three';
import { RECEIPT_CLOTH } from '../data/receipt.data';

/**
 * The paper receipt as a small cloth: a pinned grid of points with gravity, stiffness and bend,
 * pushed by the exhaust of the rocket flying under it and by the pointer.
 */
export class ReceiptCloth {
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
  private readonly geometry: PlaneGeometry;
  private readonly mesh: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private texture: CanvasTexture | null = null;
  private readonly columns = RECEIPT_CLOTH.columns;
  private readonly rows = RECEIPT_CLOTH.rows;
  private positions = new Float32Array(0);
  private previous = new Float32Array(0);
  private restWidth = 0;
  private restHeight = 0;
  private settled = false;
  private textKey = '';
  private lastRect: DOMRect | null = null;

  constructor() {
    this.geometry = new PlaneGeometry(1, 1, this.columns - 1, this.rows - 1);
    this.mesh = new Mesh(
      this.geometry,
      new MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, side: DoubleSide, transparent: true, toneMapped: false }),
    );
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.scene.add(new HemisphereLight(0xffffff, 0xc8c8c8, 2.1));
    const sun = new DirectionalLight(0xffffff, 1.4);
    sun.position.set(-0.3, 0.6, 1);
    this.scene.add(sun);
  }

  /** Draws the receipt paper with its text lines; only redraws when the text changes. */
  setText(lines: readonly string[], aspect: number): void {
    const key = lines.join('\n') + aspect.toFixed(2);
    if (key === this.textKey) return;
    this.textKey = key;
    this.texture?.dispose();
    this.texture = drawReceipt(lines, aspect);
    this.mesh.material.map = this.texture;
    this.mesh.material.needsUpdate = true;
  }

  render(
    renderer: WebGLRenderer,
    rect: DOMRect,
    width: number,
    height: number,
    rocket: { x: number; y: number },
    pointer: { x: number; y: number; active: boolean },
    time: number,
    dt: number,
  ): void {
    if (!this.texture) return;
    if (rect.right < -200 || rect.left > width + 200) {
      this.settled = false;
      this.lastRect = null;
      return;
    }
    if (!this.settled || Math.abs(rect.width - this.restWidth) > 1) this.reset(rect);
    const steps = Math.max(2, Math.min(8, Math.round(dt * 240)));
    const step = dt / steps;
    const from = this.lastRect ?? rect;
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) / steps;
      const left = from.left + (rect.left - from.left) * t;
      const top = from.top + (rect.top - from.top) * t;
      this.simulate(new DOMRect(left, top, rect.width, rect.height), rocket, pointer, time + i * step, step);
    }
    this.lastRect = rect;
    this.writeGeometry(width, height);
    this.camera.left = -width / 2;
    this.camera.right = width / 2;
    this.camera.top = height / 2;
    this.camera.bottom = -height / 2;
    this.camera.updateProjectionMatrix();
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }

  private reset(rect: DOMRect): void {
    this.restWidth = rect.width;
    this.restHeight = rect.height;
    const count = this.columns * this.rows;
    this.positions = new Float32Array(count * 3);
    this.previous = new Float32Array(count * 3);
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.columns; c++) {
        const i = (r * this.columns + c) * 3;
        this.positions[i] = rect.left + (c / (this.columns - 1)) * rect.width;
        this.positions[i + 1] = rect.top + (r / (this.rows - 1)) * rect.height;
        this.positions[i + 2] = 0;
      }
    this.previous.set(this.positions);
    this.settled = true;
  }

  private simulate(
    rect: DOMRect,
    rocket: { x: number; y: number },
    pointer: { x: number; y: number; active: boolean },
    time: number,
    dt: number,
  ): void {
    const p = this.positions;
    const q = this.previous;
    const cloth = RECEIPT_CLOTH;
    const damping = Math.exp(-cloth.damping * dt);
    for (let r = 1; r < this.rows; r++)
      for (let c = 0; c < this.columns; c++) {
        const i = (r * this.columns + c) * 3;
        let fx = 0;
        let fy = cloth.gravity;
        let fz = 0;
        const dx = p[i] - rocket.x;
        const dy = rocket.y - p[i + 1];
        const behind =
          Math.exp(-Math.pow(Math.max(0, dx + 60) / cloth.windRadius, 2)) * Math.exp(-Math.pow(Math.max(0, -dx - 420) / 300, 2));
        const near = Math.exp(-Math.pow(dy / cloth.windRadius, 2)) * behind;
        const depth = r / (this.rows - 1);
        fy -= near * cloth.lift * depth;
        const flutter = Math.sin(time * cloth.rate + c * 0.9 + r * 0.55) * Math.sin(time * cloth.rate * 0.61 + r * 0.3);
        fz += near * flutter * cloth.flutter * depth - p[i + 2] * 40;
        fx += near * flutter * cloth.flutter * 0.2 * depth - near * cloth.drag * depth;
        if (pointer.active) {
          const px = p[i] - pointer.x;
          const py = p[i + 1] - pointer.y;
          const d = Math.hypot(px, py);
          if (d < cloth.pointerRadius) {
            const push = Math.pow(1 - d / cloth.pointerRadius, 2) * cloth.pointerPush;
            fz += push;
            fx += (px / (d + 1)) * push * 0.3;
          }
        }
        const restX = rect.left + (c / (this.columns - 1)) * rect.width;
        const restY = rect.top + (r / (this.rows - 1)) * rect.height;
        fx += (restX - p[i]) * cloth.settle;
        fy += (restY - p[i + 1]) * cloth.settle * 0.6;
        for (let k = 0; k < 3; k++) {
          const current = p[i + k];
          const velocity = (current - q[i + k]) * damping;
          q[i + k] = current;
          p[i + k] = current + velocity + (k === 0 ? fx : k === 1 ? fy : fz) * dt * dt;
        }
      }
    for (let c = 0; c < this.columns; c++) {
      const i = c * 3;
      p[i] = rect.left + (c / (this.columns - 1)) * rect.width;
      p[i + 1] = rect.top;
      p[i + 2] = 0;
      q[i] = p[i];
      q[i + 1] = p[i + 1];
      q[i + 2] = 0;
    }
    const sx = this.restWidth / (this.columns - 1);
    const sy = this.restHeight / (this.rows - 1);
    for (let iteration = 0; iteration < cloth.iterations; iteration++) {
      for (let r = 0; r < this.rows; r++)
        for (let c = 0; c < this.columns; c++) {
          if (c + 1 < this.columns) this.constrain(r, c, r, c + 1, sx, 1);
          if (r + 1 < this.rows) this.constrain(r, c, r + 1, c, sy, 1);
          if (c + 2 < this.columns) this.constrain(r, c, r, c + 2, sx * 2, cloth.bend);
          if (r + 2 < this.rows) this.constrain(r, c, r + 2, c, sy * 2, cloth.bend);
        }
    }
  }

  private constrain(r1: number, c1: number, r2: number, c2: number, rest: number, stiffness: number): void {
    const p = this.positions;
    const a = (r1 * this.columns + c1) * 3;
    const b = (r2 * this.columns + c2) * 3;
    const dx = p[b] - p[a];
    const dy = p[b + 1] - p[a + 1];
    const dz = p[b + 2] - p[a + 2];
    const length = Math.hypot(dx, dy, dz) || 1;
    const diff = ((length - rest) / length) * 0.5 * stiffness;
    const aPinned = r1 === 0;
    const bPinned = r2 === 0;
    const wa = aPinned ? 0 : bPinned ? 2 : 1;
    const wb = bPinned ? 0 : aPinned ? 2 : 1;
    p[a] += dx * diff * wa;
    p[a + 1] += dy * diff * wa;
    p[a + 2] += dz * diff * wa;
    p[b] -= dx * diff * wb;
    p[b + 1] -= dy * diff * wb;
    p[b + 2] -= dz * diff * wb;
  }

  private writeGeometry(width: number, height: number): void {
    const attribute = this.geometry.getAttribute('position');
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.columns; c++) {
        const i = (r * this.columns + c) * 3;
        attribute.setXYZ(r * this.columns + c, this.positions[i] - width / 2, height / 2 - this.positions[i + 1], this.positions[i + 2]);
      }
    attribute.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  dispose(): void {
    this.geometry.dispose();
    this.mesh.material.dispose();
    this.texture?.dispose();
  }
}

function drawReceipt(lines: readonly string[], aspect: number): CanvasTexture {
  const width = 640;
  const height = Math.round(width * aspect);
  const lineHeight = Math.min(30, (height - 360) / Math.max(1, lines.length));
  const density = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * density;
  canvas.height = height * density;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  c.scale(density, density);
  c.clearRect(0, 0, width, height);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(width, 0);
  const teeth = 20;
  for (let i = teeth; i >= 0; i--) c.lineTo((i / teeth) * width, height - (i % 2 === 0 ? 0 : 16));
  c.closePath();
  const paper = c.createLinearGradient(0, 0, 0, height);
  paper.addColorStop(0, '#ececea');
  paper.addColorStop(0.12, '#f8f8f6');
  paper.addColorStop(0.85, '#f6f6f3');
  paper.addColorStop(1, '#e9e9e6');
  c.fillStyle = paper;
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(0,0,0,${Math.random() * 0.025})`;
    c.fillRect(Math.random() * width, Math.random() * height, 1.5, 1.5);
  }
  c.fillStyle = '#3a3a3a';
  c.font = `400 19px 'Space Mono', ui-monospace, monospace`;
  c.textBaseline = 'top';
  let y = 46;
  for (const line of lines) {
    const [left, right] = line.split('\t');
    c.fillStyle = /^(-|=)+$/.test(left.trim()) ? '#9a9a9a' : '#3a3a3a';
    c.font = /^Total/.test(left) ? `700 19px 'Space Mono', monospace` : `400 19px 'Space Mono', monospace`;
    c.textAlign = 'left';
    c.fillText(left, 40, y);
    if (right) {
      c.textAlign = 'right';
      c.fillText(right, width - 40, y);
    }
    y += lineHeight;
  }
  const cx = width / 2;
  const cy = y + 90;
  c.strokeStyle = '#8a8a8a';
  c.lineWidth = 3;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? 60 : 24;
    c.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  c.closePath();
  c.stroke();
  c.setLineDash([3, 5]);
  c.beginPath();
  c.arc(cx, cy, 70, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#8a8a8a';
  c.textAlign = 'center';
  c.font = `400 30px Michroma, sans-serif`;
  c.fillText('MIT', cx, cy + 100);
  c.restore();
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
