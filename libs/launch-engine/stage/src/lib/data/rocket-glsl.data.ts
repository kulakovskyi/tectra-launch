import { NOISE_GLSL } from './noise-glsl.data';

export const REVEAL_COMMON = /* glsl */ `
uniform float uFront;
uniform vec2 uRange;
uniform float uFade;
uniform vec4 uXray;
uniform float uXrayOn;
uniform float uPaper;
uniform float uTint;
uniform sampler2D uDecal;
uniform float uDecalAngle;
varying vec3 vRocket;

float revealHeight() {
  return mix(uRange.x - 0.15 * (uRange.y - uRange.x), uRange.y + 0.12 * (uRange.y - uRange.x), uFront);
}

float revealNoise(vec3 p) {
  float scale = 1.6 / max(uRange.y - uRange.x, 0.001);
  return snoise(p * scale * 3.0) * 0.6 + snoise(p * scale * 9.0) * 0.25;
}

float revealDepth(vec3 p) {
  float span = uRange.y - uRange.x;
  return revealHeight() - p.y + revealNoise(p) * span * 0.06;
}

float revealDrip(vec3 p, float b) {
  float span = uRange.y - uRange.x;
  float k = atan(p.z, p.x) * 14.0 / 3.14159 + p.x * 3.0;
  float P = fract(sin(floor(k) * 91.3) * 47453.1);
  float w = fwidth(k);
  float e = max(0.04, w * 0.5);
  float line = 1.0 - smoothstep(e - w, e + w, abs(fract(k) - 0.5));
  return line * (1.0 - smoothstep(0.0, span * 0.12 * mix(0.3, 1.2, P), -b)) * step(0.5, P) * step(-b, 0.0);
}

bool insideXray() {
  return uXrayOn > 0.5 && gl_FragCoord.x > uXray.x && gl_FragCoord.x < uXray.z && gl_FragCoord.y > uXray.y && gl_FragCoord.y < uXray.w;
}
`;

export const REVEAL_VERTEX_HEAD = /* glsl */ `
varying vec3 vRocket;
`;

export const REVEAL_FRAGMENT_HEAD = /* glsl */ `
${NOISE_GLSL}
${REVEAL_COMMON}
`;

export const REVEAL_FRAGMENT_DIFFUSE = /* glsl */ `
float revealB = revealDepth(vRocket);
bool revealDry = revealB < 0.0 && uPaper > 0.5;
float rocketAng = atan(vRocket.z - 0.74, vRocket.x + 0.01);
float rocketMetal = 0.0;
if (uTint > 0.5 && uTint < 1.5) {
  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  float y = vRocket.y;
  vec2 axis = vec2(vRocket.x + 0.01, vRocket.z - 0.74);
  float ang = atan(axis.y, axis.x);
  vec3 paint = vec3(0.8, 0.795, 0.77) * (0.88 + 0.12 * smoothstep(0.05, 0.6, lum));
  float band = step(4.35, y) * step(y, 4.85) + step(7.45, y) * step(y, 7.9) + step(9.55, y) * step(y, 9.95) + step(2.2, y) * step(y, 2.55);
  paint = mix(paint, vec3(0.6, 0.05, 0.06), band);
  float streaks = snoise(vec3(ang * 4.0, y * 0.35, 1.3)) * 0.5 + snoise(vec3(ang * 11.0, y * 1.4, 4.1)) * 0.25;
  float grime = smoothstep(-0.3, 0.8, streaks) * 0.22 + (1.0 - smoothstep(1.4, 4.6, y)) * 0.3 + smoothstep(0.55, 0.0, abs(fract(y / 3.05) - 0.12)) * 0.05;
  float speck = 0.0;
  paint *= 1.0 - grime - speck;
  float stringers = (cos(ang * 18.0) * 0.5 + 0.5) * (1.0 - step(4.35, y)) * step(1.45, y) * 0.05;
  paint *= 1.0 - stringers;
  float seam = exp(-pow((fract(y / 0.95) - 0.5) / 0.02, 2.0)) * 0.16;
  paint *= 1.0 - seam;
  float radiusR = length(axis);
  float quadrant = mod(floor((ang - uDecalAngle + 0.7854) / 1.5708), 2.0);
  float roll = quadrant * (step(1.45, y) * step(y, 2.2) + step(7.9, y) * step(y, 8.4) + step(3.95, y) * step(y, 4.35));
  paint = mix(paint, vec3(0.035, 0.035, 0.04) * (1.0 + grime), roll);
  for (int side = 0; side < 2; side++) {
    float a0 = uDecalAngle + float(side) * 3.14159;
    float da = atan(sin(ang - a0), cos(ang - a0));
    vec2 duv = vec2(0.5 - da * radiusR / 0.3, (y - 2.66) / 1.26);
    float inside = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
    float ink = texture2D(uDecal, clamp(duv, 0.0, 1.0)).a * inside * (0.95 - 0.2 * smoothstep(0.2, 0.9, streaks));
    paint = mix(paint, vec3(0.025, 0.025, 0.03), ink);
  }
  float metal = 1.0 - step(1.45, y);
  rocketMetal = metal;
  vec3 bell = vec3(0.3, 0.3, 0.31) * (0.75 + 0.45 * lum);
  paint = mix(paint, bell, metal);
  float cone = step(10.0, y) * step(y, 11.0);
  paint = mix(paint, vec3(0.78, 0.79, 0.8) * (0.8 + 0.25 * lum), cone);
  diffuseColor.rgb = paint;
} else if (uTint > 1.5) {
  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, 0.3) * 2.1 + 0.08;
}
if (revealDry) {
  diffuseColor.rgb = vec3(0.93);
}
`;

