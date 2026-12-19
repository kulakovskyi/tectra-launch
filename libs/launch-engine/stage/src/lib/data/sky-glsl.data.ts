import { NOISE_GLSL } from './noise-glsl.data';

export const FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const SKY_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uTearIn;
uniform float uTearOut;
uniform float uNight;
uniform float uDrift;
uniform float uStreak;
uniform float uFlow;
uniform float uEarth;
uniform vec2 uEarthOffset;
uniform float uEarthScale;
uniform float uWarmth;
uniform vec4 uHole;
uniform sampler2D uEarthDay;
uniform sampler2D uEarthClouds;
varying vec2 vUv;

${NOISE_GLSL}

vec2 rot2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

vec3 starLayer(vec2 px, float cell, float chance, float angle, float seed, float bright) {
  vec2 q = rot2(px + vec2(uFlow * uResolution.y * (0.6 + seed * 0.15), 0.0), angle) / cell;
  vec2 id = floor(q);
  vec2 f = fract(q);
  float h = hash12(id + seed * 17.0);
  if (h > chance) return vec3(0.0);
  vec2 pos = hash22(id + seed * 31.0) * 0.76 + 0.12;
  float sizeRoll = hash12(id + seed * 7.0 + 3.0);
  float size = mix(1.1, 3.4, pow(sizeRoll, 9.0)) * uPixelRatio;
  vec2 d = rot2((f - pos) * cell, -angle);
  d.x /= 1.0 + uStreak * (0.4 + sizeRoll);
  float dist = length(d);
  float core = smoothstep(size * 0.5, 0.0, dist);
  float glow = exp(-dist / (size * 1.6)) * 0.35;
  float twinkle = 1.0 - 0.2 * (0.5 + 0.5 * sin(uTime * 0.25 * 6.2831 * (0.6 + h * 3.0) + h * 40.0));
  float warm = step(0.97, hash12(id + seed * 3.0 + 9.0));
  vec3 cool = mix(vec3(0.91, 0.96, 1.0), vec3(0.62, 0.83, 1.0), 0.6 * hash12(id + 5.0));
  vec3 color = mix(cool, vec3(1.0, 0.886, 0.77), warm);
  return color * (core * 1.5 + glow) * bright * twinkle * 1.5;
}

vec3 stars(vec2 px) {
  float density = mix(1.0, 0.08, pow(smoothstep(-0.35, 0.55, dot(px / uResolution.y - 0.5, vec2(0.5, 0.866))), 0.9));
  float clump = 0.4 + 0.6 * smoothstep(-0.3, 0.6, snoise(vec3(px / uResolution.y * 8.0, 1.7)));
  vec3 c = vec3(0.0);
  c += starLayer(px * 0.95, 9.0 * uPixelRatio, 0.16, 0.31, 1.0, 0.22) * density;
  c += starLayer(px * 0.97, 17.0 * uPixelRatio, 0.22, 1.07, 2.0, 0.45) * clump;
  c += starLayer(px * 1.01, 26.0 * uPixelRatio, 0.3, -0.62, 3.0, 0.6) * clump;
  c += starLayer(px * 1.04, 48.0 * uPixelRatio, 0.35, 2.21, 4.0, 0.9);
  return c;
}

vec3 earth(vec2 uv) {
  vec2 c = vec2(2.56, 8.91) * uEarthScale + uEarthOffset;
  float R = 8.97 * uEarthScale;
  vec2 d = (uv - c) / R;
  float r = length(d);
  float dist = (r - 1.0) * R;
  vec3 sun = normalize(vec3(-0.45, -0.55, 0.7));
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  if (r < 1.0) {
    vec3 n = vec3(d, sqrt(1.0 - r * r));
    float tilt = 0.35;
    vec3 q = vec3(n.x, n.y * cos(tilt) - n.z * sin(tilt), n.y * sin(tilt) + n.z * cos(tilt));
    float lat = asin(clamp(q.y, -1.0, 1.0));
    float lon = atan(q.x, q.z) + uTime * 0.004 + 2.2;
    vec2 tuv = vec2(fract(lon / 6.2831853 + 0.5), lat / 3.14159265 + 0.5);
    vec3 ground = texture2D(uEarthDay, tuv).rgb;
    float cloud = texture2D(uEarthClouds, tuv + vec2(uTime * 0.0006, 0.0)).r;
    ground = pow(ground, vec3(1.1)) * vec3(0.85, 0.95, 1.05);
    vec3 surface = mix(ground, vec3(0.9, 0.92, 0.95), smoothstep(0.15, 0.8, cloud));
    float ndl = dot(n, sun);
    float light = smoothstep(-0.25, 0.35, ndl) * (0.38 + 0.5 * max(ndl, 0.0));
    color = surface * light;
    float rim = exp(-max(-dist, 0.0) / 0.07) * 2.4;
    color += vec3(0.42, 0.62, 0.95) * (1.0 - exp(-(rim + 0.04) * 0.3)) * (0.2 + light);
    color = 1.0 - exp(-color * 1.25);
    alpha = 1.0;
  }
  float glow = exp(-max(dist, 0.0) / 0.012) + 0.06 * exp(-max(dist, 0.0) / 0.048);
  if (r >= 1.0) {
    float facing = smoothstep(-0.6, 0.6, dot(normalize(d), sun.xy));
    color += vec3(0.663, 0.804, 0.96) * glow * (0.35 + 0.65 * facing) * 0.9;
    alpha = max(alpha, clamp(glow, 0.0, 1.0));
  }
  return color;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 screenUv = vec2(fc.x / uResolution.x, 1.0 - fc.y / uResolution.y);
  float aspect = uResolution.x / uResolution.y;
  float tearIn = paperTear(screenUv, aspect, uTearIn, uTime);
  float tearOut = paperTear(screenUv, aspect, uTearOut, uTime + 11.0);
  float night = (1.0 - tearIn) * tearOut * uNight;
  if (night <= 0.001) discard;
  vec2 px = fc + vec2(0.0, uDrift * uResolution.y);
  vec3 color = stars(px);
  vec2 uv = (fc - 0.5 * uResolution) / uResolution.y;
  if (uEarth > 0.001) color = mix(color, color * 0.15 + earth(uv), uEarth);
  if (uWarmth > 0.001) {
    float glow = exp(-length((uv - uHole.xy) * vec2(0.55, 1.0)) / max(uHole.z, 0.001));
    color += vec3(0.65, 0.3, 0.12) * glow * uWarmth * 0.5;
  }
  float grain = (hash12(floor(fc / (1.5 * uPixelRatio)) + fract(uTime * 6.0) * 91.0) - 0.5) * 0.07;
  color += grain * 0.05;
  float vignette = 1.0 - 0.25 * smoothstep(0.4, 1.2, length(uv));
  gl_FragColor = vec4(max(color * vignette, 0.0) * night, night);
}
`;
