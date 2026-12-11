uniform float uTime;
uniform float uPixelRatio;
uniform float uScrollVelocity;

attribute float aScale;
attribute float aPhase;
attribute float aSpeed;

varying float vAlpha;

void main() {
  vec3 pos = position;
  float velBoost = clamp(abs(uScrollVelocity) * 0.05, 0.0, 1.6);

  float cycle = fract(aPhase + uTime * (aSpeed * 0.24 + velBoost * 0.12));
  pos.y += cycle * 4.2;
  pos.x += sin(uTime * 0.9 + aPhase * 6.2831) * (0.35 + cycle * 0.85);
  pos.z += cos(uTime * 0.75 + aPhase * 6.2831) * (0.35 + cycle * 0.75);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float depthScale = clamp(32.0 / max(-mvPosition.z, 1.0), 0.7, 5.5);
  gl_PointSize = clamp(aScale * (18.0 + velBoost * 10.0) * uPixelRatio * depthScale, 2.0, 96.0);

  float fadeIn = smoothstep(0.0, 0.22, cycle);
  float fadeOut = 1.0 - smoothstep(0.55, 1.0, cycle);
  vAlpha = fadeIn * fadeOut * (0.28 + velBoost * 0.18);
}

