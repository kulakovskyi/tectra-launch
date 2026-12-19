import { IUniform, Texture, Vector2, Vector4 } from 'three';

/** Uniforms shared by every mesh and line of one revealable part. */
export interface RevealUniforms {
  readonly uFront: IUniform<number>;
  readonly uRange: IUniform<Vector2>;
  readonly uFade: IUniform<number>;
  readonly uXray: IUniform<Vector4>;
  readonly uXrayOn: IUniform<number>;
  readonly uPaper: IUniform<number>;
  readonly uInk: IUniform<number>;
  readonly uTint: IUniform<number>;
  readonly uDecal: IUniform<Texture>;
  readonly uDecalAngle: IUniform<number>;
}
