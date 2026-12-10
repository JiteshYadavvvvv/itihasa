uniform vec3 uClothColor;
uniform vec3 uGoldColor;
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
  float wrapDiff = max((dot(N, L) + 0.35) / 1.35, 0.0);

  // Handspun khadi warp & weft slub weave
  float warp = sin(vUv.x * 220.0) * 0.5 + 0.5;
  float weft = sin(vUv.y * 280.0 + sin(vUv.x * 18.0) * 1.5) * 0.5 + 0.5;
  float weave = mix(0.88, 1.04, warp * 0.55 + weft * 0.45);

  // Subtle woven ochre border strip near bottom hem
  float hemBand = smoothstep(0.06, 0.08, vUv.y) * (1.0 - smoothstep(0.11, 0.13, vUv.y));
  vec3 base = mix(uClothColor, uGoldColor, hemBand * 0.72);

  vec3 color = base * weave * (0.34 + wrapDiff * 0.72 + vFoldShade * 0.15);
  gl_FragColor = vec4(color, 0.96);
}

