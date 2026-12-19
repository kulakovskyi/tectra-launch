import {
  AddEquation,
  CustomBlending,
  SrcAlphaFactor,
  SrcColorFactor,
  ZeroFactor,
  ACESFilmicToneMapping,
  AmbientLight,
  Camera,
  DirectionalLight,
  Group,
  HalfFloatType,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { StageInput, clamp, mix, smoothstep } from '@launch-engine/story';
import { BLACK_HOLE_FRAGMENT, COLLAPSE_FRAGMENT } from '../data/black-hole-glsl.data';
import { COCKPIT_FRAGMENT } from '../data/cockpit-glsl.data';
import { SKY_FRAGMENT } from '../data/sky-glsl.data';
import { WARP_FRAGMENT } from '../data/warp-glsl.data';
import { DiscField } from './disc-field.class';
import { ReceiptCloth } from './receipt-cloth.class';
import { WallShadow } from './wall-shadow.class';
import { RocketScene } from './rocket-scene.class';
import { FullscreenPass } from './fullscreen-pass.class';

/**
 * Everything drawn in WebGL: a back canvas under the page text (sky, earth, black hole, warp)
 * and a front canvas above it (discs, rocket, satellites, astronaut). Small framed views are
 * drawn into the front canvas with a viewport and scissor that follow their DOM element.
 */
export class LaunchStage {
  private readonly back: WebGLRenderer;
  private readonly front: WebGLRenderer;
  private readonly sky: FullscreenPass;
  private readonly discs = new DiscField();
  private readonly rocket = new RocketScene();
  private readonly receipt = new ReceiptCloth();
  private readonly wallShadow = new WallShadow();
  private receiptLines: readonly string[] = [];
  private width = 1;
  private height = 1;
  private pixelRatio = 1;
  private flow = 0;
  private travel = 0;
  private readonly engineView = createViewScene();
  private readonly discView = createViewScene();
  private readonly satView = createViewScene();
  private readonly engineCamera = new PerspectiveCamera(30, 1, 0.01, 200);
  private readonly discCamera = new PerspectiveCamera(30, 1, 0.01, 200);
  private readonly satCamera = new PerspectiveCamera(30, 1, 0.01, 200);
  private loneDisc: Mesh<SphereGeometry, ShaderMaterial> | null = null;
  private readonly sat = new Group();
  private readonly hole = new FullscreenPass(BLACK_HOLE_FRAGMENT, {
    uResolution: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uCenter: { value: new Vector2(0.5, 0.5) },
    uRadius: { value: 0.55 },
    uTilt: { value: 9 },
    uAbsorb: { value: 0 },
    uFade: { value: 0 },
    uFlash: { value: 0 },
  });
  private readonly holeTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  private readonly holeCopy = new FullscreenPass(COPY_FRAGMENT, { uMap: { value: null } });
  private readonly warpTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  private readonly warpCopy = new FullscreenPass(COPY_FRAGMENT, { uMap: { value: null } });
  private readonly viewFade = new FullscreenPass(
    KEEP_FRAGMENT,
    { uKeep: { value: 1 } },
    {
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: ZeroFactor,
      blendDst: SrcColorFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: SrcAlphaFactor,
    },
  );
  private warpQuality = 0.75;
  private warpFrame = 1 / 60;
  private readonly collapse = new FullscreenPass(COLLAPSE_FRAGMENT, {
    uResolution: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uCenter: { value: new Vector2(0.5, 0.5) },
    uRadius: { value: 0.2 },
    uPinch: { value: 0 },
    uFlare: { value: 0 },
    uSpin: { value: 0 },
    uFade: { value: 0 },
    uStretch: { value: 0 },
    uLine: { value: 0 },
    uLoud: { value: 0.35 },
  });
  private readonly warp = new FullscreenPass(WARP_FRAGMENT, {
    uResolution: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uTravel: { value: 0 },
    uBase: { value: 0.045 },
    uCover: { value: 0 },
    uSoft: { value: 0 },
    uWarp: { value: 0 },
    uBurn: { value: 0 },
    uWhite: { value: 0 },
    uNudge: { value: 0 },
    uPointer: { value: new Vector2(0.5, 0.5) },
  });
  private readonly cockpit = new FullscreenPass(COCKPIT_FRAGMENT, {
    uBox: { value: new Vector4(0, 0, 1, 1) },
    uTime: { value: 0 },
    uLook: { value: new Vector2(0, 0) },
  });
  private readonly pipView = createViewScene();
  private readonly pipCamera = new PerspectiveCamera(28, 1.6, 0.01, 100);
  private readonly look = new Vector2(0, 0);

  constructor(backCanvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement) {
    this.back = new WebGLRenderer({
      canvas: backCanvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    this.front = new WebGLRenderer({
      canvas: frontCanvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    for (const renderer of [this.back, this.front]) {
      renderer.setClearColor(0x000000, 0);
      renderer.autoClear = false;
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = PCFShadowMap;
      renderer.toneMappingExposure = 1.05;
    }
    this.sky = new FullscreenPass(SKY_FRAGMENT, {
      uResolution: { value: new Vector2(1, 1) },
      uPixelRatio: { value: 1 },
      uTime: { value: 0 },
      uTearIn: { value: 0 },
      uTearOut: { value: 0 },
      uNight: { value: 1 },
      uDrift: { value: 0 },
      uStreak: { value: 0 },
      uFlow: { value: 0 },
      uEarth: { value: 0 },
      uEarthOffset: { value: new Vector2(0, 0) },
      uEarthScale: { value: 1 },
      uWarmth: { value: 0 },
      uHole: { value: new Vector4(0, -0.6, 0.5, 0) },
      uEarthDay: { value: null },
      uEarthClouds: { value: null },
    });
  }

  async load(): Promise<void> {
    const textures = new TextureLoader();
    const [day, clouds] = await Promise.all([
      textures.loadAsync('textures/earth-day.webp'),
      textures.loadAsync('textures/earth-clouds.webp'),
    ]);
    for (const texture of [day, clouds]) {
      texture.wrapS = RepeatWrapping;
      texture.anisotropy = 8;
    }
    this.sky.uniforms['uEarthDay'].value = day;
    this.sky.uniforms['uEarthClouds'].value = clouds;
    await Promise.all([this.rocket.load(this.front), this.wallShadow.load('models/astronaut-rig.glb')]);
    this.rocket.useRenderer(this.back);
    this.rocket.useRenderer(this.front);
    this.engineView.add(this.rocket.engines);
    this.engineView.environment = this.rocket.scene.environment;
    this.satView.environment = this.rocket.scene.environment;
    this.pipView.add(this.rocket.astronaut);
    for (const child of [...this.pipView.children])
      if (child instanceof AmbientLight || child instanceof DirectionalLight) this.pipView.remove(child);
    const windowLight = new DirectionalLight(0xbcd4ff, 2.8);
    windowLight.position.set(-1.2, 1.1, 1.4);
    const cabin = new DirectionalLight(0xffa868, 0.9);
    cabin.position.set(1.2, -0.6, 0.8);
    const rim = new DirectionalLight(0xdfe8ff, 2.2);
    rim.position.set(0.6, 1.4, -1.6);
    this.pipView.add(new AmbientLight(0x9fb0d0, 0.12), windowLight, cabin, rim);
    this.pipView.environment = this.rocket.spaceEnvironment(this.front) ?? null;
    this.pipView.environmentIntensity = 0.9;
    this.sat.add(this.rocket.satellite.clone(true));
    this.sat.children[0].visible = true;
    this.sat.children[0].position.set(0, 0, 0);
    this.sat.children[0].scale.setScalar(1 / 105);
    this.satView.add(this.sat);
    this.loneDisc = this.discs.createLoneDisc();
    this.discView.add(this.loneDisc);
    placeCamera(this.engineCamera, 1.15);
    placeCamera(this.discCamera, 1.05);
    placeCamera(this.satCamera, 1.0);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.width = width;
    this.height = height;
    this.pixelRatio = Math.min(pixelRatio, 2);
    this.back.setPixelRatio(this.pixelRatio);
    this.back.setSize(width, height, false);
    const backRatio = this.back.getPixelRatio();
    this.rocket.resize();
    const holeScale = backRatio > 1.5 ? 0.5 : 0.75;
    this.holeTarget.setSize(Math.round(width * backRatio * holeScale), Math.round(height * backRatio * holeScale));
    this.front.setPixelRatio(this.pixelRatio);
    this.front.setSize(width, height, false);
  }

  render(input: StageInput): void {
    const { story, time, dt } = input;
    const s = story.screens;
    const p = story.p;
    const tearIn = smoothstep(0, 1, p.toSpace);
    const tearOut = s > 7.2 ? 0 : p.toBlueprint;

    const rocketOn = s > 2.0 && s < 17.5 && this.rocket.ready;
    if (rocketOn) {
      this.rocket.update({
        time,
        dt,
        width: this.width,
        height: this.height,
        pixelRatio: this.pixelRatio,
        screens: s,
        tower: input.slots.tower,
        xray: input.slots.xrayCard,
        fall: smoothstep(13.163, 15.163, s),
        swallowed: smoothstep(16.6, 17.0, s),
      });
    }
    const wall = input.slots.wall;
    const wallLeft = s >= 10.2 ? 0 : wall ? clamp(wall.left, 0, this.width) : this.width;
    const behindTear = s < 2.75;
    const behindWall = s >= 8.0;

    this.back.setViewport(0, 0, this.width, this.height);
    this.back.clear();
    if (rocketOn && behindTear) this.renderRocket(this.back, 0, this.width);
    const backRatio = this.back.getPixelRatio();
    const u = this.sky.uniforms;
    u['uResolution'].value.set(this.width * backRatio, this.height * backRatio);
    u['uPixelRatio'].value = backRatio;
    u['uTime'].value = time;
    u['uTearIn'].value = tearIn;
    u['uTearOut'].value = tearOut;
    u['uNight'].value = 1;
    u['uDrift'].value = -0.6 * clamp(smoothstep(0.02, 3.5, s)) * 0.6 + s * 0.02;
    const superSpeed = p.superSpeed;
    const streak = smoothstep(0, 0.25, superSpeed) * (1 - smoothstep(0.75, 1, superSpeed));
    this.flow += dt * streak * 0.4 * 6;
    u['uStreak'].value = streak * 5;
    u['uFlow'].value = this.flow;
    u['uEarth'].value = s > 7.2 && s < 15.5 ? 1 : 0;
    u['uEarthOffset'].value.set(-0.25 * p.windowPush, 0.06 * (1 - p.windowPush) + p.drop * 1.6 + smoothstep(12.7, 13.6, s) * 0.4);
    this.sky.render(this.back);
    this.renderFall(input, backRatio);
    if (rocketOn && behindWall && wallLeft < this.width) this.renderRocket(this.back, wallLeft, this.width);
    this.renderWarp(input, backRatio);

    this.front.setViewport(0, 0, this.width, this.height);
    this.front.setScissorTest(false);
    this.front.clear();
    if (s < 3.4) {
      this.discs.update({
        time,
        dt,
        width: this.width,
        height: this.height,
        pixelRatio: this.pixelRatio,
        screens: s,
        tearIn,
        tearOut,
        revealAt: input.revealAt,
        pointerX: input.pointerX,
        pointerY: input.pointerY,
        pointerActive: input.pointerActive,
      });
      this.front.clearDepth();
      this.front.render(this.discs.scene, this.discs.camera);
    }
    if (rocketOn && !behindTear) {
      const right = behindWall ? wallLeft : this.width;
      if (right > 0) this.renderRocket(this.front, 0, right);
    }
    const shadowRect = input.slots.shadow;
    if (shadowRect && s > 8.3 && s < 10.25 && shadowRect.right > 0 && shadowRect.left < this.width) {
      this.wallShadow.render(this.front, shadowRect, this.height, dt, s >= 9.3, 0.17 * (1 - smoothstep(9.62, 9.9, s)));
    }
    const receiptRect = input.slots.receipt;
    if (receiptRect && s > 6.8 && s < 9.2 && this.receiptLines.length) {
      this.receipt.setText(this.receiptLines, receiptRect.height / receiptRect.width);
      this.receipt.render(
        this.front,
        receiptRect,
        this.width,
        this.height,
        { x: this.width * 0.3, y: this.height * 0.5 },
        { x: (input.pointerX * 0.5 + 0.5) * this.width, y: (0.5 - input.pointerY * 0.5) * this.height, active: input.pointerActive },
        time,
        dt,
      );
    }
    this.renderViews(input);
  }

  /** The text of the receipt, one entry per line, label and amount separated by a tab. */
  setReceiptText(lines: readonly string[]): void {
    this.receiptLines = lines;
  }

  private renderRocket(renderer: WebGLRenderer, left: number, right: number): void {
    this.rocket.useRenderer(renderer);
    const clipped = left > 0 || right < this.width;
    if (clipped) {
      renderer.setScissorTest(true);
      renderer.setScissor(left, 0, right - left, this.height);
    }
    renderer.clearDepth();
    renderer.render(this.rocket.scene, this.rocket.camera);
    if (clipped) renderer.setScissorTest(false);
  }

  private renderFall(input: StageInput, ratio: number): void {
    const s = input.story.screens;
    const p = input.story.p;
    if (s < 13.2) return;
    const W = this.width * ratio;
    const H = this.height * ratio;
    const drop = smoothstep(0, 1, p.drop);
    const absorb = p.absorb;
    const c = p.collapse;
    const centerY = mix(-0.32, 0.47, drop);
    const fade = smoothstep(13.3, 14.3, s) * (1 - smoothstep(0, 0.35, c));
    if (fade > 0.001) {
      const u = this.hole.uniforms;
      u['uResolution'].value.set(this.holeTarget.width, this.holeTarget.height);
      u['uTime'].value = input.time;
      u['uCenter'].value.set(0.5, centerY);
      u['uRadius'].value = 0.62 * (1 + 0.12 * absorb);
      u['uTilt'].value = 9 + 81 * absorb * absorb;
      u['uAbsorb'].value = absorb;
      u['uFade'].value = fade;
      u['uFlash'].value = Math.exp(-Math.max(0, s - 16.9) / 0.25) * (s > 16.9 ? 1 : 0);
      this.back.setRenderTarget(this.holeTarget);
      this.back.setClearColor(0x000000, 0);
      this.back.clear();
      this.hole.render(this.back);
      this.back.setRenderTarget(null);
      this.holeCopy.uniforms['uMap'].value = this.holeTarget.texture;
      this.holeCopy.render(this.back);
    }
    const shadow = 0.62 * (1 + 0.12 * absorb) * 0.37;
    const u = this.collapse.uniforms;
    u['uResolution'].value.set(W, H);
    u['uTime'].value = input.time;
    u['uCenter'].value.set(0.5, centerY);
    u['uRadius'].value = mix(shadow, 5 / this.height, c * c);
    u['uPinch'].value = smoothstep(0, 1, (c - 0.25) / 0.6);
    u['uFlare'].value = smoothstep(0, 1, (c - 0.3) / 0.6) * (1 - p.stretch);
    u['uSpin'].value = Math.PI * 2 * 3 * (1 - Math.pow(1 - c, 0.625));
    u['uFade'].value = c > 0 ? 1 - smoothstep(0.8, 1, c) : 0;
    u['uStretch'].value = p.stretch;
    u['uLine'].value = s > 19.0 ? 1 : 0;
    u['uLoud'].value = 0.35 + 0.25 * Math.sin(input.time * 1.3) * Math.sin(input.time * 0.7);
    if (c > 0 || s > 19.0) this.collapse.render(this.back);
  }

  private renderWarp(input: StageInput, ratio: number): void {
    const s = input.story.screens;
    const footer = smoothstep(19.2, 19.45, s);
    if (footer <= 0 && input.warp <= 0) return;
    const e = input.warp;
    const eased = e * e * (1.4 - 0.4 * e);
    const u = this.warp.uniforms;
    this.warpFrame = mix(this.warpFrame, input.dt, 0.08);
    if (input.warp > 0 && this.warpFrame > 1 / 48) this.warpQuality = Math.max(0.4, this.warpQuality - input.dt * 0.6);
    const quality = Math.min(ratio, this.warpQuality);
    const targetWidth = Math.max(1, Math.round(this.width * quality));
    const targetHeight = Math.max(1, Math.round(this.height * quality));
    if (this.warpTarget.width !== targetWidth || this.warpTarget.height !== targetHeight)
      this.warpTarget.setSize(targetWidth, targetHeight);
    u['uResolution'].value.set(targetWidth, targetHeight);
    u['uTime'].value = input.time;
    u['uBase'].value = 0.045 * footer;
    u['uCover'].value = smoothstep(0, 1, eased / 0.38);
    u['uSoft'].value = 0.14 * smoothstep(0, 1, eased / 0.3);
    u['uWarp'].value = smoothstep(0, 1, (eased - 0.3) / 0.3);
    u['uBurn'].value = smoothstep(0, 1, (eased - 0.5) / 0.42);
    const burn = u['uBurn'].value as number;
    this.travel += input.dt * (0.35 + u['uWarp'].value * 1.2 + burn * burn * 7);
    u['uTravel'].value = this.travel;
    u['uWhite'].value = smoothstep(0, 1, (eased - 0.88) / 0.12);
    u['uNudge'].value = input.overscroll;
    u['uPointer'].value.set(input.pointerX * 0.5 + 0.5, input.pointerY * 0.5 + 0.5);
    this.back.setRenderTarget(this.warpTarget);
    this.back.setClearColor(0x000000, 0);
    this.back.clear();
    this.warp.render(this.back);
    this.back.setRenderTarget(null);
    this.warpCopy.uniforms['uMap'].value = this.warpTarget.texture;
    this.warpCopy.render(this.back);
  }

  private renderViews(input: StageInput): void {
    if (!this.rocket.ready) return;
    const { time } = input;
    const slots = input.slots;
    const engines = this.rocket.engines;
    engines.rotation.set(0.35, time * 0.25, 0);
    this.sat.rotation.set(0.4, time * 0.3, 0.2);
    if (this.loneDisc) {
      const u = this.loneDisc.material.uniforms;
      u['uTime'].value = time;
      u['uResolution'].value.set(this.width * this.pixelRatio, this.height * this.pixelRatio);
      u['uCover'].value = 1;
      u['uNightForce'].value = 0;
      u['uCameraUp'].value.set(0, 1, 0);
      u['uCameraRight'].value.set(1, 0, 0);
      this.loneDisc.rotation.set(0.25 + Math.sin(time * 0.6) * 0.1, -0.35 + Math.sin(time * 0.4) * 0.2, time * 0.4);
    }
    const fade = input.slotOpacity;
    this.renderView(this.engineView, this.engineCamera, slots.engineCard, fade.engineCard);
    this.renderView(this.discView, this.discCamera, slots.miniDisc, fade.miniDisc);
    this.renderView(this.satView, this.satCamera, slots.miniSat, fade.miniSat);
    this.renderPip(input);
  }

  private renderPip(input: StageInput): void {
    const rect = input.slots.pip;
    if (!rect || rect.width < 4) return;
    const box = new DOMRect(rect.left, rect.top + rect.height / 3, rect.width, (rect.height * 2) / 3);
    this.look.x += (input.pointerX - this.look.x) * 0.06;
    this.look.y += (input.pointerY - this.look.y) * 0.06;
    const ratio = this.front.getPixelRatio();
    const u = this.cockpit.uniforms;
    u['uBox'].value.set(box.left * ratio, (this.height - box.bottom) * ratio, box.width * ratio, box.height * ratio);
    u['uTime'].value = input.time;
    u['uLook'].value.copy(this.look);
    const renderer = this.front;
    renderer.setScissorTest(true);
    renderer.setViewport(box.left, this.height - box.bottom, box.width, box.height);
    renderer.setScissor(box.left, this.height - box.bottom, box.width, box.height);
    this.cockpit.render(renderer);
    renderer.setScissorTest(false);
    const astronaut = this.rocket.astronaut;
    const breath = Math.sin(input.time * 1.6);
    astronaut.rotation.set(
      -this.look.y * 0.15 + breath * 0.008,
      this.look.x * 0.35 + Math.sin(input.time * 0.37) * 0.03,
      Math.sin(input.time * 0.5) * 0.01,
    );
    astronaut.position.set(0.1, -0.15 + breath * 0.006, 0);
    astronaut.scale.set(1 + breath * 0.004, 1, 1 + breath * 0.004);
    this.pipCamera.position.set(0, 0.6, 1.75);
    this.pipCamera.lookAt(0, 0.5, 0);
    this.renderView(this.pipView, this.pipCamera, rect, input.slotOpacity.pip);
  }

  private renderView(scene: Scene, camera: Camera, rect: DOMRect | undefined, opacity = 1): void {
    if (!rect || rect.width < 4 || rect.height < 4 || opacity < 0.002) return;
    if (rect.right < 0 || rect.left > this.width || rect.bottom < 0 || rect.top > this.height) return;
    const renderer = this.front;
    const x = rect.left;
    const y = this.height - rect.bottom;
    if (camera instanceof PerspectiveCamera) {
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
    }
    renderer.setScissorTest(true);
    renderer.setViewport(x, y, rect.width, rect.height);
    renderer.setScissor(x, y, rect.width, rect.height);
    renderer.clearDepth();
    renderer.render(scene, camera);
    if (opacity < 0.998) {
      this.viewFade.uniforms['uKeep'].value = opacity;
      this.viewFade.render(renderer);
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, this.width, this.height);
  }

  dispose(): void {
    this.sky.dispose();
    this.discs.dispose();
    this.rocket.dispose();
    this.receipt.dispose();
    this.wallShadow.dispose();
    this.holeTarget.dispose();
    this.holeCopy.dispose();
    this.warpTarget.dispose();
    this.warpCopy.dispose();
    this.viewFade.dispose();
    this.warp.dispose();
    this.back.dispose();
    this.front.dispose();
  }
}

function createViewScene(): Scene {
  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, 1.1));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(-0.6, 1, 1);
  scene.add(sun);
  return scene;
}

function placeCamera(camera: PerspectiveCamera, size: number): void {
  const distance = (size * 1.2) / Math.sin((15 * Math.PI) / 180);
  camera.position.set(0, 0, distance);
  camera.lookAt(0, 0, 0);
}

const KEEP_FRAGMENT = /* glsl */ `
uniform float uKeep;
void main() {
  gl_FragColor = vec4(uKeep);
}
`;

const COPY_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uMap, vUv);
}
`;
