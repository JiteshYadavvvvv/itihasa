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
  /** Position relative to the chamber center */
  localPosition: readonly [number, number, number];
  /** Camera offset from artifact world position when inspecting */
  inspectOffset: readonly [number, number, number];
  /** Look-at target offset from artifact world position when inspecting */
  inspectLookOffset: readonly [number, number, number];
}

export interface EpochPalette {
  primary: number;
  secondary: number;
  accent: number;
  light: number;
  fog: number;
}

export interface EpochSpec {
  id: EpochId;
  numeral: 'I' | 'II' | 'III' | 'IV' | 'V';
  era: string;
  title: string;
  subtitle: string;
  architectureSummary: string;
  description: string;
  /** Z-coordinate of the chamber center along the longitudinal axis */
  chamberZ: number;
  /** Normalized scroll range [0..1] */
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
    architectureSummary: 'Baked-brick Great Bath terraces, axial drainage channels & sunken stepwell geometry',
    description:
      'Orthogonal urban grids, kilned brick cisterns, and hydraulic engineering laid the earliest geometric grammar of the subcontinent.',
    chamberZ: 0,
    scrollRange: [0.0, 0.2],
    palette: {
      primary: 0xb97d4b,
      secondary: 0x6e472b,
      accent: 0x4cc9f0,
      light: 0xe6b86a,
      fog: 0x070709,
    },
    artifact: {
      id: 'pashupati-seal',
      name: 'Pashupati Seal',
      period: 'c. 2500–2400 BCE // Mohenjo-daro',
      material: 'Carved Steatite (Soapstone)',
      inscription: 'Undeciphered Indus Script (6 pictographs)',
      description:
        'A square intaglio steatite seal depicting a horned yogic figure enthroned among wild fauna—emblematic of Harappan trade and iconography.',
      localPosition: [0, 1.35, -1.2],
      inspectOffset: [0.25, 0.35, 2.35],
      inspectLookOffset: [0, 0.05, 0],
    },
  },
  {
    id: 'classical-golden-age',
    numeral: 'II',
    era: '300 BCE–500 CE',
    title: 'Classical & Golden Age',
    subtitle: 'Ajanta Colonnade & Celestial Mathematics',
    architectureSummary: 'Monolithic basalt chaitya pillars, ribbed vaults & Gupta astronomical proportions',
    description:
      'Rock-cut sanctuaries carved into Deccan basalt alongside breakthroughs in trigonometry, zero, and planetary epicycles.',
    chamberZ: -CHAMBER_SPACING,
    scrollRange: [0.2, 0.4],
    palette: {
      primary: 0xc89656,
      secondary: 0x3b322c,
      accent: 0xe6b86a,
      light: 0xffd28a,
      fog: 0x08070a,
    },
    artifact: {
      id: 'armillary-sphere',
      name: 'Siddhantic Armillary Sphere',
      period: 'c. 499 CE // Kusumapura',
      material: 'Gilded Bronze & Engraved Brass',
      inscription: 'Aryabhatiya Golapada // Ecliptic & Equator Rings',
      description:
        'Nested meridian, ecliptic, and horizon rings modeling sidereal rotation and lunar nodes from classical Indian astronomy.',
      localPosition: [0, 1.65, -1.0],
      inspectOffset: [0.45, 0.45, 2.75],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'sultanate-mughal',
    numeral: 'III',
    era: '1200–1750',
    title: 'Sultanate & Mughal',
    subtitle: 'Mehrab Arches, Jaali Light & Pietra Dura',
    architectureSummary: 'Pointed cusped mehrab bays, perforated stone jaali screens & radial shadow lattice',
    description:
      'Pointed arches, tessellated limestone screens filtering caustic sunlight, and inlaid semi-precious stonework fused Persian and Indic craft.',
    chamberZ: -CHAMBER_SPACING * 2,
    scrollRange: [0.4, 0.6],
    palette: {
      primary: 0xd4a36a,
      secondary: 0x1b2430,
      accent: 0x4cc9f0,
      light: 0xede6d6,
      fog: 0x07080c,
    },
    artifact: {
      id: 'pietra-dura-astrolabe',
      name: 'Pietra Dura Astrolabe',
      period: 'c. 1640 CE // Lahore–Delhi Workshop',
      material: 'Brass, Lapis Lazuli & Carnelian Inlay',
      inscription: 'Al-Rete // Celestial Coordinates & Star Pointers',
      description:
        'A planispheric astrolabe inlaid with Mughal pietra dura floral motifs, marrying precision celestial projection with lapidary art.',
      localPosition: [0, 1.6, -1.1],
      inspectOffset: [-0.35, 0.3, 2.4],
      inspectLookOffset: [0, 0, 0],
    },
  },
  {
    id: 'resistance-swaraj',
    numeral: 'IV',
    era: '1857–1947',
    title: 'Resistance & Swaraj',
    subtitle: 'Civic Colonnade, Khadi Cloth & Spinning Charkha',
    architectureSummary: 'Imperial colonnade rhythm pierced by suspended handspun khadi banners',
    description:
      'From neoclassical avenues of imperial power emerged homespun khadi and the spinning wheel as instruments of self-rule.',
    chamberZ: -CHAMBER_SPACING * 3,
    scrollRange: [0.6, 0.8],
    palette: {
      primary: 0xede6d6,
      secondary: 0x5c5346,
      accent: 0xe6b86a,
      light: 0xffe4b5,
      fog: 0x08080a,
    },
    artifact: {
      id: 'swaraj-charkha',
      name: 'Swaraj Charkha',
      period: 'c. 1921–1947 // Sabarmati Ashram',
      material: 'Seasoned Teak, Iron Spindle & Handspun Cotton',
      inscription: 'Satyagraha // Kinetic Velocity-Linked Wheel',
      description:
        'A wooden spinning wheel whose flywheel turns with the momentum of scroll velocity—transforming motion into thread and sovereignty.',
      localPosition: [0, 1.35, -1.0],
      inspectOffset: [0.65, 0.5, 2.7],
      inspectLookOffset: [0, 0.1, 0],
    },
  },
  {
    id: 'republic-cosmos',
    numeral: 'V',
    era: '1947–Present',
    title: 'Republic & Cosmos',
    subtitle: 'Brutalist Monoliths & Aryabhata Satellite',
    architectureSummary: 'Board-formed concrete Chandigarh monoliths & orbital blueprint telemetry',
    description:
      'Post-independence brutalist civic monuments rise toward orbit, culminating in India’s first satellite launched in 1975.',
    chamberZ: -CHAMBER_SPACING * 4,
    scrollRange: [0.8, 1.0],
    palette: {
      primary: 0x8f949e,
      secondary: 0x1e222b,
      accent: 0x4cc9f0,
      light: 0x4cc9f0,
      fog: 0x05070b,
    },
    artifact: {
      id: 'aryabhata-satellite',
      name: 'Aryabhata Satellite',
      period: '19 April 1975 // ISRO Orbital Probe',
      material: 'Aluminum Honeycomb & Silicon Solar Facets',
      inscription: '26-Sided Polyhedral Bus // 1400 Hz Telemetry',
      description:
        'India’s inaugural spacecraft—a 26-faced polyhedron clad in solar panels—marking the transition from ancient observatory to orbital telemetry.',
      localPosition: [0, 1.85, -1.2],
      inspectOffset: [0.55, 0.4, 2.95],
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

