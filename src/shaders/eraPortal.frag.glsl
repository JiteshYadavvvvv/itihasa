uniform float uTime;
uniform float uProximity;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uAccentColor;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vWorldPosition;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 centered = vUv - 0.5;
  float dist = length(centered * vec2(1.0, 0.85));

  // Architectural archway silhouette mask
  float archMask = 1.0 - smoothstep(0.32, 0.49, dist);
  float verticalVeil = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));

  // Concentric temporal ripple
  float wave = 0.5 + 0.5 * sin(dist * 28.0 - uTime * 2.2);
  float scanline = 0.78 + 0.22 * sin(vUv.y * 120.0 + uTime * 4.0);
  float grain = hash21(vUv * 40.0 + fract(uTime * 0.1)) * 0.08;

  // Rim resonance ring between era thresholds
  float rim = smoothstep(0.28, 0.36, dist) * (1.0 - smoothstep(0.36, 0.46, dist));

  vec3 gradient = mix(uColorA, uColorB, clamp(vUv.y + wave * 0.18, 0.0, 1.0));
  vec3 color = mix(gradient, uAccentColor, rim * 0.75 + wave * 0.2);
  color = color * scanline + grain * uAccentColor;

  float alpha = (archMask * verticalVeil * 0.24 + rim * 0.42) * clamp(uProximity, 0.15, 1.0);
  gl_FragColor = vec4(color, alpha);
}

