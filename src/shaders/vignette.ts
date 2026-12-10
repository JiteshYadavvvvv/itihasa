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

/**
 * Subtle architectural vignette post-processing shader.
 * Darkens edges toward the obsidian ground without crushing midtones.
 */
export const VignetteShader: VignetteShaderDefinition = {
  uniforms: {
    tDiffuse: { value: null },
    uOffset: { value: 1.05 },
    uDarkness: { value: 1.15 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uOffset;
    uniform float uDarkness;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - vec2(0.5)) * vec2(uOffset);
      float dist = dot(uv, uv);
      float vignette = clamp(1.0 - dist * (uDarkness - 0.5), 0.0, 1.0);
      vignette = smoothstep(0.0, 1.0, vignette);
      gl_FragColor = vec4(texel.rgb * vignette, texel.a);
    }
  `,
};

