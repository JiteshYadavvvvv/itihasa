uniform float uTime;
uniform float uTransition;
uniform vec3 uSolidColor;
uniform vec3 uWireColor;
uniform vec3 uGoldColor;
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
  vec3 V = normalize(cameraPosition - vWorldPosition);

  float diff = max(dot(N, L), 0.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

  // World-space architectural grid + finer sub-grid
  vec2 planarCoord = (abs(N.y) > 0.7)
    ? vWorldPosition.xz
    : vec2(vWorldPosition.x + vWorldPosition.z, vWorldPosition.y);

  float majorGrid = gridLine(planarCoord * 1.25, 1.4);
  float minorGrid = gridLine(planarCoord * 5.0, 1.0) * 0.35;
  float wirePattern = clamp(majorGrid + minorGrid, 0.0, 1.0);

  // Vertical sweep wave driving wireframe-to-solid transition
  float sweepCoord = clamp((vWorldPosition.y + 0.5) / 8.0, 0.0, 1.0);
  float edgeBand = 1.0 - smoothstep(0.0, 0.16, abs(sweepCoord - uTransition));
  float fillFactor = smoothstep(sweepCoord - 0.12, sweepCoord + 0.08, uTransition);

  vec3 solidLit = uSolidColor * (0.25 + diff * 0.85) + uGoldColor * fresnel * 0.18;
  vec3 wireframeView = mix(vec3(0.02, 0.03, 0.05), uWireColor, wirePattern * 0.9 + fresnel * 0.45);

  vec3 color = mix(wireframeView, solidLit, fillFactor);
  // Blueprint scanline pulse along the transition seam
  float scan = 0.7 + 0.3 * sin(vWorldPosition.y * 12.0 - uTime * 3.5);
  color += uWireColor * edgeBand * scan * 0.9;
  color += uWireColor * wirePattern * (1.0 - fillFactor * 0.82) * 0.55;

  // Keep solid parts opaque and wireframe segments translucent architectural holograms
  float alpha = clamp(mix(0.24 + wirePattern * 0.76, 1.0, fillFactor) + edgeBand * 0.4, 0.0, 1.0);
  gl_FragColor = vec4(color, alpha);
}
