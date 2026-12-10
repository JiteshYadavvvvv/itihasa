uniform float uTime;
uniform vec3 uBaseColor;
uniform vec3 uChiselColor;
uniform vec3 uHighlightColor;
uniform vec3 uLightPos;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vWorldPosition;

float chiselPattern(vec2 uv) {
  vec2 p = uv * 16.0;
  float gridA = abs(sin(p.x + sin(p.y * 0.55)));
  float gridB = abs(cos(p.y * 1.35 - cos(p.x * 0.75)));
  float groove = smoothstep(0.14, 0.45, gridA * gridB);

  float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float borderGroove = smoothstep(0.055, 0.085, edge) * (1.0 - smoothstep(0.085, 0.115, edge));
  return clamp(groove - borderGroove * 0.55, 0.0, 1.0);
}

void main() {
  vec3 N = normalize(vNormalDir);
  vec3 L = normalize(uLightPos - vWorldPosition);
  vec3 V = normalize(cameraPosition - vWorldPosition);

  float eps = 0.004;
  float c0 = chiselPattern(vUv);
  float cx = chiselPattern(vUv + vec2(eps, 0.0));
  float cy = chiselPattern(vUv + vec2(0.0, eps));
  vec3 reliefPerturb = normalize(vec3((c0 - cx) * 2.2, (c0 - cy) * 2.2, 1.0));
  vec3 litNormal = normalize(N + reliefPerturb * 0.32);

  float diff = max(dot(litNormal, L), 0.0);
  float wrapDiff = max((dot(litNormal, L) + 0.45) / 1.45, 0.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  vec3 stone = mix(uChiselColor, uBaseColor, c0);
  vec3 color = stone * (0.58 + wrapDiff * 0.48 + diff * 0.12);
  color = mix(color, uHighlightColor, fresnel * 0.16 * c0);

  gl_FragColor = vec4(color, 1.0);
}
