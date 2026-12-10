import * as THREE from 'three';

export interface DepthOfFieldUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  tDiffuse: THREE.IUniform<THREE.Texture | null>;
  tDepth: THREE.IUniform<THREE.Texture | null>;
  uTexelSize: THREE.IUniform<THREE.Vector2>;
  uNear: THREE.IUniform<number>;
  uFar: THREE.IUniform<number>;
  uFocusDist: THREE.IUniform<number>;
  uAperture: THREE.IUniform<number>;
  uMaxBlur: THREE.IUniform<number>;
  uVignetteStrength: THREE.IUniform<number>;
}

export interface DepthOfFieldShaderDefinition {
  uniforms: DepthOfFieldUniforms;
  vertexShader: string;
  fragmentShader: string;
}

export const DepthOfFieldShader: DepthOfFieldShaderDefinition = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uNear: { value: 0.1 },
    uFar: { value: 180 },
    uFocusDist: { value: 8.5 },
    uAperture: { value: 0.042 },
    uMaxBlur: { value: 2.2 },
    uVignetteStrength: { value: 0.12 },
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
    uniform sampler2D tDepth;
    uniform vec2 uTexelSize;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocusDist;
    uniform float uAperture;
    uniform float uMaxBlur;
    uniform float uVignetteStrength;

    varying vec2 vUv;

    float linearizeDepth(float depthSample) {
      float ndc = depthSample * 2.0 - 1.0;
      return (2.0 * uNear * uFar) / max(uFar + uNear - ndc * (uFar - uNear), 0.0001);
    }

    void main() {
      float d0 = texture2D(tDepth, vUv).x;
      float dist = linearizeDepth(d0);
      float coc = clamp(abs(dist - uFocusDist) * uAperture, 0.0, 1.0) * uMaxBlur;

      vec4 color = texture2D(tDiffuse, vUv);
      if (coc >= 0.08) {
        vec2 stepUv = uTexelSize * coc;
        vec4 acc = color * 0.2;
        acc += texture2D(tDiffuse, vUv + vec2(stepUv.x, 0.0)) * 0.1;
        acc += texture2D(tDiffuse, vUv - vec2(stepUv.x, 0.0)) * 0.1;
        acc += texture2D(tDiffuse, vUv + vec2(0.0, stepUv.y)) * 0.1;
        acc += texture2D(tDiffuse, vUv - vec2(0.0, stepUv.y)) * 0.1;
        acc += texture2D(tDiffuse, vUv + vec2(stepUv.x, stepUv.y) * 0.707) * 0.1;
        acc += texture2D(tDiffuse, vUv + vec2(-stepUv.x, stepUv.y) * 0.707) * 0.1;
        acc += texture2D(tDiffuse, vUv + vec2(stepUv.x, -stepUv.y) * 0.707) * 0.1;
        acc += texture2D(tDiffuse, vUv + vec2(-stepUv.x, -stepUv.y) * 0.707) * 0.1;
        color = acc;
      }

      vec2 centered = vUv - 0.5;
      float edge = clamp(dot(centered, centered) * uVignetteStrength * 2.4, 0.0, 0.28);
      color.rgb = mix(color.rgb, vec3(0.055, 0.045, 0.036), edge);

      gl_FragColor = color;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};
