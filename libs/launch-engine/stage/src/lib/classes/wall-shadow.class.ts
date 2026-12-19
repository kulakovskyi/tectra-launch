import {
  AnimationAction,
  AnimationMixer,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OrthographicCamera,
  Scene,
  Vector2,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BLUR_FRAGMENT, SHADOW_FRAGMENT } from '../data/shadow-glsl.data';
import { FullscreenPass } from './fullscreen-pass.class';

/**
 * The shadow an astronaut standing in front of the station wall casts on it: a rigged figure drawn
 * as a silhouette, blurred twice and laid on the wall with a slight projection skew. It waves once
 * when the reader arrives.
 */
export class WallShadow {
  ready = false;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-0.62, 0.62, 2.02, -0.08, -10, 10);
  private readonly figure = new Group();
  private mixer: AnimationMixer | null = null;
  private wave: AnimationAction | null = null;
  private idle: AnimationAction | null = null;
  private readonly silhouette = new WebGLRenderTarget(256, 420);
  private readonly blurA = new WebGLRenderTarget(128, 210);
  private readonly blurB = new WebGLRenderTarget(128, 210);
  private readonly blur = new FullscreenPass(BLUR_FRAGMENT, { uMap: { value: null }, uDirection: { value: new Vector2(1, 0) } });
  private readonly composite = new FullscreenPass(SHADOW_FRAGMENT, { uMap: { value: null }, uStrength: { value: 0.2 } });
  private waved = false;

  async load(url: string): Promise<void> {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    const black = new MeshBasicMaterial({ color: 0xffffff });
    gltf.scene.traverse((object: Object3D) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) mesh.material = black;
    });
    gltf.scene.rotation.y = -0.35;
    this.figure.add(gltf.scene);
    this.scene.add(this.figure);
    this.mixer = new AnimationMixer(gltf.scene);
    const clip = (name: string) => gltf.animations.find((animation) => animation.name.endsWith(name));
    const idle = clip('Idle_Neutral');
    const wave = clip('Wave');
    if (idle) {
      this.idle = this.mixer.clipAction(idle);
      this.idle.setLoop(LoopRepeat, Infinity).play();
    }
    if (wave) {
      this.wave = this.mixer.clipAction(wave);
      this.wave.setLoop(LoopOnce, 1);
      this.wave.clampWhenFinished = false;
    }
    this.mixer.addEventListener('finished', () => {
      this.idle?.reset().fadeIn(0.4).play();
    });
    this.ready = true;
  }

  /** Waves once when `active` turns on; resets when the reader scrolls back. */
  render(renderer: WebGLRenderer, rect: DOMRect, viewportHeight: number, dt: number, active: boolean, strength: number): void {
    if (!this.ready || !this.mixer) return;
    if (active && !this.waved && this.wave) {
      this.waved = true;
      this.idle?.fadeOut(0.3);
      this.wave.reset().fadeIn(0.3).play();
    }
    if (!active) this.waved = false;
    this.mixer.update(dt);

    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(this.silhouette);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);

    this.blur.uniforms['uMap'].value = this.silhouette.texture;
    this.blur.uniforms['uDirection'].value.set(1 / this.blurA.width, 0);
    renderer.setRenderTarget(this.blurA);
    renderer.clear();
    this.blur.render(renderer);
    this.blur.uniforms['uMap'].value = this.blurA.texture;
    this.blur.uniforms['uDirection'].value.set(0, 1 / this.blurB.height);
    renderer.setRenderTarget(this.blurB);
    renderer.clear();
    this.blur.render(renderer);
    renderer.setRenderTarget(previous);

    const x = rect.left;
    const y = viewportHeight - rect.bottom;
    renderer.setScissorTest(true);
    renderer.setViewport(x, y, rect.width, rect.height);
    renderer.setScissor(x, y, rect.width, rect.height);
    this.composite.uniforms['uMap'].value = this.blurB.texture;
    this.composite.uniforms['uStrength'].value = strength;
    this.composite.render(renderer);
    renderer.setScissorTest(false);
  }

  dispose(): void {
    for (const target of [this.silhouette, this.blurA, this.blurB]) target.dispose();
    this.blur.dispose();
    this.composite.dispose();
  }
}
