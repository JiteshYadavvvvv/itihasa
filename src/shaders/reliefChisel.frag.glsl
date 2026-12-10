uniform float uTime;
uniform vec3 uBaseColor;
uniform vec3 uChiselColor;
uniform vec3 uGoldColor;
uniform vec3 uLightPos;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vWorldPosition;

float chiselPattern(vec2 uv) {
  vec2 p = uv * 18.0;
  float gridA = abs(sin(p.x + sin(p.y * 0.6)));
  float gridB = abs(cos(p.y * 1.4 - cos(p.x * 0.8)));
  float groove = smoothstep(0.12, 0.42, gridA * gridB);

  // Subtle carved border frame
  float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float borderGroove = smoothstep(0.055, 0.085, edge) * (1.0 - smoothstep(0.085, 0.115, edge));
  return clamp(groove - borderGroove * 0.65, 0.0, 1.0);
}

void main() {
  vec3 N = normalize(vNormalDir);
  vec3 L = normalize(uLightPos - vWorldPosition);
  vec3 V = normalize(cameraPosition - vWorldPosition);
  vec3 H = normalize(L + V);

  // Compute procedural relief gradient in UV space for raking light
  float eps = 0.004;
  float c0 = chiselPattern(vUv);
  float cx = chiselPattern(vUv + vec2(eps, 0.0));
  float cy = chiselPattern(vUv + vec2(0.0, eps));
  vec3 reliefPerturb = normalize(vec3((c0 - cx) * 2.8, (c0 - cy) * 2.8, 1.0));
  vec3 litNormal = normalize(N + reliefPerturb * 0.35);

  float diff = max(dot(litNormal, L), 0.0);
  float spec = pow(max(dot(litNormal, H), 0.0), 28.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

  // Warm torch-like raking light flicker
  float flicker = 0.94 + 0.06 * sin(uTime * 3.1 + vWorldPosition.z * 0.5);

  vec3 stone = mix(uChiselColor, uBaseColor, c0);
  vec3 color = stone * (0.28 + diff * 0.85 * flicker);
  color += uGoldColor * spec * 0.45;
  color += uGoldColor * fresnel * (1.0 - c0) * 0.35;

  gl_FragColor = vec4(color, 1.0);
}

