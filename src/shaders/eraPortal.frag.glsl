uniform float uTime;
uniform float uProximity;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uAccentColor;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vWorldPosition;

void main() {
  vec2 centered = vUv - 0.5;
  float dist = length(centered * vec2(1.0, 0.85));

  float archMask = 1.0 - smoothstep(0.32, 0.49, dist);
  float verticalVeil = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
  float wave = 0.5 + 0.5 * sin(dist * 14.0 - uTime * 1.1);
  float rim = smoothstep(0.34, 0.38, dist) * (1.0 - smoothstep(0.38, 0.43, dist));

  vec3 gradient = mix(uColorA, uColorB, clamp(vUv.y + wave * 0.1, 0.0, 1.0));
  vec3 color = mix(gradient, uAccentColor, rim * 0.35);

  float alpha = (archMask * verticalVeil * 0.09 + rim * 0.12) * clamp(uProximity, 0.1, 0.85);
  gl_FragColor = vec4(color, alpha);
}
