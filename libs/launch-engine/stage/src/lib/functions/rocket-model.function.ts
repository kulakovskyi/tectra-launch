import {
  BufferGeometry,
  Float32BufferAttribute,
  EdgesGeometry,
  Group,
  IUniform,
  LineSegments,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { RevealUniforms } from '../types/rocket.interface';
import { rocketDecal } from './rocket-decal.function';
import {
  LINE_FRAGMENT,
  LINE_VERTEX,
  REVEAL_FRAGMENT_DIFFUSE,
  REVEAL_FRAGMENT_HEAD,
  REVEAL_FRAGMENT_SURFACE,
  REVEAL_FRAGMENT_TAIL,
  REVEAL_VERTEX_HEAD,
} from '../data/rocket-glsl.data';

/** Fresh uniforms for one part spanning `minY`…`maxY` in rocket space. */
export function createRevealUniforms(minY: number, maxY: number, xray: IUniform<Vector4>, xrayOn: IUniform<number>): RevealUniforms {
  return {
    uFront: { value: 0 },
    uRange: { value: new Vector2(minY, maxY) },
    uFade: { value: 1 },
    uXray: xray,
    uXrayOn: xrayOn,
    uPaper: { value: 1 },
    uInk: { value: 1 },
    uTint: { value: 0 },
    uDecal: { value: rocketDecal() },
    uDecalAngle: { value: Math.PI / 2 - 0.85 },
  };
}

/** Every mesh of a loaded model as geometry baked into the model's root space. */
export function bakeMeshes(root: Object3D): { geometry: BufferGeometry; material: MeshStandardMaterial }[] {
  root.updateMatrixWorld(true);
  const baked: { geometry: BufferGeometry; material: MeshStandardMaterial }[] = [];
  root.traverse((object) => {
    const mesh = object as Mesh<BufferGeometry, Material | Material[]>;
    if (!mesh.isMesh) return;
    const geometry = dequantize(mesh.geometry);
    geometry.applyMatrix4(mesh.matrixWorld);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (geometry.groups.length && materials.length > 1) {
      for (const group of geometry.groups) {
        const part = subsetByRange(geometry, group.start, group.count);
        baked.push({ geometry: part, material: materials[group.materialIndex ?? 0] as MeshStandardMaterial });
      }
    } else {
      baked.push({ geometry, material: materials[0] as MeshStandardMaterial });
    }
  });
  return baked;
}

/** Splits a geometry into pieces by the height of each triangle's centre. */
export function splitByHeight(geometry: BufferGeometry, cuts: readonly number[]): (BufferGeometry | null)[] {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const buckets: number[][] = cuts.map(() => []);
  buckets.push([]);
  for (let t = 0; t < count; t += 3) {
    const a = index ? index.getX(t) : t;
    const b = index ? index.getX(t + 1) : t + 1;
    const c = index ? index.getX(t + 2) : t + 2;
    const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
    let bucket = cuts.findIndex((cut) => y < cut);
    if (bucket < 0) bucket = cuts.length;
    buckets[bucket].push(a, b, c);
  }
  return buckets.map((triangles) => {
    if (!triangles.length) return null;
    const piece = new BufferGeometry();
    for (const name of Object.keys(geometry.attributes)) piece.setAttribute(name, geometry.getAttribute(name));
    piece.setIndex(triangles);
    return piece;
  });
}

/** A lit copy of a model material that shows paper until the reveal front floods it. */
export function createRevealMaterial(source: MeshStandardMaterial, uniforms: RevealUniforms): MeshStandardMaterial {
  const material = source.clone();
  if (uniforms.uTint.value === 1) {
    material.roughness = 0.5;
    material.metalness = 0.05;
  }
  material.transparent = true;
  material.premultipliedAlpha = true;
  material.side = source.side;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${REVEAL_VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRocket = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${REVEAL_FRAGMENT_HEAD}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${REVEAL_FRAGMENT_DIFFUSE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${REVEAL_FRAGMENT_SURFACE}`)
      .replace('#include <tonemapping_fragment>', `${REVEAL_FRAGMENT_TAIL}\n#include <tonemapping_fragment>`);
  };
  material.customProgramCacheKey = () => 'reveal';
  return material;
}

/** Feature lines of a geometry, drawn in ink until the part is revealed. */
export function createRevealLines(
  geometry: BufferGeometry,
  uniforms: RevealUniforms,
  threshold = 30,
): LineSegments<EdgesGeometry, ShaderMaterial> {
  const edges = new EdgesGeometry(geometry, threshold);
  const material = new ShaderMaterial({
    vertexShader: LINE_VERTEX,
    fragmentShader: LINE_FRAGMENT,
    uniforms: { ...uniforms, uLineOpacity: { value: 0.42 }, uLineColor: { value: new Vector3(0.102, 0.102, 0.102) } },
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  return new LineSegments(edges, material);
}

/** A group with a revealable mesh and its lines for every baked piece. */
export function buildRevealGroup(pieces: { geometry: BufferGeometry; material: MeshStandardMaterial }[], uniforms: RevealUniforms): Group {
  const group = new Group();
  for (const piece of pieces) {
    const mesh = new Mesh(piece.geometry, createRevealMaterial(piece.material, uniforms));
    const lines = createRevealLines(piece.geometry, uniforms);
    mesh.renderOrder = 1;
    lines.renderOrder = 2;
    group.add(mesh, lines);
  }
  return group;
}

function subsetByRange(geometry: BufferGeometry, start: number, count: number): BufferGeometry {
  const piece = new BufferGeometry();
  for (const name of Object.keys(geometry.attributes)) piece.setAttribute(name, geometry.getAttribute(name));
  const index = geometry.getIndex();
  const triangles: number[] = [];
  for (let i = start; i < start + count; i++) triangles.push(index ? index.getX(i) : i);
  piece.setIndex(triangles);
  return piece;
}

function dequantize(source: BufferGeometry): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const name of Object.keys(source.attributes)) {
    const attribute = source.getAttribute(name);
    const data = new Float32Array(attribute.count * attribute.itemSize);
    for (let i = 0; i < attribute.count; i++)
      for (let c = 0; c < attribute.itemSize; c++) data[i * attribute.itemSize + c] = attribute.getComponent(i, c);
    geometry.setAttribute(name, new Float32BufferAttribute(data, attribute.itemSize));
  }
  const index = source.getIndex();
  if (index) geometry.setIndex(Array.from(index.array as ArrayLike<number>));
  for (const group of source.groups) geometry.addGroup(group.start, group.count, group.materialIndex);
  return geometry;
}
