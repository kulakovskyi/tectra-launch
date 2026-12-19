import { NOISE_GLSL } from './noise-glsl.data';

export const WARP_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uTravel;
uniform float uBase;
uniform float uCover;
uniform float uSoft;
uniform float uWarp;
uniform float uBurn;
uniform float uWhite;
uniform float uNudge;
uniform vec2 uPointer;
varying vec2 vUv;

${NOISE_GLSL}

const vec3 RED = vec3(1.0, 0.07, 0.05);
const vec3 EMBER = vec3(1.0, 0.36, 0.12);
const vec3 DEEP = vec3(0.32, 0.0, 0.01);
const vec3 HOT = vec3(1.0, 0.82, 0.7);

float hash11(float x) { return fract(sin(x * 127.1) * 43758.5453); }

float shafts(vec2 uv, float layer, float t) {
  float scale = 46.0 + layer * 22.0;
  float x = uv.x * scale + t * (0.35 + layer * 0.15) + layer * 13.7;
  float id = floor(x);
  float f = fract(x);
  float on = step(0.38 + layer * 0.08, hash11(id + layer * 31.0));
  float width = mix(0.08, 0.42, hash11(id * 1.7 + layer));
  float core = smoothstep(width, width * 0.25, abs(f - 0.5));
  float halo = exp(-abs(f - 0.5) / max(width, 0.04) * 2.2);
  float flicker = 0.75 + 0.25 * sin(t * (1.3 + hash11(id) * 3.0) + id);
  return on * (core * 0.8 + halo * 0.5) * flicker;
}

vec3 curtain(vec2 uv, float t, out float alpha) {
  vec2 p = uv;
  p.x += snoise(vec3(uv * vec2(2.0, 3.0), t * 0.5)) * 0.0022 * (0.5 + uCover);
  float height = mix(uBase, 1.0 + uSoft, uCover) + uNudge * 0.04;
  vec3 color = vec3(0.0);
  alpha = 0.0;
  for (int i = 0; i < 3; i++) {
    float layer = float(i);
    float lane = floor(p.x * (46.0 + layer * 22.0) + t * (0.35 + layer * 0.15) + layer * 13.7);
    float own = (hash11(lane * 3.1 + layer) - 0.5) * 0.22 * uCover;
    float jag = fbm3(vec3(p.x * 7.0 + layer, t * 0.25, layer), 3, 2.1, 0.5) * 0.06;
    float top = height + own + jag * (0.4 + uCover) - layer * 0.03 * (1.0 - uCover);
    float body = smoothstep(top, top - max(uSoft * 0.8, 0.01) - 0.06 * layer, p.y);
    float s = shafts(p, layer, t);
    float flow = fbm3(vec3(p.x * 5.0, p.y * 2.5 - t * (1.2 + layer * 0.4), t * 0.15 + layer), 4, 2.0, 0.5) * 0.5 + 0.5;
    float depth = 1.0 - layer * 0.28;
    vec3 shaftColor = mix(RED, EMBER, pow(flow, 3.0)) * s * (0.6 + 0.9 * flow) * depth;
    float glowTop = exp(-max(p.y - top, 0.0) * 40.0) * smoothstep(top + 0.08, top - 0.01, p.y);
    color += shaftColor * body + RED * s * glowTop * 0.8 * depth;
    alpha = max(alpha, clamp((s * 0.9 + 0.25) * body * depth, 0.0, 1.0));
  }
  float haze = smoothstep(0.55, 0.0, p.y) * mix(0.0, 0.45, uCover + 0.15);
  color += DEEP * haze;
  alpha = max(alpha, haze * 0.8);
  float embers = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 g = vec2(p.x * (34.0 + fi * 21.0), p.y * (9.0 + fi * 4.0) - t * (1.4 + fi * 0.7) * (0.5 + uCover * 2.5));
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    f.x += sin(t * 2.0 + id.y) * 0.2;
    float h = hash12(id + fi * 13.0);
    float spark = step(0.955, h) * exp(-length(f * vec2(1.0, 0.25)) * 10.0);
    embers += spark * (0.5 + 0.5 * sin(t * 9.0 + h * 40.0));
  }
  float emberZone = smoothstep(height + 0.35, height - 0.05, p.y);
  color += HOT * embers * emberZone * (0.5 + uCover * 1.5);
  alpha = max(alpha, clamp(embers * emberZone, 0.0, 1.0));
  return color;
}

