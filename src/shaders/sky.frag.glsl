uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;

varying vec3 vWorldDirection;

void main() {
  vec3 dir = normalize(vWorldDirection);
  float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
  float horizonBand = pow(1.0 - abs(dir.y), 3.0);

  vec3 sky = mix(uHorizonColor, uZenithColor, smoothstep(0.46, 0.92, h));
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  float sunHalo = pow(sunDot, 12.0) * 0.42 + pow(sunDot, 96.0) * 0.55;

  sky = mix(sky, uSunColor, clamp(horizonBand * 0.35 + sunHalo, 0.0, 1.0));
  gl_FragColor = vec4(sky, 1.0);
}