export const REVEAL_FRAGMENT_TAIL = /* glsl */ `
{
  float span = uRange.y - uRange.x;
  float band = pow(1.0 - smoothstep(0.0, span * 0.09, revealB), 2.0) * 1.03 * step(0.0, revealB);
  float drip = revealDrip(vRocket, revealB) * 1.11;
  float V = clamp(band + drip, 0.0, 1.0) * uPaper * (1.0 - step(0.999, uFront));
  float O = pow(V, 9.0);
  vec3 hot = mix(vec3(0.706, 0.706, 1.0), vec3(0.957, 0.949, 1.0), O);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hot * 1.4, V);
  if (revealDry) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.95), 0.45);
  }
  if (insideXray()) gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
  gl_FragColor.rgb *= uFade;
  gl_FragColor.a *= uFade;
}
`;

export const LINE_VERTEX = /* glsl */ `
varying vec3 vRocket;
void main() {
  vRocket = position;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  clip.z -= 0.0004 * clip.w;
  gl_Position = clip;
}
`;

export const LINE_FRAGMENT = /* glsl */ `
precision highp float;
${NOISE_GLSL}
${REVEAL_COMMON}
uniform float uInk;
uniform float uLineOpacity;
uniform vec3 uLineColor;
void main() {
  float b = revealDepth(vRocket);
  float span = uRange.y - uRange.x;
  float edge = smoothstep(span * 0.12, 0.0, abs(b)) ;
  float flooded = smoothstep(0.0, span * 0.05, b);
  vec3 color = mix(uLineColor, vec3(0.957, 0.949, 1.0), edge);
  float alpha = max(uLineOpacity * (1.0 - flooded), edge * (1.0 - step(0.999, uFront)));
  if (insideXray()) {
    color = vec3(1.0, 0.016, 0.03);
    alpha = 0.95;
  }
  alpha *= uFade * uInk;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

export const PLUME_VERTEX = /* glsl */ `
uniform float uAltitude;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec3 p = position;
  float along = 1.0 - uv.y;
  p.xz *= 1.0 + 1.1 * uAltitude * along * along;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

export const PLUME_FRAGMENT = /* glsl */ `
precision highp float;
${NOISE_GLSL}
uniform float uTime;
uniform float uThrottle;
uniform float uAltitude;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float v = 1.0 - vUv.y;
  float a = vUv.x * 6.2831853;
  vec2 ring = vec2(cos(a), sin(a));
  float t = uTime * 3.2 + uSeed * 7.31;
  float facing = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float centre = pow(facing, 2.2);
  float turbulence = snoise(vec3(ring * 0.7, v * 3.4 - t)) * 0.5 + snoise(vec3(ring * 1.6, v * 7.0 - t * 1.7)) * 0.25;
  float reach = mix(1.0, 2.2, uAltitude);
  float body = exp(-v * mix(2.3, 1.4, uAltitude) / reach) * (1.0 + turbulence * 0.35 * smoothstep(0.05, 0.4, v));
  float diamonds = pow(max(sin(v * 38.0 - 1.2) * 0.5 + 0.5, 0.0), 8.0) * (1.0 - smoothstep(0.0, 0.35, v)) * 0.35 * (1.0 - uAltitude);
  float y = clamp((body + diamonds) * centre * smoothstep(0.0, 0.06, v), 0.0, 1.4);
  vec3 coreS = vec3(1.0, 0.98, 0.92), hotS = vec3(1.0, 0.8, 0.38), flameS = vec3(1.0, 0.45, 0.1), smokeS = vec3(0.55, 0.32, 0.18);
  vec3 coreV = vec3(0.94, 0.97, 1.0), hotV = vec3(0.7, 0.82, 1.0), flameV = vec3(0.38, 0.55, 1.0), smokeV = vec3(0.12, 0.18, 0.45);
  vec3 core = mix(coreS, coreV, uAltitude), hot = mix(hotS, hotV, uAltitude), flame = mix(flameS, flameV, uAltitude), smoke = mix(smokeS, smokeV, uAltitude);
  vec3 col = mix(mix(mix(smoke, flame, smoothstep(0.08, 0.3, y)), hot, smoothstep(0.3, 0.62, y)), core, smoothstep(0.62, 0.95, y));
  float flicker = 1.0 + snoise(vec3(uTime * 14.0, uSeed * 7.31, 0.0)) * 0.08;
  vec3 outc = col * pow(y, 1.3) * 2.2 * flicker * uThrottle * (1.0 - smoothstep(0.75, 1.0, v));
  float alpha = clamp(max(max(outc.r, outc.g), outc.b), 0.0, 1.0);
  gl_FragColor = vec4(outc, alpha);
}
`;

