uniform float uTime;
uniform float uRippleAmplitude;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying float vWaveHeight;
varying vec3 vSurfaceNormal;

void main() {
  vUv = uv;
  vec3 pos = position;

  vec2 centered = uv - 0.5;
  float radialDist = length(centered);

  // Overlapping radial and diagonal ripples across the Great Bath basin
  float ripple1 = sin(radialDist * 34.0 - uTime * 2.4) * exp(-radialDist * 2.6);
  float ripple2 = sin(pos.x * 3.8 + uTime * 1.45) * cos(pos.y * 3.2 - uTime * 1.15);
  float ripple3 = sin((pos.x - pos.y) * 6.0 + uTime * 2.1) * 0.35;

  float height = (ripple1 * 0.65 + ripple2 * 0.45 + ripple3) * uRippleAmplitude;
  pos.z += height;

  // Approximate finite-difference surface normal in local plane space
  float dx = cos(pos.x * 3.8 + uTime * 1.45) * 3.8 * cos(pos.y * 3.2 - uTime * 1.15) * 0.45 * uRippleAmplitude;
  float dy = -sin(pos.x * 3.8 + uTime * 1.45) * sin(pos.y * 3.2 - uTime * 1.15) * 3.2 * 0.45 * uRippleAmplitude;
  vec3 localNormal = normalize(vec3(-dx, -dy, 1.0));

  vWaveHeight = height;
  vSurfaceNormal = normalize(normalMatrix * localNormal);

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPosition = worldPos.xyz;

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}

