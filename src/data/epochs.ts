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
    subtitle: 'Mohenjo-daro Stepwell & Sunlit Terraces',
    architectureSummary: 'Kiln-fired sandstone masonry, recessed stepwell arches, and sunken water mirror',
    description:
      'Orthogonal urban grids, vaulted brick cisterns, and hydraulic engineering laid the earliest architectural grammar of the subcontinent.',
    chamberZ: 0,
    scrollRange: [0.0, 0.34],
    palette: {
      stone: 0xdccdb9,
      plaster: 0xefe8da,
      accent: 0xb84a27,
      shadowTint: 0xc2b29c,
    },
    artifact: {
      id: 'pashupati-seal',
      name: 'Pashupati Steatite Tablet',
      period: 'c. 2500–2400 BCE · Mohenjo-daro',
      material: 'Kiln-Hardened Steatite Relief',
      inscription: 'Indus Script (6 incised pictographs)',
      description:
        'A carved steatite intaglio tablet resting at the center of the sunken bath, catching oblique morning light across recessed relief planes.',
      essay:
        'Carved into pale steatite and hardened by kiln firing, Harappan seals functioned as administrative stamps across trade routes linking the Indus basin to Mesopotamia. Its sunken relief planes catch oblique daylight like architectural bas-relief in miniature.',
      localPosition: [0, 1.32, -1.2],
      inspectOffset: [0.25, 0.3, 2.3],
      inspectLookOffset: [0, 0.02, 0],
    },
  },
  {
    id: 'classical-golden-age',
    numeral: 'II',
    era: '300 BCE–500 CE',
    title: 'Classical & Gupta',
    subtitle: 'Ajanta Stone Colonnade & Meridian Stele',
    architectureSummary: 'Vaulted rock-cut stone arches, carved limestone capitals, and sunlit apse niches',
    description:
      'Rock-cut sanctuaries carved into Deccan stone alongside breakthroughs in trigonometry, positional notation, and planetary calculation.',
    chamberZ: -CHAMBER_SPACING,
    scrollRange: [0.34, 0.52],
    palette: {
      stone: 0xd5cbb9,
      plaster: 0xf1eadc,
      accent: 0xb84a27,
      shadowTint: 0xb0a594,
    },
    artifact: {
      id: 'armillary-sphere',
      name: 'Siddhantic Meridian Stele',
      period: 'c. 499 CE · Kusumapura',
      material: 'Engraved Bronze Inlay on Dressed Limestone',
      inscription: 'Aryabhatiya Golapada · Ecliptic Calibrations',
      description:
        'A carved limestone gnomon and graduated bronze meridian plate calibrating solstices, lunar nodes, and sidereal arcs.',
      essay:
        'In classical Kusumapura, astronomical instruments translated spherical trigonometry into tangible stone and bronze arcs. Graduated meridian inlays on carved limestone modeled the celestial equator and ecliptic with quiet architectural restraint.',
      localPosition: [0, 1.4, -1.0],
      inspectOffset: [0.35, 0.34, 2.5],
      inspectLookOffset: [0, 0.04, 0],
    },
  },
  {
    id: 'sultanate-mughal',
    numeral: 'III',
    era: '1200–1750',
    title: 'Sultanate & Mughal',
    subtitle: 'Mehrab Arches, Jaali Light & Pietra Dura',
    architectureSummary: 'Pointed limestone archways, carved lattice screens, and inlaid floor medallions',
    description:
      'Pointed arches, perforated sandstone jaali screens filtering afternoon sunlight across limestone floors, and semi-precious pietra dura inlay.',
    chamberZ: -CHAMBER_SPACING * 2,
    scrollRange: [0.52, 0.7],
    palette: {
      stone: 0xe2d3bf,
      plaster: 0xf4eee2,
      accent: 0xb84a27,
      shadowTint: 0xc5b39d,
    },
    artifact: {
      id: 'pietra-dura-astrolabe',
      name: 'Pietra Dura Astrolabe Plate',
      period: 'c. 1640 CE · Lahore–Delhi Workshop',
      material: 'Engraved Brass & Jasper-Terracotta Inlay',
      inscription: 'Al-Rete · Engraved Horizon & Azimuth Arcs',
      description:
        'An upright planispheric astrolabe tablet inlaid with mineral stone geometry beneath filtered jaali shadows.',
      essay:
        'Mughal workshops elevated scientific instruments into archival objects of stone and brass. Radial degree divisions engraved into matte brass met warm carnelian and terracotta stone inlays—bridging celestial cartography with architectural parchin kari.',
      localPosition: [0, 1.46, -1.1],
      inspectOffset: [-0.32, 0.26, 2.35],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'resistance-swaraj',
    numeral: 'IV',
    era: '1857–1947',
    title: 'Swaraj & Independence',
    subtitle: 'Sunlit Verandah, Khadi Drapery & Loom',
    architectureSummary: 'Arcaded lime-plaster verandah arches and undulating handspun khadi cloth',
    description:
      'Along sunlit civic verandahs, unbleached homespun khadi cloth and quiet daily craft became enduring emblems of self-rule.',
    chamberZ: -CHAMBER_SPACING * 3,
    scrollRange: [0.7, 0.86],
    palette: {
      stone: 0xe7dfd0,
      plaster: 0xf5f0e6,
      accent: 0xb84a27,
      shadowTint: 0xc9c0ae,
    },
    artifact: {
      id: 'swaraj-charkha',
      name: 'Sabarmati Loom & Khadi Stele',
      period: 'c. 1921–1947 · Sabarmati Ashram',
      material: 'Seasoned Teak, Carved Limestone & Raw Khadi',
      inscription: 'Satyagraha · Courtyard Monograph Plaque',
      description:
        'A seasoned teak loom relief and handspun khadi study framed by the rhythmic dusk shadows of the colonnade.',
      essay:
        'Reduced to essential joinery and unbleached cotton thread, the Sabarmati craft tradition transformed everyday labor into civic architecture. Nearby khadi banners stir gently in the evening verandah breeze.',
      localPosition: [0, 1.32, -1.0],
      inspectOffset: [0.42, 0.34, 2.45],
      inspectLookOffset: [0, 0.04, 0],
    },
  },
  {
    id: 'republic-cosmos',
    numeral: 'V',
    era: '1947–Present',
    title: 'Republic & Modern Era',
    subtitle: 'Brise-Soleil Concrete & Horizon Court',
    architectureSummary: 'Board-formed architectural concrete arches, sun-breaker louvers, and brass datum plaque',
    description:
      'Post-independence architectural concrete in Chandigarh and Ahmedabad framed skyward light, civic memory, and scientific ambition.',
    chamberZ: -CHAMBER_SPACING * 4,
    scrollRange: [0.86, 1.0],
    palette: {
      stone: 0xdad5ca,
      plaster: 0xefebe1,
      accent: 0xb84a27,
      shadowTint: 0xb5afa3,
    },
    artifact: {
      id: 'aryabhata-satellite',
      name: 'Aryabhata Horizon Plaque',
      period: '19 April 1975 · Bengaluru Assembly',
      material: 'Milled Aluminum Relief & Dressed Concrete Plinth',
      inscription: 'Orbital Inclination 50.7° · Archival Study',
      description:
        'An architectural relief tablet commemorating India’s 1975 inaugural satellite, framed by Chandigarh-inspired concrete louvers.',
      essay:
        'Assembled in Peenya, Bengaluru, the 1975 Aryabhata mission marked the moment Indian astronomical observation reached orbit. Set flush into a poured-concrete plinth, this brass and brushed-aluminum relief looks out toward the open golden horizon.',
      localPosition: [0, 1.42, -1.2],
      inspectOffset: [0.38, 0.3, 2.45],
      inspectLookOffset: [0, 0.02, 0],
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
