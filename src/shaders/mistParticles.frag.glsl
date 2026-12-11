uniform vec3 uMistColor;

varying float vAlpha;

void main() {
  vec2 centered = gl_PointCoord - vec2(0.5);
  float dist = length(centered);
  if (dist > 0.5) {
    discard;
  }
  float soft = pow(1.0 - dist * 2.0, 2.0);
  gl_FragColor = vec4(uMistColor, soft * vAlpha);
}