export const SMOKE_VERTEX = /* glsl */ `
attribute vec4 aPuff;
attribute vec4 aLife;
uniform float uTime;
uniform float uScale;
varying vec2 vUv;
varying float vAlpha;
varying float vShade;
varying float vSeed;
void main() {
  float age = clamp((uTime - aLife.x) / aLife.y, 0.0, 1.0);
  float alive = step(aLife.x, uTime) * step(uTime, aLife.x + aLife.y);
  vec3 center = aPuff.xyz;
  vec2 drift = vec2(aLife.z, aLife.w);
  center.xz += vec2(drift.x, drift.y) * (1.0 - pow(1.0 - age, 2.2));
  center.y += age * 0.6 + age * age * 1.4;
  float size = aPuff.w * uScale * (0.45 + 2.2 * sqrt(age));
  vUv = uv;
  vAlpha = alive * smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.5, 1.0, age)) * 0.92;
  vShade = 0.95 - age * 0.18;
  vSeed = aPuff.x * 0.13 + aLife.x;
  vec4 mv = modelViewMatrix * vec4(center, 1.0);
  mv.xy += (position.xy) * size;
  gl_Position = projectionMatrix * mv;
}
`;

export const SMOKE_FRAGMENT = /* glsl */ `
precision highp float;
${NOISE_GLSL}
uniform float uOpacity;
uniform vec3 uGlow;
uniform float uGlowAmount;
varying vec2 vUv;
varying float vAlpha;
varying float vShade;
varying float vSeed;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  vec3 q = vec3(p * 1.4, vSeed);
  float n = snoise(q) * 0.35 + snoise(q * 2.3 + 4.0) * 0.18 + snoise(q * 5.1 + 9.0) * 0.08;
  float density = smoothstep(1.0, 0.15, r + n * 0.9);
  float eps = 0.06;
  float nx = snoise(q + vec3(eps, 0.0, 0.0)) - snoise(q - vec3(eps, 0.0, 0.0));
  float ny = snoise(q + vec3(0.0, eps, 0.0)) - snoise(q - vec3(0.0, eps, 0.0));
  vec3 normal = normalize(vec3(-nx * 2.2 - p.x * 0.9, -ny * 2.2 - p.y * 0.9, 0.7));
  float light = clamp(dot(normal, normalize(vec3(-0.45, 0.8, 0.6))), 0.0, 1.0);
  vec3 color = mix(vec3(0.7, 0.7, 0.72), vec3(0.99, 0.98, 0.96), light) * vShade;
  float under = (1.0 - smoothstep(-0.8, 0.4, p.y)) * uGlowAmount;
  color += uGlow * under * 0.75;
  float alpha = density * vAlpha * uOpacity;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

export const REVEAL_FRAGMENT_SURFACE = /* glsl */ `
if (uTint > 0.5 && uTint < 1.5 && !revealDry) {
  float y = vRocket.y;
  float ang = rocketAng;
  float body = step(1.45, y) * (1.0 - step(10.0, y));
  float stringers = (cos(ang * 18.0) * 0.5 + 0.5) * (1.0 - smoothstep(4.0, 4.35, y)) * smoothstep(1.45, 1.8, y);
  float seamY = exp(-pow((fract(y / 0.95) - 0.5) / 0.035, 2.0)) * body;
  float joints = exp(-pow((y - 4.85) / 0.05, 2.0)) + exp(-pow((y - 7.9) / 0.05, 2.0)) + exp(-pow((y - 9.95) / 0.05, 2.0));
  float h = stringers * 0.35 - seamY * 0.45 - joints * 0.7;
  float aa = clamp(1.0 - length(vec2(dFdx(y), dFdy(y))) * 18.0, 0.0, 1.0);
  float dHdx = dFdx(h) * 0.6 * aa;
  float dHdy = dFdy(h) * 0.6 * aa;
  vec3 sigmaX = dFdx(-vViewPosition);
  vec3 sigmaY = dFdy(-vViewPosition);
  vec3 r1 = cross(sigmaY, normal);
  vec3 r2 = cross(normal, sigmaX);
  float det = dot(sigmaX, r1) * faceDirection;
  vec3 grad = sign(det) * (dHdx * r1 + dHdy * r2);
  normal = normalize(abs(det) * normal - grad);
  float grime = snoise(vec3(ang * 3.0, y * 0.5, 2.7)) * 0.5 + 0.5;
  roughnessFactor = clamp(mix(0.38, 0.62, grime) + seamY * 0.1, 0.2, 0.85);
  roughnessFactor = mix(roughnessFactor, 0.32, rocketMetal);
  metalnessFactor = mix(0.04, 0.85, rocketMetal);
}
`;
