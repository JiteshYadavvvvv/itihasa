uniform vec3 color;
uniform sampler2D tDiffuse;
uniform float uTime;
uniform vec3 uDeepColor;
uniform vec3 uCausticColor;
uniform vec3 uEdgeColor;
uniform vec3 uPlungePoint;

varying vec4 vUv;
varying vec2 vTexCoord;
varying vec3 vWorldPosition;
varying float vWaveHeight;
varying float vInteractiveGlow;
varying vec3 vSurfaceNormal;

float causticLayer(vec2 uv, float timeOffset) {
  vec2 p = mod(uv * 6.2831853, 6.2831853) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.0055;

  for (int n = 0; n < 4; n++) {
    float t = (uTime * 0.3 + timeOffset) * (1.0 - (3.5 / float(n + 1)));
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
  float causticA = causticLayer(vec2(vTexCoord.x * 3.0, vTexCoord.y * 6.0), 0.0);
  float causticB = causticLayer(vec2(vTexCoord.x * 4.1 + 0.31, vTexCoord.y * 7.5 + 0.17), 1.8);
  float caustics = clamp((causticA + causticB) * 0.55, 0.0, 1.0);

  vec2 edgeVec = abs(vTexCoord - 0.5) * 2.0;
  float bankProximity = smoothstep(0.76, 1.0, max(edgeVec.x, edgeVec.y * 0.35));

  vec3 waterColor = mix(uDeepColor, color, 0.25);

  if (vUv.w > 0.001) {
    vec4 projUv = vUv;
    vec2 distort =
      normalDir.xz * (0.022 + vInteractiveGlow * 0.026) +
      vec2(sin(vWorldPosition.z * 1.9 + uTime * 1.35) * 0.0022, 0.0);
    projUv.xy += distort * projUv.w;
    vec3 reflection = texture2DProj(tDiffuse, projUv).rgb;
    float reflWeight = mix(0.62, 0.94, fresnel);
    waterColor = mix(waterColor, reflection, reflWeight);
  }

  float plungeDist = length(vWorldPosition.xz - uPlungePoint.xy);
  float plungeMask = smoothstep(5.8, 0.4, plungeDist) * uPlungePoint.z;
  float plungeRings = sin(plungeDist * 7.5 - uTime * 4.8) * 0.5 + 0.5;
  float plungeFoam = smoothstep(2.4, 0.0, plungeDist) * uPlungePoint.z;

  waterColor += uCausticColor * caustics * (0.14 + bankProximity * 0.2 + plungeMask * 0.28);
  waterColor += uCausticColor * max(vWaveHeight * 7.0, 0.0) * 0.24;
  waterColor += uCausticColor * vInteractiveGlow * 0.52;
  waterColor += mix(uCausticColor, vec3(0.95, 0.92, 0.86), 0.55) * (plungeFoam * 0.45 + plungeMask * plungeRings * 0.16);
  waterColor = mix(waterColor, uEdgeColor, bankProximity * 0.22);

  gl_FragColor = vec4(waterColor, 0.98);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
