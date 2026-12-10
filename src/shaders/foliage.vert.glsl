uniform float uTime;
uniform float uPhase;
uniform float uSwayAmplitude;

varying vec2 vUv;
varying float vDepthFade;

void main() {
  vUv = uv;
  vec3 pos = position;

  float hangFactor = clamp(1.0 - uv.y, 0.0, 1.0);
  float breeze = sin(uTime * 1.15 + uPhase + pos.x * 0.9) * 0.65
               + cos(uTime * 0.72 + uPhase * 1.6 + uv.y * 2.5) * 0.35;
  pos.x += breeze * hangFactor * uSwayAmplitude;
  pos.z += cos(uTime * 0.9 + uPhase) * hangFactor * uSwayAmplitude * 0.45;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  vDepthFade = smoothstep(1.2, 4.5, -mvPos.z);
  gl_Position = projectionMatrix * mvPos;
}

