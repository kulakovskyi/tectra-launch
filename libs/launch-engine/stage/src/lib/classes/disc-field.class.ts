import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Matrix4,
  AdditiveBlending,
  Mesh,
  Object3D,
  PlaneGeometry,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { clamp, damp, mix, smoothstep } from '@launch-engine/story';
import { DISC_FRAGMENT, DISC_VERTEX, HALO_FRAGMENT, HALO_VERTEX, RING_LINE_FRAGMENT, RING_LINE_VERTEX } from '../data/disc-glsl.data';
import { DISC_RING } from '../data/disc.data';
import { createCoverTexture, createScratchTexture } from '../functions/disc-textures.function';
import { DiscFrame } from '../types/disc.interface';

interface DiscSlot {
  readonly shove: Vector3;
  readonly shoveVelocity: Vector3;
  readonly tumble: Vector2;
  readonly tumbleVelocity: Vector2;
  readonly group: Group;
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;
  readonly wire: LineSegments<BufferGeometry, ShaderMaterial>;
  readonly material: ShaderMaterial;
  readonly index: number;
}

/** The ring of spinning discs of the hero and the feature disc that carries the tectra cover into space. */
export class DiscField {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(17, 1, 0.1, 200);
  private readonly discs: DiscSlot[] = [];
  private readonly cover: CanvasTexture;
  private readonly scratches: CanvasTexture;
  private readonly geometry = new SphereGeometry(1, 96, 64);
  private readonly ringGeometry: BufferGeometry;
  private readonly ring = new Group();
  private feature = -1;
  private featureFrom = new Matrix4();
  private readonly ghost = new Object3D();
  private readonly projected = new Vector3();
  private readonly target = new Vector3();
  private readonly halo = new Mesh(
    new PlaneGeometry(2.7, 2.7),
    new ShaderMaterial({
      vertexShader: HALO_VERTEX,
      fragmentShader: HALO_FRAGMENT,
      uniforms: { uStrength: { value: 0 }, uTime: { value: 0 } },
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  private pointer = { x: 0, y: 0 };
  private spin = 0;
  private readonly forward = new Vector3();
  private readonly up = new Vector3();
  private readonly right = new Vector3();

  constructor() {
    this.cover = createCoverTexture();
    this.scratches = createScratchTexture();
    this.ringGeometry = createRingLines();
    this.scene.add(this.ring);
    for (let i = 0; i < DISC_RING.count; i++) this.discs.push(this.createDisc(i));
  }

  /** A standalone disc for a small framed view, sharing the textures of the field. */
  createLoneDisc(): Mesh<SphereGeometry, ShaderMaterial> {
    const material = createDiscMaterial(this.cover, this.scratches, 0.4);
    material.uniforms['uTearMask'].value = 0;
    return new Mesh(this.geometry, material);
  }

  update(frame: DiscFrame): void {
    const { time, dt, width, height } = frame;
    const aspect = width / height;
    this.pointer.x = damp(this.pointer.x, frame.pointerX, 4, dt);
    this.pointer.y = damp(this.pointer.y, frame.pointerY, 4, dt);

    const p = clamp(frame.screens / 2);
    const en = p * (2 - p);
    const ev = smootherstep(clamp((en - 0.18) / 0.8));

    const camera = this.camera;
    camera.aspect = aspect;
    camera.fov = mix(15, 32, ev);
    const portrait = aspect < 0.9;
    const distance = portrait ? 21 : 13.4;
    const shakeX = 0.02 * Math.sin(0.71 * time) + 0.012 * Math.sin(1.37 * time + 1.2);
    const shakeY = 0.018 * Math.sin(0.53 * time + 0.4) + 0.008 * Math.sin(1.91 * time);
    camera.position.set(this.pointer.x * 0.35 + shakeX, (portrait ? 6.5 : 5.52) + this.pointer.y * 0.2 + shakeY, distance);
    camera.lookAt(shakeX, 0.66 + (portrait ? 1.5 : 0), -DISC_RING.radius);
    camera.rotateZ(0.004 * Math.sin(0.37 * time) + 0.002 * Math.sin(0.93 * time + 2));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    camera.getWorldDirection(this.forward);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);

    this.spin += dt * DISC_RING.ringSpin * Math.PI * 2;
    this.ring.rotation.y = this.spin;

    const reveal = smoothstep(0, 1, (time - frame.revealAt) / 0.7);
    if (en > 0.001 && this.feature < 0) this.latchFeature();
    if (en <= 0.0005 && this.feature >= 0) this.releaseFeature();

    for (const disc of this.discs) {
      const u = disc.material.uniforms;
      u['uTime'].value = time;
      u['uResolution'].value.set(width * frame.pixelRatio, height * frame.pixelRatio);
      u['uTearIn'].value = frame.tearIn;
      u['uTearOut'].value = frame.tearOut;
      u['uCameraUp'].value.copy(this.up);
      u['uCameraRight'].value.copy(this.right);
      disc.wire.material.uniforms['uTime'].value = time;
      disc.wire.material.uniforms['uPresence'].value = (1 - reveal) * (1 - en * 4);
      disc.wire.visible = reveal < 1 && en < 0.25;

      if (disc.index === this.feature) {
        this.placeFeature(disc, frame, en, ev, reveal, time);
        continue;
      }
      this.placeRingDisc(disc, time, en, reveal);
      this.applyShove(disc, frame, dt);
    }
  }

  private applyShove(disc: DiscSlot, frame: DiscFrame, dt: number): void {
    const aspect = frame.width / frame.height;
    disc.group.updateMatrixWorld();
    this.projected.setFromMatrixPosition(disc.group.matrixWorld);
    const center = this.projected.clone().project(this.camera);
    this.projected.addScaledVector(this.right, DISC_RING.scale).project(this.camera);
    const radius = Math.max(0.02, Math.abs(this.projected.x - center.x) * aspect);
    const dx = (center.x - frame.pointerX) * aspect;
    const dy = center.y - frame.pointerY;
    const distance = Math.hypot(dx, dy);
    const reach = radius * 2.25;
    const active = frame.pointerActive && center.z < 1 && distance < reach;
    const falloff = active ? Math.pow(1 - distance / reach, 2) : 0;
    const nx = distance > 0.0001 ? dx / distance : 0;
    const ny = distance > 0.0001 ? dy / distance : 0;
    const target = this.target
      .set(0, 0, 0)
      .addScaledVector(this.right, nx * falloff * 0.9)
      .addScaledVector(this.up, ny * falloff * 0.9);
    const step = Math.min(dt, 1 / 30);
    disc.shoveVelocity.addScaledVector(target.sub(disc.shove), 25 * step).multiplyScalar(Math.max(0, 1 - 6.3 * step));
    disc.shove.addScaledVector(disc.shoveVelocity, step);
    const tumbleX = -ny * falloff * 0.4 * 2.2;
    const tumbleY = nx * falloff * 0.4 * 2.2;
    disc.tumbleVelocity.x += (tumbleX - disc.tumble.x) * 25 * step;
    disc.tumbleVelocity.y += (tumbleY - disc.tumble.y) * 25 * step;
    disc.tumbleVelocity.multiplyScalar(Math.max(0, 1 - 6.3 * step));
    disc.tumble.addScaledVector(disc.tumbleVelocity, step);
    disc.group.position.add(disc.shove);
    disc.group.rotation.x += disc.tumble.x;
    disc.group.rotation.y += disc.tumble.y;
  }

  private ringPose(i: number, time: number, target: Object3D): void {
    const n = DISC_RING.count;
    const R = DISC_RING.radius;
    const angle = Math.PI + ((i + 0.5) * Math.PI * 2) / n;
    const t = 0.07 * time * Math.PI * 2 - i * 0.11 * Math.PI * 2;
    const patternX = 0.55 * 0.6 * Math.sin((3 * Math.PI * 2 * i) / n);
    const patternY = 0.35 * 0.6 * Math.cos((3 * Math.PI * 2 * i) / n + 0.7);
    const radial = R * (1 + (0.06 * Math.sin(0.5 * t + 1.1)) / R);
    target.position.set(Math.sin(angle) * radial + patternX * 0.4, 0.22 * Math.sin(t) + patternY, Math.cos(angle) * radial);
    target.rotation.set(0.22 + 0.16 * Math.sin(t + Math.PI / 2), angle + Math.PI + 0.2 * Math.sin(0.8 * t + 0.6), 0);
    target.scale.setScalar(DISC_RING.scale);
  }

  private placeRingDisc(disc: DiscSlot, time: number, en: number, reveal: number): void {
    const i = disc.index;
    const n = DISC_RING.count;
    const exitRank = Math.abs(((i - this.feature + n * 1.5) % n) - n / 2) / (n / 2);
    const exit = this.feature >= 0 ? smoothstep(0.45 + exitRank * 0.1, 0.95, en) : 0;
    this.ringPose(i, time, disc.group);
    disc.group.position.y -= exit * 2.5;
    disc.mesh.rotation.z = 0.9 * i + time * DISC_RING.discSpin * Math.PI * 2;
    disc.group.matrixAutoUpdate = true;
    const u = disc.material.uniforms;
    u['uOpacity'].value = reveal * (1 - exit);
    u['uTearMask'].value = 1;
    u['uCover'].value = 0;
    u['uNightForce'].value = 0;
    disc.group.visible = reveal * (1 - exit) > 0.002;
  }

  private placeFeature(disc: DiscSlot, frame: DiscFrame, en: number, ev: number, reveal: number, time: number): void {
    const camera = this.camera;
    const distance = 9;
    const visibleHeight = 2 * distance * Math.tan((camera.fov * Math.PI) / 360);
    const visibleWidth = visibleHeight * camera.aspect;
    const radius = Math.min(0.29 * visibleHeight, 0.23 * visibleWidth);

    const u = smoothstep(0.02, 3.5, frame.screens);
    const ang = 3 * Math.PI * u;
    const envelope = Math.sin(Math.PI * u);
    const drift = Math.sin(ang) * envelope * 0.15 * visibleWidth;
    const bank = Math.cos(ang) * envelope;
    const lift = -smoothstep(2.0, 3.4, frame.screens) * visibleHeight * 0.12;

    const target = camera.position
      .clone()
      .addScaledVector(this.forward, distance)
      .addScaledVector(this.right, drift)
      .addScaledVector(this.up, lift);
    const look = new Matrix4().lookAt(camera.position, target, this.up);
    const facing = new Quaternion().setFromRotationMatrix(look);
    const sway = 0.06 * (0.7 * Math.sin(0.6 * time) + 0.3 * Math.sin(1.04 * time + 0.9));
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.1 + this.pointer.y * 0.25 * 0.63 + sway);
    const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -0.15 + 0.22 * bank + this.pointer.x * 0.25 * 0.63);
    const roll = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.36 * bank);
    const targetQuat = facing.multiply(yaw).multiply(tilt).multiply(roll);

