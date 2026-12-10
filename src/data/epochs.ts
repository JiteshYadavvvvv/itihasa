export type EpochId =
  | 'indus-valley'
  | 'classical-golden-age'
  | 'sultanate-mughal'
  | 'resistance-swaraj'
  | 'republic-cosmos';

export interface ArtifactSpec {
  id: string;
  name: string;
  period: string;
  material: string;
  inscription: string;
  description: string;
  essay: string;
  localPosition: readonly [number, number, number];
  inspectOffset: readonly [number, number, number];
  inspectLookOffset: readonly [number, number, number];
}

export interface EpochPalette {
  stone: number;
  plaster: number;
  accent: number;
  shadowTint: number;
}

export interface EpochSpec {
  id: EpochId;
  numeral: 'I' | 'II' | 'III' | 'IV' | 'V';
  era: string;
  title: string;
  subtitle: string;
  architectureSummary: string;
  description: string;
  chamberZ: number;
  scrollRange: readonly [number, number];
  palette: EpochPalette;
  artifact: ArtifactSpec;
}

export const CHAMBER_SPACING = 26;

export const EPOCHS: readonly EpochSpec[] = [
  {
    id: 'indus-valley',
    numeral: 'I',
    era: '2600 BCE',
    title: 'Indus Valley',
    subtitle: 'Mohenjo-daro Stepwell & Steatite Precision',
    architectureSummary: 'Kiln-fired terracotta brick terraces, axial drainage channels, and sunken bath plinths',
    description:
      'Orthogonal urban grids, kilned brick cisterns, and hydraulic engineering laid the earliest geometric grammar of the subcontinent.',
    chamberZ: 0,
    scrollRange: [0.0, 0.2],
    palette: {
      stone: 0xd9cbb8,
      plaster: 0xeae4d7,
      accent: 0xb84a27,
      shadowTint: 0xc2b29c,
    },
    artifact: {
      id: 'pashupati-seal',
      name: 'Pashupati Seal',
      period: 'c. 2500–2400 BCE · Mohenjo-daro',
      material: 'Carved Steatite (Soapstone)',
      inscription: 'Indus Script (6 incised pictographs)',
      description:
        'A square intaglio steatite seal depicting a horned seated figure surrounded by fauna—an enduring emblem of Harappan civic craft and trade.',
      essay:
        'Carved into pale steatite and hardened by kiln firing, Harappan seals functioned as administrative stamps across trade routes linking the Indus basin to Mesopotamia. Its sunken relief planes catch oblique gallery daylight like architectural bas-relief in miniature.',
      localPosition: [0, 1.38, -1.2],
      inspectOffset: [0.22, 0.28, 2.25],
      inspectLookOffset: [0, 0.04, 0],
    },
  },
  {
    id: 'classical-golden-age',
    numeral: 'II',
    era: '300 BCE–500 CE',
    title: 'Classical & Gupta',
    subtitle: 'Ajanta Basalt Colonnade & Siddhantic Astronomy',
    architectureSummary: 'Carved monolithic piers, stepped cushion capitals, and rock-cut sanctuary bays',
    description:
      'Rock-cut sanctuaries carved into Deccan basalt alongside breakthroughs in trigonometry, positional notation, and planetary calculation.',
    chamberZ: -CHAMBER_SPACING,
    scrollRange: [0.2, 0.4],
    palette: {
      stone: 0xd2c8b8,
      plaster: 0xede7db,
      accent: 0xb84a27,
      shadowTint: 0xb0a594,
    },
    artifact: {
      id: 'armillary-sphere',
      name: 'Siddhantic Armillary Tablet',
      period: 'c. 499 CE · Kusumapura',
      material: 'Cast Bronze & Dressed Limestone Plinth',
      inscription: 'Aryabhatiya Golapada · Ecliptic Calibrations',
      description:
        'Precision-cast bronze meridian arcs mounted on carved limestone to measure sidereal rotation, solstices, and lunar nodes.',
      essay:
        'In classical Kusumapura, astronomical instruments translated spherical trigonometry into tangible bronze arcs. Intersecting graduated bands modeled the celestial equator and ecliptic without ornament—pure geometric calibration in metal and stone.',
      localPosition: [0, 1.52, -1.0],
      inspectOffset: [0.38, 0.35, 2.55],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'sultanate-mughal',
    numeral: 'III',
    era: '1200–1750',
    title: 'Sultanate & Mughal',
    subtitle: 'Mehrab Bays, Jaali Screens & Pietra Dura',
    architectureSummary: 'Pointed limestone arch piers, carved lattice screens, and inlaid stone tablets',
    description:
      'Pointed arches, perforated sandstone jaali screens filtering daylight across stone floors, and semi-precious pietra dura inlay.',
    chamberZ: -CHAMBER_SPACING * 2,
    scrollRange: [0.4, 0.6],
    palette: {
      stone: 0xe0d2bf,
      plaster: 0xf1ece1,
      accent: 0xb84a27,
      shadowTint: 0xc5b39d,
    },
    artifact: {
      id: 'pietra-dura-astrolabe',
      name: 'Pietra Dura Astrolabe',
      period: 'c. 1640 CE · Lahore–Delhi Workshop',
      material: 'Engraved Brass & Terracotta-Jasper Inlay',
      inscription: 'Al-Rete · Engraved Horizon & Azimuth Arcs',
      description:
        'A planispheric astrolabe pairing engraved brass coordinate plates with carved pietra dura mineral inlay.',
      essay:
        'Mughal workshops elevated scientific instruments into archival objects of stone and brass. Radial degree divisions engraved into matte brass met warm carnelian and terracotta stone inlays—bridging celestial cartography with architectural parchin kari.',
      localPosition: [0, 1.54, -1.1],
      inspectOffset: [-0.32, 0.28, 2.35],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'resistance-swaraj',
    numeral: 'IV',
    era: '1857–1947',
    title: 'Swaraj & Independence',
    subtitle: 'Civic Colonnade, Khadi Drapery & Charkha',
    architectureSummary: 'Fluted lime-plaster columns, suspended handspun khadi cloth, and teak joinery',
    description:
      'Against imperial civic colonnades, homespun khadi and the wooden spinning wheel became quiet, tactile emblems of self-rule.',
    chamberZ: -CHAMBER_SPACING * 3,
    scrollRange: [0.6, 0.8],
    palette: {
      stone: 0xe6dfd0,
      plaster: 0xf4efe5,
      accent: 0xb84a27,
      shadowTint: 0xc9c0ae,
    },
    artifact: {
      id: 'swaraj-charkha',
      name: 'Swaraj Charkha',
      period: 'c. 1921–1947 · Sabarmati Ashram',
      material: 'Seasoned Teak, Turned Iron & Unbleached Khadi',
      inscription: 'Satyagraha · Scroll-Driven Flywheel',
      description:
        'A seasoned teak spinning wheel whose flywheel turns with the pace of the reader’s scroll, drawing raw cotton into continuous thread.',
      essay:
        'Reduced to essential joinery—two uprights, a spoked wooden wheel, and a slender iron spindle—the Sabarmati charkha transformed everyday labor into civic architecture. Unbleached khadi banners nearby soften the austere colonnade.',
      localPosition: [0, 1.32, -1.0],
      inspectOffset: [0.55, 0.42, 2.55],
      inspectLookOffset: [0, 0.08, 0],
    },
  },
  {
    id: 'republic-cosmos',
    numeral: 'V',
    era: '1947–Present',
    title: 'Republic & Modern Era',
    subtitle: 'Board-Formed Concrete & Architectural Relief',
    architectureSummary: 'Monolithic cast-concrete piers, brise-soleil louvers, and faceted aluminum',
    description:
      'Post-independence civic concrete in Chandigarh and Ahmedabad gave physical form to a young republic looking toward science and space.',
    chamberZ: -CHAMBER_SPACING * 4,
    scrollRange: [0.8, 1.0],
    palette: {
      stone: 0xd8d3c8,
      plaster: 0xece7dc,
      accent: 0xb84a27,
      shadowTint: 0xb5afa3,
    },
    artifact: {
      id: 'aryabhata-satellite',
      name: 'Aryabhata Engineering Bus',
      period: '19 April 1975 · Bengaluru Assembly',
      material: 'Milled Aluminum Facets & Terracotta Anodized Collar',
      inscription: '26-Faced Polyhedral Archive Model',
      description:
        'India’s inaugural spacecraft rendered as a museum study model in brushed aluminum planes and chamfered structural facets.',
      essay:
        'Assembled in Peenya, Bengaluru, the 1975 Aryabhata bus distilled orbital engineering into twenty-six planar facets. Displayed here like a brutalist architectural maquette, its matte aluminum planes echo the poured-concrete louvers surrounding it.',
      localPosition: [0, 1.66, -1.2],
      inspectOffset: [0.48, 0.34, 2.7],
      inspectLookOffset: [0, 0, 0],
    },
  },
];

export function getEpochById(id: EpochId): EpochSpec | undefined {
  return EPOCHS.find((epoch) => epoch.id === id);
}

export function getEpochAtProgress(progress: number): EpochSpec {
  const clamped = Math.min(Math.max(progress, 0), 1);
  for (const epoch of EPOCHS) {
    const [start, end] = epoch.scrollRange;
    if (clamped >= start && clamped <= end) {
      return epoch;
    }
  }
  return EPOCHS[EPOCHS.length - 1]!;
}
