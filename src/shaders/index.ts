import blueprintFrag from './blueprint.frag.glsl?raw';
import dustMotesFrag from './dustMotes.frag.glsl?raw';
import dustMotesVert from './dustMotes.vert.glsl?raw';
import eraPortalFrag from './eraPortal.frag.glsl?raw';
import khadiClothFrag from './khadiCloth.frag.glsl?raw';
import khadiClothVert from './khadiCloth.vert.glsl?raw';
import reliefChiselFrag from './reliefChisel.frag.glsl?raw';
import surfaceVert from './surface.vert.glsl?raw';
import waterFrag from './water.frag.glsl?raw';
import waterVert from './water.vert.glsl?raw';

export * from './vignette';

export const SHADERS = {
  surfaceVert,
  waterVert,
  waterFrag,
  dustMotesVert,
  dustMotesFrag,
  eraPortalFrag,
  reliefChiselFrag,
  khadiClothVert,
  khadiClothFrag,
  blueprintFrag,
} as const;
