uniform float uTime;
uniform float uWindStrength;
uniform float uScrollVelocity;
uniform float uPhase;

varying vec2 vUv;
varying vec3 vNormalDir;
varying vec3 vWorldPosition;
varying float vFoldShade;

float clothWave(vec2 uvPos, float t, float speedScale) {
  float anchor = clamp(1.0 - uvPos.y, 0.0, 1.0);
  float primary = sin(uvPos.y * 7.5 - t * 2.1 * speedScale + uvPos.x * 3.4 + uPhase);
  float secondary = cos(uvPos.y * 13.0 + t * 1.4 - uvPos.x * 5.2 + uPhase * 1.7) * 0.4;
  return (primary + secondary) * anchor * uWindStrength;
}

void main() {
  vUv = uv;
  float speedScale = 1.0 + clamp(abs(uScrollVelocity) * 0.05, 0.0, 1.8);
  float anchor = clamp(1.0 - uv.y, 0.0, 1.0);

  vec3 pos = position;
  float dispZ = clothWave(uv, uTime, speedScale);
  pos.z += dispZ;
  // Subtle horizontal tension gather toward bottom edge
  pos.x *= 1.0 - anchor * 0.06 * (0.5 + 0.5 * sin(uTime * 1.2 + uPhase));

  // Finite difference for cloth fold normal perturbation
  float eps = 0.02;
  float dzdx = (clothWave(uv + vec2(eps, 0.0), uTime, speedScale) - dispZ) / eps;
  float dzdy = (clothWave(uv + vec2(0.0, eps), uTime, speedScale) - dispZ) / eps;
  vec3 displacedNormal = normalize(vec3(-dzdx * 0.32, -dzdy * 0.32, 1.0));

  vFoldShade = clamp(0.5 + dispZ * 2.4, 0.0, 1.0);
  vNormalDir = normalize(mat3(modelMatrix) * displacedNormal);

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPosition = worldPos.xyz;

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}

