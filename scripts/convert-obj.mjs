/* Converts an OBJ (e.g. the ESA/Hubble model) to GLB with creased normals: node scripts/convert-obj.mjs in.obj out.glb */
import { readFileSync, writeFileSync } from 'node:fs';
const three = new URL('../node_modules/three', import.meta.url).pathname;
const { Mesh, Group, MeshStandardMaterial } = await import(`${three}/build/three.module.js`);
const { OBJLoader } = await import(`${three}/examples/jsm/loaders/OBJLoader.js`);
const { GLTFExporter } = await import(`${three}/examples/jsm/exporters/GLTFExporter.js`);
const { mergeVertices, toCreasedNormals } = await import(`${three}/examples/jsm/utils/BufferGeometryUtils.js`);
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((r) => {
      this.result = r;
      this.onloadend?.();
      this.onload?.({ target: this });
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((r) => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(r).toString('base64')}`;
      this.onloadend?.();
      this.onload?.({ target: this });
    });
  }
};
const [input, output] = process.argv.slice(2);
const object = new OBJLoader().parse(readFileSync(input, 'utf8'));
const root = new Group();
object.traverse((child) => {
  if (!child.isMesh) return;
  const materials = Array.isArray(child.material) ? child.material : [child.material];
  let geometry = child.geometry;
  geometry.deleteAttribute('normal');
  geometry = toCreasedNormals(geometry, Math.PI / 4);
  const mats = materials.map((m) => new MeshStandardMaterial({ name: m.name.replace(/_\d+$/, '') }));
  root.add(new Mesh(geometry, mats.length === 1 ? mats[0] : mats));
});
const glb = await new GLTFExporter().parseAsync(root, { binary: true });
writeFileSync(output, Buffer.from(glb));
console.log('meshes', root.children.length, 'bytes', Buffer.from(glb).length);
