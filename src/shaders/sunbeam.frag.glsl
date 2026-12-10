uniform float uTime;
uniform vec3 uBeamColor;
uniform float uIntensity;
uniform float uSeed;

varying vec2 vUv;
varying vec3 vWorldPosition;

void main() {
  vUv = uv;

  float sideFade = smoothstep(0.0, 0.42, vUv.x) * (1.0 - smoothstep(0.58, 1.0, vUv.x));
  float lengthFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));

  float streak1 = 0.65 + 0.35 * sin(vUv.x * 14.0 + uTime * 0.45 + uSeed);
  float streak2 = 0.72 + 0.28 * cos(vUv.x * 23.0 - uTime * 0.32 + uSeed * 1.7);
  float shimmer = streak1 * streak2;

  float dist = length(cameraPosition - vWorldPosition);
  float camFade = smoothstep(1.8, 6.5, dist) * (1.0 - smoothstep(26.0, 48.0, dist));

  float alpha = sideFade * lengthFade * shimmer * camFade * uIntensity;
  gl_FragColor = vec4(uBeamColor, alpha);
}

