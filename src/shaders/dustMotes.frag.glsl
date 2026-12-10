uniform vec3 uGoldColor;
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
  float halo = pow(core, 2.2);

  // Mostly antique gold motes with occasional faint blueprint motes
  float accentMix = step(0.86, fract(vPhase * 3.17));
  vec3 color = mix(uGoldColor, uAccentColor, accentMix * 0.65);

  gl_FragColor = vec4(color, halo * vAlpha * 0.78);
}

