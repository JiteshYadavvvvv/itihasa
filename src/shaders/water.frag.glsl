uniform float uTime;
uniform vec3 uDeepColor;
uniform vec3 uCausticColor;
uniform vec3 uEdgeColor;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying float vWaveHeight;
varying vec3 vSurfaceNormal;

float causticLayer(vec2 uv, float timeOffset) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.0055;

  for (int n = 0; n < 4; n++) {
    float t = (uTime * 0.32 + timeOffset) * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(
      cos(t - i.x) + sin(t + i.y),
      sin(t - i.y) + cos(t + i.x)
    );
    c += 1.0 / length(vec2(
      p.x / (sin(i.x + t) / inten),
      p.y / (cos(i.y + t) / inten)
    ));
  }

  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 7.0);
}

void main() {
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  vec3 normalDir = normalize(vSurfaceNormal);

  float fresnel = pow(1.0 - max(dot(viewDir, normalDir), 0.0), 2.5);
  float causticA = causticLayer(vUv * 1.4, 0.0);
  float causticB = causticLayer(vUv * 1.9 + vec2(0.31, 0.17), 1.8);
  float caustics = clamp((causticA + causticB) * 0.55, 0.0, 1.0);

  float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float rim = 1.0 - smoothstep(0.0, 0.06, edgeDist);

  vec3 color = uDeepColor;
  color = mix(color, uCausticColor, caustics * 0.42);
  color += uCausticColor * max(vWaveHeight * 5.0, 0.0) * 0.25;
  color = mix(color, uEdgeColor, fresnel * 0.35 + rim * 0.28);

  gl_FragColor = vec4(color, 0.9);
}
