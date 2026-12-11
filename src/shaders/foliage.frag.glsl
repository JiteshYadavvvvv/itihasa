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
  float blossomMask = smoothstep(0.28, 0.65, texel.r - texel.b * 0.55);

  vec3 leafShaded = mix(uSilhouetteColor, uRimColor, rim * 0.65 + (1.0 - vUv.y) * 0.18);
  vec3 blossomShaded = mix(texel.rgb, uRimColor, 0.25);
  vec3 color = mix(leafShaded, blossomShaded, blossomMask);

  gl_FragColor = vec4(color, edgeSoft * uOpacity * vDepthFade);
}