    this.ringPose(disc.index, time, this.ghost);
    this.ghost.updateMatrix();
    this.ring.updateMatrixWorld();
    this.featureFrom.multiplyMatrices(this.ring.matrixWorld, this.ghost.matrix);
    const fromPosition = new Vector3();
    const fromQuat = new Quaternion();
    const fromScale = new Vector3();
    this.featureFrom.decompose(fromPosition, fromQuat, fromScale);

    disc.group.position.lerpVectors(fromPosition, target, ev);
    disc.group.quaternion.slerpQuaternions(fromQuat, targetQuat, ev);
    disc.group.scale.setScalar(mix(fromScale.x, radius, ev));
    const turn = (17 * Math.PI) / 180;
    const free = disc.index * 0.9 + time * DISC_RING.discSpin * Math.PI * 2;
    disc.mesh.rotation.z = mix(free, turn + 0.05 * Math.sin(time * 0.4), smoothstep(0, 0.6, ev));

    if (this.halo.parent !== disc.group) {
      disc.group.add(this.halo);
      this.halo.position.z = -0.02;
      this.halo.renderOrder = 1;
    }
    this.halo.material.uniforms['uStrength'].value =
      smoothstep(0.4, 1, ev) * (0.45 + 0.15 * Math.sin(time * 1.7)) * (1 - smoothstep(0, 0.35, frame.tearOut));
    this.halo.material.uniforms['uTime'].value = time;
    const uniforms = disc.material.uniforms;
    uniforms['uOpacity'].value = Math.max(reveal, ev);
    uniforms['uTearMask'].value = 1 - smoothstep(0.0, 0.25, ev);
    uniforms['uCover'].value = smoothstep(0.05, 0.5, ev);
    uniforms['uNightForce'].value = smoothstep(0.3, 0.9, ev);
    disc.group.visible = frame.tearOut < 1;
  }

  private latchFeature(): void {
    let best = -1;
    let bestScore = Infinity;
    const projected = new Vector3();
    for (const disc of this.discs) {
      disc.group.updateMatrixWorld();
      projected.setFromMatrixPosition(disc.group.matrixWorld).project(this.camera);
      if (projected.z > 1) continue;
      const score = Math.hypot(projected.x, projected.y * 1.4);
      if (score < bestScore) {
        bestScore = score;
        best = disc.index;
      }
    }
    if (best < 0) return;
    this.feature = best;
    const disc = this.discs[best];
    disc.group.updateMatrixWorld();
    this.featureFrom.copy(disc.group.matrixWorld);
    this.ring.remove(disc.group);
    this.scene.add(disc.group);
    disc.mesh.renderOrder = 2;
  }

  private releaseFeature(): void {
    const disc = this.discs[this.feature];
    this.scene.remove(disc.group);
    this.ring.add(disc.group);
    disc.mesh.renderOrder = 0;
    this.feature = -1;
  }

  private createDisc(index: number): DiscSlot {
    const material = createDiscMaterial(this.cover, this.scratches, (index % 5) * 0.06 - 0.08);
    const mesh = new Mesh(this.geometry, material);
    const wireMaterial = new ShaderMaterial({
      vertexShader: RING_LINE_VERTEX,
      fragmentShader: RING_LINE_FRAGMENT,
      uniforms: { uTime: { value: 0 }, uPresence: { value: 1 }, uInk: { value: new Vector3(0.114, 0.114, 0.114) } },
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
    });
    const wire = new LineSegments(this.ringGeometry, wireMaterial);
    const group = new Group();
    group.add(mesh);
    mesh.add(wire);
    this.ring.add(group);
    return {
      group,
      mesh,
      wire,
      material,
      index,
      shove: new Vector3(),
      shoveVelocity: new Vector3(),
      tumble: new Vector2(),
      tumbleVelocity: new Vector2(),
    };
  }

  dispose(): void {
    this.geometry.dispose();
    this.ringGeometry.dispose();
    this.cover.dispose();
    this.scratches.dispose();
    for (const disc of this.discs) {
      disc.material.dispose();
      disc.wire.material.dispose();
    }
  }
}