vec3 nebula(vec2 q, float travel, float burn) {
  vec3 ray = normalize(vec3(q, 1.15));
  vec3 color = vec3(0.0);
  float transmittance = 1.0;
  for (int i = 0; i < 5; i++) {
    float s = 0.35 + float(i) * 0.77;
    vec3 p = ray * s;
    float radial = length(p.xy) / max(p.z, 0.001);
    vec3 n = vec3(p.xy * 1.4, p.z * 0.45 + travel * 0.6);
    float density = fbm3(n, 3, 2.05, 0.5) * 0.5 + 0.5;
    density = smoothstep(0.4, 0.92, density) * smoothstep(0.15, 0.9, radial);
    vec3 emission = mix(DEEP * 1.6, mix(RED, EMBER, density), density) * (0.6 + burn * 1.4);
    color += transmittance * emission * density * 0.75;
    transmittance *= 1.0 - density * 0.3;
  }
  return color;
}

vec3 streaks(vec2 q, float travel, float burn) {
  float r = length(q);
  float a = atan(q.y, q.x);
  vec3 streakColor = vec3(0.0);
  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float sectors = 110.0 + fl * 90.0;
    float sa = (a / 6.2831853 + 0.5) * sectors;
    float sid = floor(sa);
    float h = hash11(sid * 1.31 + fl * 17.0);
    float z = fract(h * 7.3 - travel * (0.18 + h * 0.22 + fl * 0.05));
    float head = 0.06 / max(z, 0.015);
    float tail = head * (1.0 - (0.06 + burn * 0.55) * (1.0 - z));
    float along = smoothstep(tail, head, r) * (1.0 - smoothstep(head, head * 1.015, r));
    float across = 1.0 - smoothstep(0.0, 0.5, abs(fract(sa) - 0.5) * (1.6 + fl * 0.6));
    float bright = step(0.42, h) * along * across * smoothstep(0.0, 0.25, 1.0 - z) * (0.6 + 0.6 * h);
    streakColor += bright * mix(EMBER, HOT, h);
  }
  return streakColor * (1.0 + burn * 1.8);
}

vec3 light(vec2 q, vec2 straight, float burn) {
  float r = length(q);
  float core = exp(-r * mix(7.0, 2.4, burn));
  float flare = exp(-abs(straight.y) * 55.0) * exp(-abs(straight.x) * mix(3.5, 0.9, burn));
  float rings = exp(-pow((r - 0.18 - burn * 0.25) / 0.012, 2.0)) * 0.15 * burn;
  return mix(RED, HOT, burn) * core * (0.5 + burn * 3.2) + vec3(1.0, 0.55, 0.45) * flare * (0.25 + burn * 1.6) + HOT * rings;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 uv = fc / uResolution;
  float aspect = uResolution.x / uResolution.y;
  float t = uTime;
  float curtainAlpha = 0.0;
  vec3 color = vec3(0.0);
  if (uWarp < 0.999) color = curtain(uv, t, curtainAlpha);
  float alpha = curtainAlpha;

  if (uWarp > 0.001) {
    vec2 q = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 straight = q;
    float swirl = uWarp * 0.35 / (length(q) + 0.4);
    float cs = cos(swirl), sn = sin(swirl);
    q = mat2(cs, -sn, sn, cs) * q;
    vec2 dir = normalize(q + 0.0001) * 0.004 * uWarp * (0.5 + uBurn);
    vec3 warpColor = nebula(q, uTravel, uBurn) + light(q, straight, uBurn);
    warpColor += vec3(streaks(q + dir, uTravel, uBurn).r, streaks(q, uTravel, uBurn).g, streaks(q - dir, uTravel, uBurn).b);
    float vignette = 1.0 - smoothstep(0.5, 1.3, length(q)) * 0.55;
    warpColor *= vignette;
    float fold = smoothstep(0.0, 1.0, uWarp);
    color = mix(color, warpColor, fold);
    alpha = mix(alpha, 1.0, fold);
  }

  vec2 c = (uv - 0.5) * vec2(aspect, 1.0);
  float white = smoothstep(0.0, 0.6, uWhite * 1.45 - length(c));
  color = 1.0 - exp(-color * 1.5);
  color = mix(color, vec3(1.0), white);
  alpha = max(alpha, white);
  float grain = (hash12(fc * 0.5 + fract(t * 13.0) * 97.0) - 0.5) * 0.05;
  color = clamp(color + grain * alpha, 0.0, 1.0);
  gl_FragColor = vec4(color * alpha, alpha);
}
`;
