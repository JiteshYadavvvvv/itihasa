attribute float aScale;
attribute float aPhase;
attribute float aSpeed;

uniform float uTime;
uniform float uPixelRatio;
uniform float uScrollVelocity;

varying float vAlpha;
varying float vPhase;

void main() {
  vPhase = aPhase;
  vec3 pos = position;

  float t = uTime * aSpeed + aPhase;
  pos.x += sin(t * 0.7 + pos.y * 0.5) * 0.35;
  pos.y += mod(t * 0.28, 6.2) - 3.1;
  pos.z += cos(t * 0.6 + pos.x * 0.4) * 0.35 - clamp(uScrollVelocity * 0.02, -0.5, 0.5);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(-mvPosition.z, 0.6);

  // Fade out motes when extremely close or very distant
  float nearFade = smoothstep(0.8, 3.2, dist);
  float farFade = 1.0 - smoothstep(28.0, 56.0, dist);
  float twinkle = 0.55 + 0.45 * sin(uTime * 1.8 + aPhase * 6.2831);

  vAlpha = nearFade * farFade * twinkle;

  gl_PointSize = aScale * uPixelRatio * (110.0 / dist);
  gl_Position = projectionMatrix * mvPosition;
}

