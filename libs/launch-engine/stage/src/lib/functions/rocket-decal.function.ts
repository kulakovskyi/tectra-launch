import { CanvasTexture, LinearMipmapLinearFilter, Texture } from 'three';

const LETTERS = 'TECTRA';
let decal: CanvasTexture | null = null;

/** Stacked hull lettering for the rocket, drawn once and shared by every stage. */
export function rocketDecal(): Texture {
  if (decal) return decal;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 1024;
  decal = new CanvasTexture(canvas);
  decal.minFilter = LinearMipmapLinearFilter;
  decal.anisotropy = 8;
  const texture = decal;
  const draw = (): void => {
    const context = canvas.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#fff';
    context.strokeStyle = '#fff';
    context.lineWidth = 11;
    context.lineJoin = 'miter';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '400 128px Michroma, "Helvetica Neue", Arial, sans-serif';
    const step = canvas.height / LETTERS.length;
    LETTERS.split('').forEach((letter, index) => {
      context.save();
      context.translate(canvas.width / 2, step * (index + 0.5));
      context.scale(1.05, 1.2);
      context.fillText(letter, 0, 0);
      context.strokeText(letter, 0, 0);
      context.restore();
    });
    texture.needsUpdate = true;
  };
  draw();
  void document.fonts?.ready.then(draw);
  return texture;
}
