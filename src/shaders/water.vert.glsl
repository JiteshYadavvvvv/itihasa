uniform float uTime;
uniform float uRippleAmplitude;
uniform mat4 uReflectionMatrix;
uniform vec4 uRipples[8];

varying vec2 vUv;
varying vec3 vWorldPosition;
varying float vWaveHeight;
varying float vInteractiveGlow;
varying vec3 vSurfaceNormal;
varying vec4 vReflectionClip;

void main() {
  vUv = uv;
  vec3 pos = position;
  vec4 baseWorld = modelMatrix * vec4(pos, 1.0);

  vec2 centered = uv - 0.5;
  float radialDist = length(centered);

  float ripple1 = sin(radialDist * 26.0 - uTime * 1.8) * exp(-radialDist * 2.2);
  float ripple2 = sin(pos.x * 3.4 + uTime * 1.25) * cos(pos.y * 2.8 - uTime * 1.05);
  float ripple3 = sin((pos.x - pos.y) * 5.2 + uTime * 1.7) * 0.3;

  float height = (ripple1 * 0.55 + ripple2 * 0.45 + ripple3) * uRippleAmplitude;

  float dx = cos(pos.x * 3.4 + uTime * 1.25) * 3.4 * cos(pos.y * 2.8 - uTime * 1.05) * 0.45 * uRippleAmplitude;
  float dy = -sin(pos.x * 3.4 + uTime * 1.25) * sin(pos.y * 2.8 - uTime * 1.05) * 2.8 * 0.45 * uRippleAmplitude;

  float interactiveGlow = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 rp = uRipples[i];
    if (rp.w > 0.001) {
      float age = uTime - rp.z;
      if (age >= 0.0 && age < 4.5) {
        vec2 delta = baseWorld.xz - rp.xy;
        float d = length(delta);
        float ringRadius = age * 3.1;
        float diff = d - ringRadius;
        float env = exp(-diff * diff * 2.8) * exp(-age * 0.85) * exp(-d * 0.12);
        float phase = diff * 9.5;
        float w = sin(phase) * env * rp.w;
        height += w;

        if (d > 0.001) {
          float dw = cos(phase) * 9.5 * env * rp.w;
          vec2 dir = delta / d;
          dx += dir.x * dw * 0.35;
          dy -= dir.y * dw * 0.35;
        }
        interactiveGlow += env * rp.w;
      }
    }
  }

  pos.z += height;
  vec3 localNormal = normalize(vec3(-dx, -dy, 1.0));

  vWaveHeight = height;
  vInteractiveGlow = clamp(interactiveGlow * 4.5, 0.0, 1.2);
  vSurfaceNormal = normalize(mat3(modelMatrix) * localNormal);

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPosition = worldPos.xyz;
  vReflectionClip = uReflectionMatrix * worldPos;

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
