uniform float uTime;
uniform float uTransition;
uniform vec3 uPaperColor;
uniform vec3 uConcreteColor;
uniform vec3 uInkColor;
uniform vec3 uAccentColor;
uniform vec3 uLightPos;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vWorldPosition;

float gridLine(vec2 coord, float width) {
  vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(fwidth(coord), vec2(0.0001));
  float line = min(grid.x, grid.y);
  return 1.0 - min(line / width, 1.0);
}

void main() {
  vec3 N = normalize(vNormalDir);
  vec3 L = normalize(uLightPos - vWorldPosition);
  float wrapDiff = max((dot(N, L) + 0.45) / 1.45, 0.0);

  vec2 planarCoord = (abs(N.y) > 0.7)
    ? vWorldPosition.xz
    : vec2(vWorldPosition.x + vWorldPosition.z, vWorldPosition.y);

  float majorGrid = gridLine(planarCoord * 0.9, 1.25);
  float minorGrid = gridLine(planarCoord * 3.6, 0.9) * 0.28;
  float draftingLines = clamp(majorGrid + minorGrid, 0.0, 1.0);

  float sweepCoord = clamp((vWorldPosition.y + 0.4) / 7.5, 0.0, 1.0);
  float seamBand = 1.0 - smoothstep(0.0, 0.09, abs(sweepCoord - uTransition));
  float fillFactor = smoothstep(sweepCoord - 0.12, sweepCoord + 0.08, uTransition);

  vec3 solidConcrete = uConcreteColor * (0.62 + wrapDiff * 0.42);
  solidConcrete = mix(solidConcrete, uInkColor, majorGrid * 0.12);

  vec3 draftingPaper = mix(uPaperColor, uInkColor, draftingLines * 0.55);

  vec3 color = mix(draftingPaper, solidConcrete, fillFactor);
  color = mix(color, uAccentColor, seamBand * 0.65);

  float alpha = mix(0.65 + draftingLines * 0.35, 1.0, fillFactor);
  gl_FragColor = vec4(color, alpha);
}
