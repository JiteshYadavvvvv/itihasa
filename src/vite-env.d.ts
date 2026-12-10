/// <reference types="vite/client" />

declare module '*.glsl?raw' {
  const shaderSource: string;
  export default shaderSource;
}

declare module '*.glsl' {
  const shaderSource: string;
  export default shaderSource;
}

