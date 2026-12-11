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
    subtitle: 'Mohenjo-daro Stepwell & Terracotta Amphora',
    architectureSummary: 'Wet basalt vaulting, carved sandstone threshold arches, and central water channel',
    description:
      'Orthogonal urban grids, vaulted brick cisterns, and hydraulic engineering laid the earliest architectural grammar of the subcontinent.',
    chamberZ: -24,
    scrollRange: [0.18, 0.27],
    focusProgress: 0.225,
    palette: {
      stone: 0xdccdb9,
      plaster: 0xefe8da,
      accent: 0xb84a27,
      shadowTint: 0xc2b29c,
    },
    artifact: {
      id: 'pashupati-seal',
      name: 'Steatite Seal & Terracotta Amphora',
      period: 'c. 2500–2400 BCE · Mohenjo-daro',
      material: 'Wheel-Turned Terracotta & Carved Steatite',
      inscription: 'Indus Script · Geometric Relief Bands',
      description:
        'A finely turned Indus ritual vessel paired with an incised circular steatite medallion perched on an octagonal lotus plinth.',
      essay:
        'Carved into pale steatite and hardened by kiln firing, Harappan seals functioned as administrative stamps across trade routes linking the Indus basin to Mesopotamia, while painted terracotta amphorae carried oil and grain along river arteries.',
      localPosition: [-4.05, 1.38, 0],
      inspectOffset: [2.1, 0.42, 2.25],
      inspectLookOffset: [0, 0.04, 0],
    },
  },
  {
    id: 'classical-golden-age',
    numeral: 'II',
    era: '300 BCE–500 CE',
    title: 'Classical & Gupta',
    subtitle: 'Ashokan Chakra & Sandstone Capital',
    architectureSummary: 'Carved stone arches, bell-lotus capitals, and vaulted gallery bays',
    description:
      'Rock-cut sanctuaries carved into Deccan stone alongside breakthroughs in metallurgy, trigonometry, and sculptural proportion.',
    chamberZ: -44,
    scrollRange: [0.27, 0.36],
    focusProgress: 0.315,
    palette: {
      stone: 0xd5cbb9,
      plaster: 0xf1eadc,
      accent: 0xb84a27,
      shadowTint: 0xb0a594,
    },
    artifact: {
      id: 'armillary-sphere',
      name: 'Ashokan Chakra & Temple Kalasha',
      period: 'c. 250 BCE–450 CE · Sarnath & Deccan',
      material: 'Hammered Bronze on Fluted Sandstone Capital',
      inscription: '24-Spoked Dharmachakra · Lotus Hub',
      description:
        'A twenty-four-spoked bronze Dharmachakra wheel with beaded rim and lotus hub crowning an inverted-bell sandstone capital.',
      essay:
        'Cast and chased in bronze above fluted Chunar sandstone, the twenty-four-spoked Dharmachakra united architectural proportion with cosmic motion—echoed in Gupta temple kalashas and Ajanta colonnades.',
      localPosition: [4.05, 1.48, 0],
      inspectOffset: [-2.1, 0.45, 2.25],
      inspectLookOffset: [0, 0.14, 0],
    },
  },
  {
    id: 'sultanate-mughal',
    numeral: 'III',
    era: '1200–1750',
    title: 'Sultanate & Mughal',
    subtitle: 'Brass Celestial Astrolabe & Jaali Vaults',
    architectureSummary: 'Pointed limestone archways, carved stone screens, and alcove reflecting basin',
    description:
      'Pointed arches, perforated sandstone jaali filtering light across wet basalt walls, and precision astronomical metalwork.',
    chamberZ: -64,
    scrollRange: [0.36, 0.44],
    focusProgress: 0.4,
    palette: {
      stone: 0xe2d3bf,
      plaster: 0xf4eee2,
      accent: 0xb84a27,
      shadowTint: 0xc5b39d,
    },
    artifact: {
      id: 'pietra-dura-astrolabe',
      name: 'Gimbaled Celestial Astrolabe',
      period: 'c. 1640 CE · Lahore–Delhi Workshop',
      material: 'Engraved Antique Brass & Emerald Glass Sphere',
      inscription: 'Al-Rete · Graduated Ecliptic & Star Pointers',
      description:
        'Concentric gimbaled brass rings engraved with degree ticks and curved star-pointers suspended above a dark reflecting basin.',
      essay:
        'Mughal karkhanas elevated observational instruments into kinetic sculpture. Concentric brass rings calibrated altitude and azimuth around an emerald-tinted celestial core.',
      localPosition: [-4.05, 1.44, 0],
      inspectOffset: [2.1, 0.36, 2.2],
      inspectLookOffset: [0, 0.04, 0],
    },
  },
  {
    id: 'resistance-swaraj',
    numeral: 'IV',
    era: '1857–1947',
    title: 'Swaraj & Independence',
    subtitle: 'Hand-Turned Teak Charkha & Khadi Verandah',
    architectureSummary: 'Arcaded colonnade, undulating handspun khadi banners, and wet stone floor',
    description:
      'Along quiet civic verandahs, seasoned teak spinning wheels and homespun khadi cloth turned everyday labor into self-rule.',
    chamberZ: -84,
    scrollRange: [0.44, 0.54],
    focusProgress: 0.485,
    palette: {
      stone: 0xe7dfd0,
      plaster: 0xf5f0e6,
      accent: 0xb84a27,
      shadowTint: 0xc9c0ae,
    },
    artifact: {
      id: 'swaraj-charkha',
      name: 'Teak & Brass Sabarmati Charkha',
      period: 'c. 1921–1947 · Sabarmati Ashram',
      material: 'Seasoned Teak, Brushed Brass & Raw Cotton',
      inscription: 'Satyagraha · Twin-Wheel Spindle',
      description:
        'A hand-turned teak and brass charkha with tensioned cotton cord whose drive wheel accelerates smoothly with scroll momentum.',
      essay:
        'Reduced to pure joinery, turned hardwood spindles, and unbleached cotton cord, the charkha transformed the rhythm of daily spinning into a nationwide emblem of civic sovereignty.',
      localPosition: [4.05, 1.38, 0],
      inspectOffset: [-2.15, 0.4, 2.2],
      inspectLookOffset: [0, 0.02, 0],
    },
  },
  {
    id: 'republic-cosmos',
    numeral: 'V',
    era: '1947–Present',
    title: 'Republic & Modern Era',
    subtitle: 'Aryabhata Polyhedral Satellite & Stepwell Terrace',
    architectureSummary: 'Cascading stepwell twilight pool, bronze orbital arcs, and modern archive ascent',
    description:
      'Rising past the twilight stepwell cascade, modern Indian engineering carried five millennia of mathematical heritage into Earth orbit.',
    chamberZ: -134,
    scrollRange: [0.66, 0.78],
    focusProgress: 0.72,
    palette: {
      stone: 0xdad5ca,
      plaster: 0xefebe1,
      accent: 0xb84a27,
      shadowTint: 0xb5afa3,
    },
    artifact: {
      id: 'aryabhata-satellite',
      name: 'Aryabhata 26-Faceted Satellite',
      period: '19 April 1975 · Bengaluru Assembly',
      material: 'Gold Kapton Foil, Sapphire Solar Arrays & Brass Orbits',
      inscription: 'Orbital Inclination 50.7° · ISRO Inaugural Craft',
      description:
        'A 26-sided polyhedral craft clad in crinkled gold thermal foil and deep sapphire solar panels hovering over a reflecting stepwell basin.',
      essay:
        'Assembled in Peenya, Bengaluru, the 1975 Aryabhata mission bridged classical Indian astronomy and modern spaceflight—suspended here above still stepwell waters before the Living Archive hall.',
      localPosition: [3.9, 2.25, 0],
      inspectOffset: [-2.25, 0.48, 2.35],
      inspectLookOffset: [0, 0.06, 0],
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
  if (clamped > 0.54 && clamped < 0.66) {
    return EPOCHS[3]!;
  }
  return EPOCHS[EPOCHS.length - 1]!;
}
