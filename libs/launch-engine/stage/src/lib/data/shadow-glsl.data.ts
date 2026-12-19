export const BLUR_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec2 uDirection;
varying vec2 vUv;
void main() {
  float weights[7] = float[7](0.1964, 0.1748, 0.1232, 0.0688, 0.0304, 0.0106, 0.0029);
  vec4 sum = texture2D(uMap, vUv) * weights[0];
  for (int i = 1; i < 7; i++) {
    vec2 offset = uDirection * float(i) * 1.6;
    sum += texture2D(uMap, vUv + offset) * weights[i];
    sum += texture2D(uMap, vUv - offset) * weights[i];
  }
  gl_FragColor = sum;
}
`;

export const SHADOW_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform float uStrength;
varying vec2 vUv;
void main() {
  vec2 uv = vUv;
  uv.x += (uv.y - 0.05) * 0.16;
  uv.y = uv.y * 0.96 + 0.02;
  float near = texture2D(uMap, uv).a;
  float far = texture2D(uMap, uv + vec2(0.012, 0.006)).a;
  float shade = max(near, far * 0.6);
  float floorFade = smoothstep(0.0, 0.35, vUv.y);
  float alpha = shade * uStrength * mix(0.55, 1.0, floorFade) * smoothstep(1.0, 0.92, vUv.y);
  gl_FragColor = vec4(vec3(0.0), alpha);
}
`;
