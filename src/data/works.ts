import type { EpochId } from './epochs';

export type ArtworkMotif =
  | 'mohenjo-daro'
  | 'sarnath-capital'
  | 'ajanta-fresco'
  | 'brihadisvara'
  | 'taj-pietra-dura'
  | 'dandi-march'
  | 'aryabhata'
  | 'chandrayaan';

export interface CuratedWork {
  id: string;
  year: string;
  title: string;
  epochId: EpochId;
  epochLabel: string;
  location: string;
  medium: string;
  caption: string;
  provenance: string;
  imageUrl: string;
  motif: ArtworkMotif;
  palette: {
    sky: string;
    mid: string;
    dark: string;
    accent: string;
  };
}

export const CURATED_WORKS: readonly CuratedWork[] = [
  {
    id: 'work-mohenjo-daro',
    year: '2500 BCE',
    title: 'Great Bath & Citadel of Mohenjo-daro',
    epochId: 'indus-valley',
    epochLabel: 'Epoch I · Indus Valley',
    location: 'Mohenjo-daro, Sindh',
    medium: 'Kiln-Fired Brick & Gypsum Mortar Architecture',
    caption:
      'Earliest known public water tank of the ancient world, lined with tightly fitted baked bricks and bitumen waterproofing.',
    provenance: 'Archaeological Survey · Public Domain Archive',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Mohenjo-daro-01.jpg?width=1024',
    motif: 'mohenjo-daro',
    palette: {
      sky: '#E6D5B8',
      mid: '#B6895E',
      dark: '#3E2E20',
      accent: '#B84A27',
    },
  },
  {
    id: 'work-sarnath-lion',
    year: '250 BCE',
    title: 'Lion Capital of Ashoka at Sarnath',
    epochId: 'classical-golden-age',
    epochLabel: 'Epoch II · Classical & Gupta',
    location: 'Sarnath Museum, Uttar Pradesh',
    medium: 'Mirror-Polished Chunar Sandstone',
    caption:
      'Four Asiatic lions standing back-to-back atop a sculpted abacus bearing the twenty-four-spoked Dharma Chakra.',
    provenance: 'Sarnath Archaeological Reserve · Public Domain',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Sarnath_Lion_Capital_of_Ashoka.jpg?width=1024',
    motif: 'sarnath-capital',
    palette: {
      sky: '#E3D4BC',
      mid: '#C4A57B',
      dark: '#382D21',
      accent: '#9C6234',
    },
  },
  {
    id: 'work-ajanta-padmapani',
    year: '480 CE',
    title: 'Bodhisattva Padmapani, Cave 1',
    epochId: 'classical-golden-age',
    epochLabel: 'Epoch II · Classical & Gupta',
    location: 'Ajanta Caves, Maharashtra',
    medium: 'Tempera Pigment on Mud-Plaster Basalt',
    caption:
      'Luminous Gupta-Vakataka mural painted with mineral lapis, ochre, and terra verde on hand-troweled lime plaster.',
    provenance: 'Rock-Cut Sanctuary Archive · Public Domain',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Ajanta_Padmapani.jpg?width=1024',
    motif: 'ajanta-fresco',
    palette: {
      sky: '#D4B88F',
      mid: '#9A6C44',
      dark: '#2D2118',
      accent: '#B84A27',
    },
  },
  {
    id: 'work-brihadisvara',
    year: '1010 CE',
    title: 'Brihadisvara Temple Vimana',
    epochId: 'classical-golden-age',
    epochLabel: 'Epoch II · Classical & Gupta',
    location: 'Thanjavur, Tamil Nadu',
    medium: 'Carved Granite Dry-Masonry Tower',
    caption:
      'Rajaraja Chola’s 66-meter granite vimana rising in diminishing corbeled tiers, crowned by a monolithic octagonal shikara.',
    provenance: 'Chola Architectural Survey · Public Domain',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Brihadeeswara_Temple_Thanjavur.jpg?width=1024',
    motif: 'brihadisvara',
    palette: {
      sky: '#E8D8BE',
      mid: '#A8825C',
      dark: '#35291E',
      accent: '#B84A27',
    },
  },
  {
    id: 'work-taj-pietra-dura',
    year: '1648 CE',
    title: 'Taj Mahal Pietra Dura & Marble Facade',
    epochId: 'sultanate-mughal',
    epochLabel: 'Epoch III · Sultanate & Mughal',
    location: 'Agra, Uttar Pradesh',
    medium: 'Makrana Marble with Parchin Kari Stone Inlay',
    caption:
      'Luminous Makrana marble inlaid with carnelian, jasper, and lapis lazuli beneath scalloped Mughal pishtaq arches.',
    provenance: 'Imperial Mughal Folio · Public Domain',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Taj_Mahal_in_India_-_Kristian_Bertel.jpg?width=1024',
    motif: 'taj-pietra-dura',
    palette: {
      sky: '#EDE4D4',
      mid: '#C7B8A1',
      dark: '#3A3229',
      accent: '#B84A27',
    },
  },
  {
    id: 'work-dandi-march',
    year: '1930 CE',
    title: 'Salt Satyagraha (Dandi March)',
    epochId: 'resistance-swaraj',
    epochLabel: 'Epoch IV · Swaraj & Independence',
    location: 'Sabarmati to Dandi, Gujarat',
    medium: 'Silver Gelatin Archival Photograph',
    caption:
      'The 240-mile nonviolent march to the Arabian Sea that transformed homespun khadi and salt into civic resistance.',
    provenance: 'Independence Photographic Archive · Public Domain',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Salt_March.jpg?width=1024',
    motif: 'dandi-march',
    palette: {
      sky: '#E2DDD3',
      mid: '#8F897E',
      dark: '#22201D',
      accent: '#6A655C',
    },
  },
  {
    id: 'work-aryabhata',
    year: '1975 CE',
    title: 'Aryabhata Engineering Satellite',
    epochId: 'republic-cosmos',
    epochLabel: 'Epoch V · Republic & Modern Era',
    location: 'Peenya, Bengaluru',
    medium: 'Anodized Aluminum Polyhedron & Solar Array',
    caption:
      'India’s first indigenous spacecraft—a 26-faced polyhedral observatory carrying X-ray astronomy and solar physics payloads.',
    provenance: 'Indian Space Milestone Archive · Public Domain',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Aryabhata_Satellite.jpg?width=1024',
    motif: 'aryabhata',
    palette: {
      sky: '#DFE3E6',
      mid: '#7E8690',
      dark: '#1D2229',
      accent: '#B84A27',
    },
  },
  {
    id: 'work-chandrayaan',
    year: '2023 CE',
    title: 'Chandrayaan-3 Vikram Lander',
    epochId: 'republic-cosmos',
    epochLabel: 'Epoch V · Republic & Modern Era',
    location: 'Sriharikota · Lunar South Pole',
    medium: 'Aerospace Thermal Foil & Telemetry Instrumentation',
    caption:
      'First spacecraft to achieve a soft landing near the lunar south pole, extending five millennia of astronomical observation.',
    provenance: 'Modern Republic Space Archive · Public Domain',
    imageUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Chandrayaan-3_Vikram_lander_model.jpg?width=1024',
    motif: 'chandrayaan',
    palette: {
      sky: '#E6E1D8',
      mid: '#988F82',
      dark: '#1B1A19',
      accent: '#B84A27',
    },
  },
];

