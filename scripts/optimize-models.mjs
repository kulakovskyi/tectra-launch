import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2];
const MODELS = [
  { input: 'saturn-v.glb', output: 'saturn-v.glb', texture: '1024', ratio: '1' },
  { input: 'mobile-launcher.glb', output: 'launcher.glb', texture: '512', ratio: '1' },
  { input: 'z2.glb', output: 'astronaut.glb', texture: '2048', ratio: '0.6' },
  { input: 'hubble-eso.glb', output: 'hubble.glb', texture: '512', ratio: '0.6' },
  {
    input: 'astronaut-rig.glb',
    output: 'astronaut-rig.glb',
    texture: '64',
    ratio: '1',
    prepare: keepClips(['CharacterArmature|Wave', 'CharacterArmature|Idle_Neutral']),
  },
];

if (!source || !existsSync(source)) {
  console.error('Usage: npm run models -- <folder with the downloaded NASA models>');
  process.exit(1);
}

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule() });
const cli = join(root, 'node_modules', '.bin', 'gltf-transform');
for (const model of MODELS) {
  let input = join(source, model.input);
  if (!existsSync(input)) {
    console.warn(`Skipped ${model.output}: ${model.input} is not in the source folder`);
    continue;
  }
  if (model.prepare) {
    const document = await io.read(input);
    model.prepare(document);
    input = join(tmpdir(), `launch-${Date.now()}-${model.output}`);
    await io.write(input, document);
  }
  const output = join(root, 'apps', 'launch', 'public', 'models', model.output);
  mkdirSync(dirname(output), { recursive: true });
  const args = [
    'optimize',
    input,
    output,
    '--compress',
    'meshopt',
    '--texture-compress',
    'webp',
    '--texture-size',
    model.texture,
    '--palette',
    'false',
  ];
  if (model.ratio === '1') args.push('--simplify', 'false');
  else args.push('--simplify-ratio', model.ratio, '--simplify-error', '0.0015');
  execFileSync(cli, args, { stdio: 'inherit' });
  console.log(`${model.output}: ${(statSync(output).size / 1024).toFixed(0)} KB`);
}

function keepClips(names) {
  return (document) => {
    for (const animation of document.getRoot().listAnimations()) if (!names.includes(animation.getName())) animation.dispose();
  };
}
