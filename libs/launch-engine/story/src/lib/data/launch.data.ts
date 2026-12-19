export const LAUNCH_POSE = {
  launchStart: 4.15,
  launchSpan: 2,
  ignition: 0.225,
  followStart: 0.345,
  followSpan: 0.6,
  rollStart: 0.425,
  rollDegrees: 90,
  climbScale: 0.849,
  towerShare: 0.84,
  padInset: 0.075,
  panWidths: 4.2859,
  panStart: 6.15,
  panEnd: 10.063,
};

export const REVEAL_STEPS = {
  start: 3.15,
  step: 0.5,
  early: 0.5,
  inSeconds: 1.7,
  outSeconds: 1.1,
};

export const STAGING = {
  from: 6.21,
  to: 8.25,
  separations: [0.12, 0.5] as const,
  coast: 0.55,
};

export const SMOKE = {
  count: 220,
  from: 4.42,
  to: 6.0,
};
