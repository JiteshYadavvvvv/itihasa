import blueprintFrag from './blueprint.frag.glsl?raw';
import dustMotesFrag from './dustMotes.frag.glsl?raw';
import dustMotesVert from './dustMotes.vert.glsl?raw';
import eraPortalFrag from './eraPortal.frag.glsl?raw';
import foliageFrag from './foliage.frag.glsl?raw';
import foliageVert from './foliage.vert.glsl?raw';
import khadiClothFrag from './khadiCloth.frag.glsl?raw';
import khadiClothVert from './khadiCloth.vert.glsl?raw';
import livingArtworkFrag from './livingArtwork.frag.glsl?raw';
import livingArtworkVert from './livingArtwork.vert.glsl?raw';
import mistParticlesFrag from './mistParticles.frag.glsl?raw';
import mistParticlesVert from './mistParticles.vert.glsl?raw';
import reliefChiselFrag from './reliefChisel.frag.glsl?raw';
import skyFrag from './sky.frag.glsl?raw';
import skyVert from './sky.vert.glsl?raw';
import sunbeamFrag from './sunbeam.frag.glsl?raw';
import sunbeamVert from './sunbeam.vert.glsl?raw';
import surfaceVert from './surface.vert.glsl?raw';
import waterfallFrag from './waterfall.frag.glsl?raw';
import waterfallVert from './waterfall.vert.glsl?raw';
import waterFrag from './water.frag.glsl?raw';
import waterVert from './water.vert.glsl?raw';

export * from './dof';
export * from './vignette';

export const SHADERS = {
  surfaceVert,
  waterVert,
  waterFrag,
  waterfallVert,
  waterfallFrag,
  mistParticlesVert,
  mistParticlesFrag,
  dustMotesVert,
  dustMotesFrag,
  eraPortalFrag,
  reliefChiselFrag,
  khadiClothVert,
  khadiClothFrag,
  livingArtworkVert,
  livingArtworkFrag,
  blueprintFrag,
  foliageVert,
  foliageFrag,
  sunbeamVert,
  sunbeamFrag,
  skyVert,
  skyFrag,
} as const;
