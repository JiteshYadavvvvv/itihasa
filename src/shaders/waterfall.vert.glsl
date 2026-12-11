uniform float uTime;
uniform float uScrollVelocity;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vNormalDir;

void main() {
  vUv = uv;
  vec3 pos = position;

  float velBoost = clamp(abs(uScrollVelocity) * 0.035, 0.0, 1.4);
  float fallT = 1.0 - uv.y;

  float swell =
    sin(uv.x * 11.0 + uTime * (2.6 + velBoost)) * 0.065 +
    cos(uv.y * 14.0 + uTime * (6.2 + velBoost * 3.0)) * 0.05;

  pos.z += swell * (0.2 + fallT * 0.85);
  pos.z += pow(fallT, 1.8) * 0.65;

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPosition = worldPos.xyz;
  vNormalDir = normalize(mat3(modelMatrix) * normal);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}

