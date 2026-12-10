import type { IUniform } from 'three';

export interface VignetteUniforms {
  [uniform: string]: IUniform<unknown>;
  tDiffuse: IUniform<null>;
  uOffset: IUniform<number>;
  uDarkness: IUniform<number>;
}

export interface VignetteShaderDefinition {
  uniforms: VignetteUniforms;
  vertexShader: string;
  fragmentShader: string;
}

export const VignetteShader: VignetteShaderDefinition = {
  uniforms: {
    tDiffuse: { value: null },
    uOffset: { value: 1.05 },
    uDarkness: { value: 0.65 },
  },
  vertexShader: `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uOffset;
    uniform float uDarkness;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - vec2(0.5)) * vec2(uOffset);
      float dist = dot(uv, uv);
      float edgeShade = clamp(dist * (uDarkness - 0.45), 0.0, 0.14);
      vec3 paperTint = vec3(0.917, 0.894, 0.843);
      gl_FragColor = vec4(mix(texel.rgb, paperTint, edgeShade), texel.a);
    }
  `,
};
