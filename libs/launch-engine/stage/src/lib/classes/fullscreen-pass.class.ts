import { IUniform, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import { FULLSCREEN_VERTEX } from '../data/sky-glsl.data';

/** A shader drawn over the whole canvas (or the current viewport). */
export class FullscreenPass {
  readonly material: ShaderMaterial;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor(fragmentShader: string, uniforms: Record<string, IUniform>, blending: Partial<ShaderMaterial> = {}) {
    this.material = new ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader,
      uniforms,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      ...blending,
    });
    this.mesh = new Mesh(new PlaneGeometry(2, 2), this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  get uniforms(): Record<string, IUniform> {
    return this.material.uniforms;
  }

  render(renderer: WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
