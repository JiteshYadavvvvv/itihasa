uniform vec3 uClothColor;
uniform vec3 uAccentColor;
uniform vec3 uLightPos;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vWorldPosition;
varying float vFoldShade;

void main() {
  vec3 N = normalize(vNormalDir);
  if (!gl_FrontFacing) {
    N = -N;
  }

  vec3 L = normalize(uLightPos - vWorldPosition);
  float wrapDiff = max((dot(N, L) + 0.5) / 1.5, 0.0);

  float warp = sin(vUv.x * 210.0) * 0.5 + 0.5;
  float weft = sin(vUv.y * 260.0 + sin(vUv.x * 16.0) * 1.4) * 0.5 + 0.5;
  float weave = mix(0.92, 1.03, warp * 0.55 + weft * 0.45);

  float hemBand = smoothstep(0.06, 0.075, vUv.y) * (1.0 - smoothstep(0.105, 0.12, vUv.y));
  vec3 base = mix(uClothColor, uAccentColor, hemBand * 0.85);

  vec3 color = base * weave * (0.64 + wrapDiff * 0.38 + vFoldShade * 0.08);
  gl_FragColor = vec4(color, 0.98);
}
