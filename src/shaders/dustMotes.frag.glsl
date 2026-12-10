uniform vec3 uDustColor;
uniform vec3 uAccentColor;

varying float vAlpha;
varying float vPhase;

void main() {
  vec2 centered = gl_PointCoord - 0.5;
  float r = length(centered);
  if (r > 0.5) {
    discard;
  }

  float core = 1.0 - smoothstep(0.0, 0.5, r);
  float soft = pow(core, 1.8);

  float accentMix = step(0.88, fract(vPhase * 3.17));
  vec3 color = mix(uDustColor, uAccentColor, accentMix * 0.45);

  gl_FragColor = vec4(color, soft * vAlpha * 0.28);
}
