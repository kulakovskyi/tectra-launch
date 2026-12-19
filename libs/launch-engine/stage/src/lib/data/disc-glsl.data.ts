import { NOISE_GLSL } from './noise-glsl.data';

export const DISC_VERTEX = /* glsl */ `
uniform float uThickness;
varying vec2 vDisc;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vRadial;
varying vec3 vGroove;
varying float vSide;

void main() {
  vec3 p = position;
  float a = atan(p.y, p.x);
  float r = length(p.xy);
  float H = clamp(abs(p.z) / 0.08, 0.0, 1.0) * 1.5707963;
  float wobble = (0.6 * sin(7.0 * a + 1.3) + 0.3 * sin(13.0 * a + 4.1) + 0.1 * sin(29.0 * a + 2.2)) * 0.35 * 0.004 * smoothstep(0.8, 1.0, r);
  vec2 xy = p.xy * (1.0 - (1.0 - cos(H)) * uThickness * 0.8 + wobble);
  vec3 flat3 = vec3(xy, sign(p.z) * sin(H) * uThickness);
  vDisc = xy;
  vSide = sign(p.z);
  vec4 world = modelMatrix * vec4(flat3, 1.0);
  vWorldPos = world.xyz;
  vec3 n = abs(p.z) > 0.07 ? vec3(0.0, 0.0, sign(p.z)) : normalize(vec3(p.xy, 0.0));
  vWorldNormal = normalize(mat3(modelMatrix) * n);
  vec2 radial2 = r > 0.0001 ? p.xy / r : vec2(1.0, 0.0);
  vRadial = normalize(mat3(modelMatrix) * vec3(radial2, 0.0));
  vGroove = normalize(mat3(modelMatrix) * vec3(-radial2.y, radial2.x, 0.0));
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const DISC_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uOpacity;
uniform float uTearIn;
uniform float uTearOut;
uniform float uTearMask;
uniform float uNightForce;
uniform float uCover;
uniform float uHue;
uniform sampler2D uCoverMap;
uniform sampler2D uScratchMap;
uniform vec3 uCameraUp;
uniform vec3 uCameraRight;
varying vec2 vDisc;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vRadial;
varying vec3 vGroove;
varying float vSide;

${NOISE_GLSL}

vec3 blob(vec3 dir, float azimuth, float elevation, float size, vec3 color) {
  float az = radians(azimuth + 72.0);
  float el = radians(elevation + 5.0);
  vec3 c = vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  float d = 1.0 - dot(dir, c);
  return color * exp(-d * 34.0 / size) * 1.25;
}

vec3 hueShift(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float cs = cos(a);
  return c * cs + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cs);
}

vec3 envMap(vec3 dir) {
  vec3 c = vec3(0.012, 0.014, 0.026);
  c += blob(dir, 0.0, -35.0, 4.4, vec3(0.353, 0.549, 1.0));
  c += blob(dir, 45.0, -35.0, 4.4, vec3(1.0, 0.624, 0.784));
  c += blob(dir, 90.0, -35.0, 4.4, vec3(0.561, 0.847, 1.0));
  c += blob(dir, 135.0, -35.0, 4.4, vec3(0.678, 0.886, 0.871));
  c += blob(dir, 180.0, -35.0, 4.4, vec3(0.318, 0.573, 1.0));
  c += blob(dir, 225.0, -35.0, 4.4, vec3(0.122, 0.204, 0.729));
  c += blob(dir, 270.0, -35.0, 4.4, vec3(0.541, 0.486, 1.0));
  c += blob(dir, 315.0, -35.0, 4.4, vec3(1.0, 0.722, 0.627));
  c += blob(dir, 20.0, 25.0, 3.6, vec3(0.722, 0.784, 1.0));
  c += blob(dir, 80.0, 25.0, 3.6, vec3(0.29, 0.361, 1.0));
  c += blob(dir, 140.0, 25.0, 3.6, vec3(0.416, 0.816, 0.91));
  c += blob(dir, 200.0, 25.0, 3.6, vec3(0.227, 0.549, 1.0));
  c += blob(dir, 260.0, 25.0, 3.6, vec3(0.627, 0.549, 1.0));
  c += blob(dir, 320.0, 25.0, 3.6, vec3(1.0, 0.561, 0.753));
  return hueShift(c, uHue);
}

float band(float x, float ph, float f, float k) {
  return pow(max(cos((x - ph) * f) * 0.5 + 0.5, 0.0), k);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 screenUv = vec2(fc.x / uResolution.x, 1.0 - fc.y / uResolution.y);
  float aspect = uResolution.x / uResolution.y;
  float paper = paperTear(screenUv, aspect, uTearIn, uTime);
  float stay = paperTear(screenUv, aspect, uTearOut, uTime + 11.0);
  float night = max(1.0 - paper, uNightForce);
  float visible = mix(1.0, paper, uTearMask) * stay;
  if (visible < 0.002) discard;

  float r = length(vDisc);
  if (r < 0.145) discard;
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 radial = normalize(vRadial);
  vec3 groove = normalize(vGroove);

  vec2 rv = vec2(dot(radial, uCameraRight), dot(radial, uCameraUp));
  float va = atan(rv.y, rv.x);

  float brightness = mix(1.05, 1.0, night);
  vec3 base = mix(vec3(0.01, 0.025, 0.14), vec3(0.04, 0.14, 0.7), band(va, 2.2, 2.0, 1.5));
  base = hueShift(base, uHue);
  float data = smoothstep(0.30, 0.32, r) * (1.0 - smoothstep(0.965, 0.972, r));

  vec3 lightDirs[4] = vec3[4](
    normalize(uCameraRight * 0.6 + uCameraUp * 0.8 + cameraPosition * 0.0 + normalize(cameraPosition - vWorldPos) * 0.4),
    normalize(-uCameraRight * 0.9 + uCameraUp * 0.2 + normalize(cameraPosition - vWorldPos) * 0.5),
    normalize(uCameraRight * 0.2 - uCameraUp * 0.9 + normalize(cameraPosition - vWorldPos) * 0.4),
    normalize(-uCameraRight * 0.4 + uCameraUp * 0.6 + normalize(cameraPosition - vWorldPos) * 0.9)
  );
  vec3 lightColors[4] = vec3[4](
    vec3(0.25, 0.85, 1.0),
    vec3(0.2, 0.32, 1.0),
    vec3(0.45, 0.3, 0.95),
    vec3(0.6, 0.85, 1.0)
  );
  vec3 wedges = vec3(0.0);
  vec3 rainbow = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 L = lightDirs[i];
    vec3 H = normalize(L + V);
    float th = dot(groove, H);
    float kk = sqrt(max(0.0, 1.0 - th * th));
    float wide = pow(kk, 5.0);
    float tight = pow(kk, 60.0);
    vec3 col = hueShift(lightColors[i], uHue * 0.6);
    wedges += col * (wide * 0.32 + tight * 0.35) * (i == 0 || i == 3 ? 1.0 : 0.55);
    vec3 thc = vec3(th - 0.09, th, th + 0.09);
    vec3 kc = sqrt(max(vec3(0.0), 1.0 - thc * thc));
    rainbow += vec3(pow(kc.r, 70.0) * 0.6, pow(kc.g, 70.0), pow(kc.b, 70.0)) * 0.5 * (0.5 + 0.5 * dot(col, vec3(0.33)));
  }
  float outer = 0.45 + 0.55 * smoothstep(0.3, 0.95, r);
  vec3 grating = rainbow * outer * data;

  vec3 R = reflect(-V, N);
  vec3 env = envMap(R) * 0.35;
  float envLum = dot(env, vec3(0.299, 0.587, 0.114));
  vec3 aniso = wedges * outer;
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 color = base * (0.8 + 0.5 * envLum) + aniso * data * 0.8 + grating * 0.4;
  color += vec3(0.937, 0.937, 0.988) * band(va, 0.9, 2.0, 7.0) * 0.18 * data;
  color += vec3(0.992, 0.808, 0.737) * band(va, 3.6, 1.0, 8.0) * 0.12 * data;
  color += env * (0.15 + fres * 0.6);

  float scratches = texture2D(uScratchMap, vDisc * 0.5 + 0.5).r;
  color += scratches * 0.18 * (0.2 + envLum);

  float hub = 1.0 - smoothstep(0.285, 0.3, r);
  float innerLip = smoothstep(0.18, 0.19, r) * (1.0 - smoothstep(0.2, 0.215, r));
  vec3 hubColor = vec3(0.12, 0.17, 0.32) * (0.5 + 0.6 * envLum) + aniso * 0.12 + env * 0.1;
  hubColor = mix(hubColor, vec3(0.929, 0.945, 0.976) * (0.35 + envLum), innerLip * 0.7);
  color = mix(color, hubColor, hub);
  float lip = smoothstep(0.29, 0.30, r) * (1.0 - smoothstep(0.305, 0.32, r));
  color = mix(color, vec3(0.5, 0.58, 0.8) * (0.35 + envLum + dot(aniso, vec3(0.2))), lip * 0.5);
  float rim = smoothstep(0.972, 0.986, r);
  vec3 rimColor = mix(vec3(0.627, 0.525, 0.525), vec3(0.875, 0.89, 0.925), night) * (0.5 + 0.7 * envLum + dot(aniso, vec3(0.15)));
  color = mix(color, rimColor, rim);

  if (uCover > 0.001 && vSide > 0.0) {
    float coverMask = smoothstep(0.225, 0.235, r) * (1.0 - smoothstep(0.962, 0.972, r)) * uCover;
    vec4 cover = texture2D(uCoverMap, vec2(vDisc.x * 0.5 + 0.5, vDisc.y * 0.5 + 0.5));
    vec3 printed = cover.rgb * (0.55 + 0.35 * envLum) + grating * 0.12 + aniso * 0.14 + env * (0.02 + fres * 0.3);
    color = mix(color, printed, coverMask);
  }

  float grain = (hash12(floor(fc / 1.5) + floor(uTime * 6.0) * 13.0) - 0.5) * 0.045;
  color = 1.0 - exp(-color * 1.0 * brightness);
  color += grain;

  float alpha = mix(0.7, 1.0, pow(1.0 - max(dot(N, V), 0.0), 3.0));
  alpha = mix(alpha, 1.0, max(uCover, data * 0.85 + rim));
  alpha *= uOpacity * visible;
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

export const RING_LINE_VERTEX = /* glsl */ `
attribute float aWeight;
varying vec2 vLocal;
varying float vWeight;
void main() {
  vLocal = position.xy;
  vWeight = aWeight;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const RING_LINE_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uPresence;
uniform vec3 uInk;
varying vec2 vLocal;
varying float vWeight;
void main() {
  float ang = atan(vLocal.y, vLocal.x) / 6.2831853;
  float p = fract(ang - uTime * 0.35 + length(vLocal) * 0.18);
  float a = 0.85 * uPresence * vWeight * (0.45 + pow(p, 6.0) * 0.8);
  if (a < 0.003) discard;
  gl_FragColor = vec4(uInk * a, a);
}
`;

export const HALO_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const HALO_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uStrength;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0 * 1.35;
  float r = length(p);
  float a = atan(p.y, p.x);
  float ring = exp(-abs(r - 1.02) * 14.0) * 0.55 + exp(-max(r - 1.0, 0.0) * 4.0) * step(1.0, r) * 0.35;
  vec3 color = mix(vec3(0.25, 0.35, 1.0), vec3(1.0, 0.35, 0.65), 0.5 + 0.5 * sin(a * 1.0 + 2.2 + uTime * 0.1));
  color = mix(color, vec3(0.55, 0.6, 1.0), 0.4);
  vec3 outc = color * ring * uStrength * smoothstep(1.35, 1.2, r);
  gl_FragColor = vec4(outc, 0.0);
}
`;