function smootherstep(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function createDiscMaterial(cover: CanvasTexture, scratches: CanvasTexture, hue: number): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: DISC_VERTEX,
    fragmentShader: DISC_FRAGMENT,
    uniforms: {
      uThickness: { value: 0.012 / 0.86 },
      uResolution: { value: new Vector2(1, 1) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uTearIn: { value: 0 },
      uTearOut: { value: 0 },
      uTearMask: { value: 1 },
      uNightForce: { value: 0 },
      uCover: { value: 0 },
      uHue: { value: hue },
      uCoverMap: { value: cover },
      uScratchMap: { value: scratches },
      uCameraUp: { value: new Vector3(0, 1, 0) },
      uCameraRight: { value: new Vector3(1, 0, 0) },
    },
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: true,
  });
}

function createRingLines(): BufferGeometry {
  const positions: number[] = [];
  const weights: number[] = [];
  const segments = 128;
  for (const [radius, weight] of DISC_RING.wireCircles) {
    for (let s = 0; s < segments; s++) {
      const a0 = (s / segments) * Math.PI * 2;
      const a1 = ((s + 1) / segments) * Math.PI * 2;
      positions.push(Math.cos(a0) * radius, Math.sin(a0) * radius, 0, Math.cos(a1) * radius, Math.sin(a1) * radius, 0);
      weights.push(weight, weight);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aWeight', new Float32BufferAttribute(weights, 1));
  return geometry;
}
