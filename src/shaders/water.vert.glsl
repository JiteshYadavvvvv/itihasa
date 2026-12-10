uniform float uTime;
uniform float uRippleAmplitude;
uniform mat4 uReflectionMatrix;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying float vWaveHeight;
varying vec3 vSurfaceNormal;
varying vec4 vReflectionClip;

void main() {
  vUv = uv;
  vec3 pos = position;

  vec2 centered = uv - 0.5;
  float radialDist = length(centered);

  float ripple1 = sin(radialDist * 26.0 - uTime * 1.8) * exp(-radialDist * 2.2);
  float ripple2 = sin(pos.x * 3.4 + uTime * 1.25) * cos(pos.y * 2.8 - uTime * 1.05);
  float ripple3 = sin((pos.x - pos.y) * 5.2 + uTime * 1.7) * 0.3;

  float height = (ripple1 * 0.55 + ripple2 * 0.45 + ripple3) * uRippleAmplitude;
  pos.z += height;

  float dx = cos(pos.x * 3.4 + uTime * 1.25) * 3.4 * cos(pos.y * 2.8 - uTime * 1.05) * 0.45 * uRippleAmplitude;
  float dy = -sin(pos.x * 3.4 + uTime * 1.25) * sin(pos.y * 2.8 - uTime * 1.05) * 2.8 * 0.45 * uRippleAmplitude;
  vec3 localNormal = normalize(vec3(-dx, -dy, 1.0));

  vWaveHeight = height;
  vSurfaceNormal = normalize(mat3(modelMatrix) * localNormal);

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPosition = worldPos.xyz;
  vReflectionClip = uReflectionMatrix * worldPos;

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
