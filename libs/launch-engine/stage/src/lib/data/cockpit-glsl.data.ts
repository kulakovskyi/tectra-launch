import { NOISE_GLSL } from './noise-glsl.data';

export const COCKPIT_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec4 uBox;
uniform float uTime;
uniform vec2 uLook;
varying vec2 vUv;

${NOISE_GLSL}

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - uBox.xy) / uBox.zw;
  vec2 p = (uv - 0.5) * vec2(uBox.z / uBox.w, 1.0);
  vec3 color = mix(vec3(0.03, 0.035, 0.05), vec3(0.09, 0.1, 0.13), uv.y);
  vec2 wp = p - vec2(0.18 + uLook.x * 0.04, 0.12 + uLook.y * 0.03);
  float win = roundedBox(wp, vec2(0.55, 0.28), 0.08);
  if (win < 0.0) {
    vec3 sky = vec3(0.0);
    vec2 cell = floor(wp * 90.0);
    float star = step(0.985, hash12(cell)) * (0.5 + 0.5 * sin(uTime * 2.0 + hash12(cell + 2.0) * 30.0));
    sky += star * 0.8;
    float limb = wp.y + 0.18 - wp.x * 0.25;
    float earth = smoothstep(0.0, -0.01, limb);
    vec3 ground = mix(vec3(0.12, 0.3, 0.42), vec3(0.85, 0.9, 0.95), smoothstep(0.0, 0.4, snoise(vec3(wp * 7.0 + vec2(uTime * 0.02, 0.0), 1.0))));
    sky = mix(sky, ground * 0.9, earth);
    sky += vec3(0.55, 0.75, 1.0) * exp(-abs(limb) / 0.02) * 0.8;
    color = mix(color, sky, 1.0);
  }
  float frame = smoothstep(0.012, 0.0, abs(win) - 0.006);
  color = mix(color, vec3(0.35, 0.37, 0.42), frame * 0.8);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    vec2 lp = vec2(-0.75 + fi * 0.19, -0.36 + mod(fi, 3.0) * 0.03);
    float blink = step(0.4, fract(uTime * (0.3 + hash12(vec2(fi, 1.0))) + hash12(vec2(fi, 3.0))));
    vec3 lc = mix(vec3(1.0, 0.25, 0.2), vec3(0.3, 1.0, 0.5), step(0.5, hash12(vec2(fi, 5.0))));
    color += lc * exp(-length(p - lp) / 0.008) * (0.4 + 0.6 * blink);
  }
  float vignette = smoothstep(1.1, 0.3, length(p));
  gl_FragColor = vec4(color * vignette, 1.0);
}
`;
