uniform float uTime;
uniform float uScrollVelocity;
uniform vec3 uWaterColor;
uniform vec3 uFoamColor;
uniform vec3 uRimColor;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vNormalDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p *= 2.04;
    amp *= 0.5;
  }
  return v;
}

void main() {
  float speed = 1.65 + clamp(abs(uScrollVelocity) * 0.06, 0.0, 2.2);
  float fallT = 1.0 - vUv.y;

  vec2 uvStream1 = vec2(vUv.x * 9.0, vUv.y * 2.8 + uTime * speed * 0.9);
  vec2 uvStream2 = vec2(vUv.x * 18.0 + 1.3, vUv.y * 4.5 + uTime * speed * 1.35);

  float streak1 = fbm(uvStream1);
  float streak2 = fbm(uvStream2);
  float combined = streak1 * 0.6 + streak2 * 0.4;

  float crestFoam = smoothstep(0.0, 0.14, fallT);
  float splashFoam = smoothstep(0.62, 1.0, fallT);
  float edgeTaper = smoothstep(0.0, 0.09, vUv.x) * smoothstep(1.0, 0.91, vUv.x);

  float foam = smoothstep(0.47, 0.82, combined) * (0.65 + splashFoam * 0.55);
  foam = clamp(foam + splashFoam * 0.45 + (1.0 - crestFoam) * 0.35, 0.0, 1.0);

  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  float fresnel = pow(1.0 - max(dot(viewDir, normalize(vNormalDir)), 0.0), 2.4);

  vec3 color = mix(uWaterColor, uFoamColor, foam * 0.86);
  color += uRimColor * fresnel * (0.35 + splashFoam * 0.35);

  float alpha = edgeTaper * mix(0.42, 0.9, clamp(foam + 0.18, 0.0, 1.0));
  gl_FragColor = vec4(color, alpha);
}

