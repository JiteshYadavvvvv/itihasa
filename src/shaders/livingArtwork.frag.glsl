uniform sampler2D uMap;
uniform float uTime;
uniform float uInspectWeight;
uniform vec2 uParallax;

varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 43.21);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 baseSample = texture2D(uMap, vUv).rgb;
  float baseLum = dot(baseSample, vec3(0.299, 0.587, 0.114));

  float life = mix(0.22, 1.0, uInspectWeight);
  vec2 kenDrift = vec2(
    sin(uTime * 0.28) * 0.004,
    cos(uTime * 0.22) * 0.003
  ) * uInspectWeight;

  float depthFactor = (baseLum - 0.45);
  vec2 parallaxShift = uParallax * (0.007 + uInspectWeight * 0.017) * depthFactor;

  float lowerHorizonMask = smoothstep(0.62, 0.08, vUv.y);
  float waterShimmer =
    sin(vUv.y * 44.0 + uTime * 1.7 + sin(vUv.x * 15.0 + uTime * 0.5) * 1.4) *
    0.0018 *
    lowerHorizonMask *
    life;

  vec2 animatedUv = clamp(
    vUv + kenDrift + parallaxShift + vec2(waterShimmer, waterShimmer * 0.45),
    vec2(0.004),
    vec2(0.996)
  );
  vec3 color = texture2D(uMap, animatedUv).rgb;

  float diagAngle = (vUv.x * 4.5 - vUv.y * 3.1) + uTime * 0.22;
  float cloudDrift = noise2(vUv * vec2(3.2, 2.4) + vec2(uTime * 0.055, -uTime * 0.025));
  float sunRays = (sin(diagAngle) * 0.5 + 0.5) * smoothstep(0.15, 0.92, vUv.y) * cloudDrift;
  color += vec3(0.98, 0.82, 0.56) * sunRays * (0.045 + uInspectWeight * 0.09);

  float dustMotes = smoothstep(0.86, 0.98, noise2(vUv * 18.0 + vec2(sin(uTime * 0.3), -uTime * 0.18)));
  color += vec3(1.0, 0.88, 0.65) * dustMotes * (0.05 + uInspectWeight * 0.14);

  float gallerySpot = mix(0.85, 1.14, smoothstep(0.05, 0.95, vUv.y));
  vec2 edge = abs(vUv - 0.5) * 2.0;
  float frameAo = 1.0 - smoothstep(0.76, 1.06, max(edge.x, edge.y)) * 0.24;

  color = color * gallerySpot * frameAo;
  color += vec3(0.045, 0.032, 0.018) * (0.25 + uInspectWeight * 0.2);

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}

