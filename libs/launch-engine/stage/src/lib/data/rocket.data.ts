export const ROCKET_MODEL = {
  url: 'models/saturn-v.glb',
  launcherUrl: 'models/launcher.glb',
  hubbleUrl: 'models/hubble.glb',
  astronautUrl: 'models/astronaut.glb',
  baseY: -0.14,
  topY: 12.85,
  stageTops: [4.85, 7.9, 9.95] as const,
  engineTop: 1.3,
};

export const LAUNCHER_MODEL = {
  height: 2.46,
  heightToRocket: 1.02,
  rocketOffset: { x: -0.08, z: 0.0 },
  deckHeight: 0.3,
};
