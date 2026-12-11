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
  focusProgress: number;
  palette: EpochPalette;
  artifact: ArtifactSpec;
}

export const EPOCHS: readonly EpochSpec[] = [
  {
    id: 'indus-valley',
    numeral: 'I',
    era: '2600 BCE',
    title: 'Indus Valley',
    subtitle: 'Kiln-Terracotta Haze & Riverine Masonry',
    architectureSummary: 'Wet basalt vaulting, carved sandstone arches, and central water channel',
    description:
      'Orthogonal urban grids, vaulted brick cisterns, and hydraulic engineering laid the earliest architectural grammar of the subcontinent.',
    chamberZ: -20,
    scrollRange: [0.18, 0.28],
    focusProgress: 0.22,
    palette: {
      stone: 0xdccdb9,
      plaster: 0xefe8da,
      accent: 0xb84a27,
      shadowTint: 0xc2b29c,
    },
    artifact: {
      id: 'pashupati-seal',
      name: 'Great Bath & Steatite Seals',
      period: 'c. 2500–2400 BCE · Mohenjo-daro',
      material: 'Kiln-Fired Brick & Carved Steatite',
      inscription: 'Indus Script · Archival Plate Series',
      description: 'Harappan hydraulic brickwork and carved steatite stamp seals illuminated along the opening gallery walls.',
      essay:
        'Carved into pale steatite and hardened by kiln firing, Harappan seals functioned as administrative stamps across trade routes linking the Indus basin to Mesopotamia.',
      localPosition: [0, 2.2, 0],
      inspectOffset: [0, 0.2, 3.2],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'classical-golden-age',
    numeral: 'II',
    era: '250 BCE–500 CE',
    title: 'Classical & Golden Age',
    subtitle: 'Amber Temple-Lamp Glow & Sandstone Colonnades',
    architectureSummary: 'Rock-cut stone arches, warm amber illumination, and vaulted gallery bays',
    description:
      'Rock-cut sanctuaries carved into Deccan stone alongside breakthroughs in metallurgy, trigonometry, and sculptural proportion.',
    chamberZ: -40,
    scrollRange: [0.28, 0.4],
    focusProgress: 0.34,
    palette: {
      stone: 0xd5cbb9,
      plaster: 0xf1eadc,
      accent: 0xb84a27,
      shadowTint: 0xb0a594,
    },
    artifact: {
      id: 'armillary-sphere',
      name: 'Ashokan Capital & Ajanta Frescoes',
      period: 'c. 250 BCE–760 CE · Sarnath, Sanchi & Ajanta',
      material: 'Polished Chunar Sandstone & Mineral Tempera',
      inscription: 'Rock-Cut & Stupa Heritage Plates',
      description: 'Mauryan sandstone capitals, Sanchi carved gateways, and Gupta-era Ajanta paintings.',
      essay:
        'Across Sarnath, Sanchi, Ajanta, Ellora, and Thanjavur, sculptors translated cosmic order into monolithic granite and carved basalt caves.',
      localPosition: [0, 2.2, 0],
      inspectOffset: [0, 0.2, 3.2],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'sultanate-mughal',
    numeral: 'III',
    era: '1200–1750 CE',
    title: 'Sultanate & Mughal',
    subtitle: 'Twilight Indigo-Emerald Reflections & Jaali Light',
    architectureSummary: 'Pointed limestone archways, carved stone jaali screens, and emerald reflections',
    description:
      'Pointed arches, perforated sandstone jaali filtering twilight patterns across stone walls, and symmetrical Charbagh geometry.',
    chamberZ: -60,
    scrollRange: [0.4, 0.51],
    focusProgress: 0.45,
    palette: {
      stone: 0xe2d3bf,
      plaster: 0xf4eee2,
      accent: 0xb84a27,
      shadowTint: 0xc5b39d,
    },
    artifact: {
      id: 'pietra-dura-astrolabe',
      name: 'Jaali Light & Imperial Symmetry',
      period: 'c. 1199–1648 CE · Delhi, Fatehpur Sikri & Agra',
      material: 'Red Sandstone Lattice & Makrana Marble',
      inscription: 'Geometric Inlay & Archival Folios',
      description: 'Pointed arches, perforated stone screens, and Charbagh water reflections spanning five centuries.',
      essay:
        'Imperial ateliers from Mehrauli and Hampi to Fatehpur Sikri and Agra turned stone geometry and water symmetry into living architectural light.',
      localPosition: [0, 2.2, 0],
      inspectOffset: [0, 0.2, 3.2],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'resistance-swaraj',
    numeral: 'IV',
    era: '1857–1947 CE',
    title: 'Resistance & Swaraj',
    subtitle: 'Silver-Ochre Chiaroscuro & Archival Memory',
    architectureSummary: 'Arcaded colonnade, undulating handspun khadi banners, and high-contrast light',
    description:
      'Along quiet civic verandahs, wet-plate photographs, homespun khadi cloth, and peaceful marches reshaped the destiny of a subcontinent.',
    chamberZ: -80,
    scrollRange: [0.51, 0.64],
    focusProgress: 0.56,
    palette: {
      stone: 0xe7dfd0,
      plaster: 0xf5f0e6,
      accent: 0xb84a27,
      shadowTint: 0xc9c0ae,
    },
    artifact: {
      id: 'swaraj-charkha',
      name: 'Satyagraha & Civic Awakening',
      period: 'c. 1857–1947 CE · Calcutta, Bombay & Dandi',
      material: 'Silver Gelatin Print & Homespun Khadi',
      inscription: 'Swaraj Archival Documentation',
      description: 'Nineteenth- and early twentieth-century photographic records leading to the 1930 Dandi Salt March.',
      essay:
        'Reduced to unbleached cotton thread, printed broadsides, and resolute nonviolent action, civic resistance carried a civilization toward sovereignty.',
      localPosition: [0, 2.2, 0],
      inspectOffset: [0, 0.2, 3.2],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'republic-cosmos',
    numeral: 'V',
    era: '1947–Present',
    title: 'Republic & Cosmos',
    subtitle: 'Dawn Sky Light & Living Archive Ascent',
    architectureSummary: 'Cascading stepwell twilight pool opening into luminous dawn exhibition hall',
    description:
      'Emerging past the cascading stepwell waters into luminous dawn light, modern India forged constitutional democracy and spaceflight.',
    chamberZ: -134,
    scrollRange: [0.64, 0.88],
    focusProgress: 0.81,
    palette: {
      stone: 0xdad5ca,
      plaster: 0xefebe1,
      accent: 0xb84a27,
      shadowTint: 0xb5afa3,
    },
    artifact: {
      id: 'aryabhata-satellite',
      name: 'Constitution & Orbital Horizon',
      period: '1947–2023 CE · New Delhi & Sriharikota',
      material: 'Illuminated Parchment & Deep-Space Telemetry',
      inscription: 'Constitutional & ISRO Milestones',
      description: 'From the 1947 dawn at Red Fort and illuminated Constitution to Aryabhata and Chandrayaan lunar landings.',
      essay:
        'From the illuminated Constitution of 1950 to the 2023 Chandrayaan-3 lunar south pole landing, India carried five millennia of mathematical heritage into space.',
      localPosition: [0, 3.8, 0],
      inspectOffset: [0, 0.2, 3.2],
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
  if (clamped < 0.18) {
    return EPOCHS[0]!;
  }
  return EPOCHS[EPOCHS.length - 1]!;
}
