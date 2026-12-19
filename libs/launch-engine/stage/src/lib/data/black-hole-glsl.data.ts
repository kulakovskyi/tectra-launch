import { NOISE_GLSL } from './noise-glsl.data';

export const BLACK_HOLE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uTilt;
uniform float uAbsorb;
uniform float uFade;
uniform float uFlash;
varying vec2 vUv;

${NOISE_GLSL}

vec3 ramp(float x) {
  vec3 ember = vec3(0.639, 0.188, 0.047);
  vec3 amber = vec3(0.91, 0.329, 0.102);
  vec3 gold = vec3(1.0, 0.639, 0.353);
  vec3 cream = vec3(1.0, 0.949, 0.859);
  vec3 c = mix(ember, amber, smoothstep(0.14, 0.36, x));
  c = mix(c, gold, smoothstep(0.36, 0.7, x));
  return mix(c, cream, smoothstep(0.8, 1.1, x));
}

vec4 diskSample(vec3 p, vec3 dir, float spin) {
  float r = length(p.xz);
  float width = mix(1.0, 0.07 / 0.12, uAbsorb * uAbsorb);
  float rPhys = (r - 2.05) / max(width, 0.05) + 3.0;
  if (rPhys < 3.0 || rPhys > 16.0) return vec4(0.0);
  float T = pow(3.0 / rPhys, 0.75);
  float ang = atan(p.z, p.x);
  vec3 tangent = normalize(vec3(-p.z, 0.0, p.x));
  float v = min(0.9, 0.3 * sqrt(0.5 / max(r - 1.0, 0.05)));
  float cosTheta = dot(tangent, -dir);
  float g = sqrt(1.0 - v * v) / (1.0 - v * cosTheta) * sqrt(max(1.0 - 1.0 / r, 0.0));
  float kepler = spin / pow(rPhys, 1.5);
  float rings = 0.55 + 0.45 * (0.6 * snoise(vec3(rPhys * 3.1, cos(ang + kepler * 6.0) * 1.3, sin(ang + kepler * 6.0) * 1.3))
    + 0.3 * snoise(vec3(rPhys * 7.0, cos(ang * 2.0 + kepler * 9.0), sin(ang * 2.0 + kepler * 9.0) + 4.0))
    + 0.2 * snoise(vec3(rPhys * 15.0, ang * 3.0 + kepler * 14.0, 2.0)));
  float flecks = step(0.86, hash12(floor(vec2(rPhys * 22.0, (ang + kepler * 12.0) * 40.0))));
  float edge = 1.0 - smoothstep(16.0 - 6.0 * (0.65 + 0.35 * snoise(vec3(ang * 3.0, rPhys * 0.2, 1.0))), 16.0, rPhys);
  float inner = smoothstep(3.0, 3.6, rPhys);
  vec3 color = ramp(T * g * g / (2.0 / 3.0));
  float brightness = (T * 2.6 + 0.05) * clamp(pow(g, 4.0), 0.05, 2.2) * (rings + flecks * 0.35) * edge * inner;
  float density = brightness * 0.9;
  return vec4(color * brightness * 1.7, clamp(density, 0.0, 1.0));
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 uv = (fc - uCenter * uResolution) / (uResolution.y * uRadius);
  float camDist = 34.0;
  float tilt = radians(uTilt);
  vec3 camPos = vec3(0.0, sin(tilt) * camDist, cos(tilt) * camDist);
  vec3 forward = normalize(-camPos);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);
  float fov = 0.21;
  vec3 dir = normalize(forward + (uv.x * right + uv.y * up) * fov);

  vec3 L = cross(camPos, dir);
  float b = length(L);
  float bc = 2.598;
  float px = fov / (uResolution.y * uRadius) * camDist;

  vec3 pos = camPos;
  vec3 vel = dir;
  float h2 = dot(L, L);
  vec3 color = vec3(0.0);
  float trans = 1.0;
  bool captured = false;
  float spin = uTime * 0.15 * 6.2831;
  for (int i = 0; i < 260; i++) {
    float r = length(pos);
    if (r < 1.0) { captured = true; break; }
    if (r > camDist * 1.3 && dot(pos, vel) > 0.0) break;
    float dt = clamp(0.06 * r, 0.02, 1.2);
    vec3 acc = -1.5 * h2 * pos / pow(r, 5.0);
    vec3 prev = pos;
    vel += acc * dt;
    pos += vel * dt;
    if (prev.y * pos.y < 0.0) {
      float t = prev.y / (prev.y - pos.y);
      vec3 hit = mix(prev, pos, t);
      vec4 d = diskSample(hit, normalize(vel), spin);
      color += trans * d.rgb;
      trans *= 1.0 - (1.0 - exp(-d.a * 3.0));
      if (trans < 0.02) break;
    }
  }
  float w = max(px * 0.7, 0.02 * (1.0 - 0.0));
  float ring = exp(-pow((b - bc - 0.02) / w, 2.0)) * 1.4 + 0.1 * exp(-abs(b - bc) / 0.4);
  float beam = 1.0 - sin(atan(uv.y, uv.x) - spin * 0.1) * 0.18;
  color += vec3(1.0, 0.93, 0.85) * ring * beam * (0.35 + uAbsorb * 0.9);
  color += vec3(1.0, 0.9, 0.8) * uFlash * exp(-pow((b - bc) / 0.25, 2.0)) * 2.5;
  float alpha = captured ? 1.0 : clamp(1.0 - trans + ring * 0.5, 0.0, 1.0);
  if (captured) color *= trans;

  float m = max(max(color.r, color.g), color.b);
  if (m > 0.0) {
    float mm = min(m, 1.1) + log(1.0 + 1.6 * max(m - 1.1, 0.0)) / 1.6;
    color = 1.0 - exp(-color * mm / m * 1.4);
  }
  float glow = exp(-max(b - bc, 0.0) / 6.0) * 0.08 * (1.0 - uAbsorb);
  color += vec3(0.65, 0.3, 0.12) * glow;
  alpha = max(alpha, glow * 0.8);
  gl_FragColor = vec4(color * uFade, alpha * uFade);
}
`;

export const COLLAPSE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uPinch;
uniform float uFlare;
uniform float uSpin;
uniform float uFade;
uniform float uStretch;
uniform float uLine;
uniform float uLoud;
varying vec2 vUv;

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 p = (fc - uCenter * uResolution) / uResolution.y;
  float px = 1.0 / uResolution.y;
  vec3 color = vec3(0.0);
  float alpha = 0.0;
  if (uFade > 0.001) {
    float R = uRadius;
    float d = 1e5;
    vec2 last = vec2(0.0);
    for (int i = 0; i <= 96; i++) {
      float th = float(i) / 96.0 * 6.2831853 + uSpin;
      vec2 c = vec2(R * cos(th) * (1.0 - uPinch) + R * uPinch * 0.55 * sin(2.0 * th), R * sin(th));
      if (i > 0) d = min(d, segmentDistance(p, last, c));
      last = c;
    }
    float core = exp(-pow(d / (1.6 * px), 2.0));
    float halo = exp(-d / (0.018 + R * 0.06)) * 0.55;
    vec3 ringColor = mix(vec3(1.0, 0.94, 0.86), vec3(0.96, 0.95, 1.0), uPinch);
    color += ringColor * (core * 1.2 + halo) * uFade;
    float flare = exp(-abs(p.y) / (1.2 * px + 0.004 * (1.0 - uFlare))) * exp(-abs(p.x) / (0.02 + 0.5 * uFlare)) * uFlare;
    color += vec3(0.82, 0.82, 1.0) * flare * 1.4;
    float shadow = R > 0.0 ? smoothstep(R * 0.98, R * 0.7, length(p * vec2(1.0 / max(1.0 - uPinch * 0.6, 0.2), 1.0))) * (1.0 - uPinch) : 0.0;
    alpha = clamp(max(max(core, halo), flare) * uFade + shadow * uFade, 0.0, 1.0);
    color = mix(color, color, shadow);
  }
  if (uLine > 0.001) {
    float x = p.x * uResolution.y;
    float bell = exp(-pow(x / (200.0 + 600.0 * uStretch), 2.0));
    float wave = sin(x * 0.0142 + uTime * 1.35) + sin(x * 0.0176 - uTime * 1.7) + sin(x * 0.0124 + uTime * 2.05) + sin(x * 0.0196 - uTime * 1.15);
    float y = wave * 0.25 * 105.0 * uLoud * bell * px;
    float dist = abs(p.y - y);
    float core = exp(-pow(dist / (1.4 * px), 2.0)) * bell;
    float glow = exp(-dist / (6.0 * px)) * 0.5 * bell;
    float reach = smoothstep(0.0, 1.0, 1.0 - abs(x) / (40.0 + 900.0 * uStretch));
    color += (vec3(0.957, 0.949, 1.0) * core + vec3(0.706, 0.706, 1.0) * glow) * uLine * reach;
    alpha = max(alpha, clamp((core + glow) * uLine * reach, 0.0, 1.0));
  }
  gl_FragColor = vec4(color, alpha);
}
`;
