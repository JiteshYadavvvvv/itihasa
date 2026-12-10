uniform sampler2D uMap;
uniform vec3 uSilhouetteColor;
uniform vec3 uRimColor;
uniform float uOpacity;

varying vec2 vUv;
varying float vDepthFade;

void main() {
  vec4 texel = texture2D(uMap, vUv);
  if (texel.a < 0.05) {
    discard;
  }

  float edgeSoft = smoothstep(0.05, 0.45, texel.a);
  float rim = smoothstep(0.15, 0.55, texel.a) * (1.0 - smoothstep(0.55, 0.95, texel.a));
  vec3 color = mix(uSilhouetteColor, uRimColor, rim * 0.55 + (1.0 - vUv.y) * 0.14);

  gl_FragColor = vec4(color, edgeSoft * uOpacity * vDepthFade);
}

