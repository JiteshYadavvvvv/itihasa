import type { EpochId } from './epochs';

export interface ArchiveWork {
  id: string;
  number: string;
  year: string;
  yearNumeric: number;
  title: string;
  location: string;
  era: string;
  epochId: EpochId;
  medium: string;
  description: string;
  imagePath: string;
}

export const ARCHIVE_WORKS: readonly ArchiveWork[] = [
  {
    id: 'archive-mohenjo-daro',
    number: 'No. 01',
    year: '2500 BCE',
    yearNumeric: -2500,
    title: 'Great Bath & Citadel of Mohenjo-daro',
    location: 'Mohenjo-daro, Indus Basin · Larkana',
    era: 'Epoch I · Indus Valley Civilization',
    epochId: 'indus-valley',
    medium: 'Kiln-Fired Brick & Bitumen Waterproofing',
    description:
      'The earliest monumental public water tank in South Asia, engineered with precision-laid baked brick steps and recessed colonnades.',
    imagePath: '/images/works/mohenjo-daro.jpg',
  },
  {
    id: 'archive-indus-artifact',
    number: 'No. 02',
    year: '2400 BCE',
    yearNumeric: -2400,
    title: 'Priest-King & Harappan Steatite Carving',
    location: 'National Museum Collection · Indus Valley',
    era: 'Epoch I · Indus Valley Civilization',
    epochId: 'indus-valley',
    medium: 'Carved Steatite Sculpture & Relief',
    description:
      'Small-scale steatite sculpture dressed in trefoil-patterned drapery, embodying Harappan urban civic dignity and miniature lapidary mastery.',
    imagePath: '/images/works/indus-artifact.jpg',
  },
  {
    id: 'archive-ashoka-capital',
    number: 'No. 03',
    year: '250 BCE',
    yearNumeric: -250,
    title: 'Lion Capital of Ashoka at Sarnath',
    location: 'Sarnath Archaeological Museum, Uttar Pradesh',
    era: 'Epoch II · Mauryan & Classical Era',
    epochId: 'classical-golden-age',
    medium: 'Mauryan Mirror-Polished Chunar Sandstone',
    description:
      'Four Asiatic lions standing back-to-back atop a bell-lotus capital and abacus bearing the twenty-four-spoked Dharmachakra.',
    imagePath: '/images/works/ashoka-capital.jpg',
  },
  {
    id: 'archive-sanchi-stupa',
    number: 'No. 04',
    year: '50 BCE',
    yearNumeric: -50,
    title: 'Carved Torana of the Great Stupa',
    location: 'Sanchi Hill, Madhya Pradesh',
    era: 'Epoch II · Classical Stone Architecture',
    epochId: 'classical-golden-age',
    medium: 'Hand-Chiseled Sandstone Relief Gateway',
    description:
      'Monolithic stone gateways translating timber carpentry into dense narrative reliefs of processions, yakshis, and cosmic cosmology.',
    imagePath: '/images/works/sanchi-stupa.jpg',
  },
  {
    id: 'archive-ajanta-mural',
    number: 'No. 05',
    year: '480 CE',
    yearNumeric: 480,
    title: 'Bodhisattva Padmapani, Cave 1',
    location: 'Ajanta Caves Sanctuary, Maharashtra',
    era: 'Epoch II · Gupta–Vakataka Golden Age',
    epochId: 'classical-golden-age',
    medium: 'Mineral Tempera on Mud-Lime Plaster',
    description:
      'Serene chiaroscuro mural painted in lapis lazuli, yellow ochre, and cinnabar inside a rock-cut Sahyadri monastery.',
    imagePath: '/images/works/ajanta-mural.jpg',
  },
  {
    id: 'archive-ellora-kailasa',
    number: 'No. 06',
    year: '760 CE',
    yearNumeric: 760,
    title: 'Kailasa Monolithic Rock-Cut Temple',
    location: 'Ellora Caves, Cave 16 · Maharashtra',
    era: 'Epoch II · Deccan Rock-Cut Continuity',
    epochId: 'classical-golden-age',
    medium: 'Subtracted Volcanic Basalt Monolith',
    description:
      'Carved top-down out of a single basalt cliff face by removing over two hundred thousand tons of stone to reveal courtyards and towers.',
    imagePath: '/images/works/ellora-kailasa.jpg',
  },
  {
    id: 'archive-brihadisvara',
    number: 'No. 07',
    year: '1010 CE',
    yearNumeric: 1010,
    title: 'Brihadisvara Temple Vimana',
    location: 'Thanjavur, Tamil Nadu',
    era: 'Epoch II · Imperial Chola Architecture',
    epochId: 'classical-golden-age',
    medium: 'Interlocking Dressed Granite Blocks',
    description:
      'A sixty-six-meter terraced granite tower crowned by an eighty-ton monolithic capstone erected without mortar by Rajaraja Chola I.',
    imagePath: '/images/works/brihadisvara.jpg',
  },
  {
    id: 'archive-rani-ki-vav',
    number: 'No. 08',
    year: '1063 CE',
    yearNumeric: 1063,
    title: 'Rani ki Vav Terraced Stepwell',
    location: 'Patan, Gujarat · Saraswati Basin',
    era: 'Sacred Waters · Subterranean Temple Architecture',
    epochId: 'sultanate-mughal',
    medium: 'Seven-Tiered Carved Maru-Gurjara Sandstone',
    description:
      'An inverted subterranean water temple descending seven pavilion storeys through sculpted stone steps into cool monsoon groundwater.',
    imagePath: '/images/works/rani-ki-vav.jpg',
  },
  {
    id: 'archive-konark-wheel',
    number: 'No. 09',
    year: '1250 CE',
    yearNumeric: 1250,
    title: 'Chariot Wheel of the Konark Sun Temple',
    location: 'Konark Coast, Odisha',
    era: 'Epoch III · Eastern Ganga Stonecraft',
    epochId: 'sultanate-mughal',
    medium: 'Khondalite Stone Sundial Relief',
    description:
      'Twenty-four intricately carved stone chariot wheels functioning simultaneously as cosmic symbolism and solar sundial along the Bay of Bengal.',
    imagePath: '/images/works/konark-wheel.jpg',
  },
  {
    id: 'archive-hampi-chariot',
    number: 'No. 10',
    year: '1540 CE',
    yearNumeric: 1540,
    title: 'Stone Chariot of Vijaya Vittala Temple',
    location: 'Hampi, Tungabhadra Valley · Karnataka',
    era: 'Epoch III · Vijayanagara Architecture',
    epochId: 'sultanate-mughal',
    medium: 'Sculpted Deccan Granite Sanctuary',
    description:
      'Granite processional shrine set amidst musical monolith pillars along the boulder-strewn bazaar boulevards of Hampi.',
    imagePath: '/images/works/hampi-chariot.jpg',
  },
  {
    id: 'archive-taj-mahal',
    number: 'No. 11',
    year: '1648 CE',
    yearNumeric: 1648,
    title: 'Taj Mahal & Charbagh Reflection',
    location: 'Agra, Yamuna Riverbank · Uttar Pradesh',
    era: 'Epoch III · Mughal Symmetry & Pietra Dura',
    epochId: 'sultanate-mughal',
    medium: 'Makrana Marble, Jasper Inlay & Red Sandstone',
    description:
      'Bilateral geometric proportion mirrored along a central Charbagh water channel calibrated to shift hue from dawn mist to amber dusk.',
    imagePath: '/images/works/taj-mahal.jpg',
  },
  {
    id: 'archive-swaraj-archive',
    number: 'No. 12',
    year: '1930 CE',
    yearNumeric: 1930,
    title: 'Dandi Salt Satyagraha Procession',
    location: 'Sabarmati to Dandi Coast, Gujarat',
    era: 'Epoch IV · Resistance & Swaraj',
    epochId: 'resistance-swaraj',
    medium: 'Silver Gelatin Archival Photograph',
    description:
      'A three-hundred-eighty-kilometer march to the Arabian Sea transforming homespun khadi and coastal salt into instruments of non-violent freedom.',
    imagePath: '/images/works/swaraj-archive.jpg',
  },
  {
    id: 'archive-republic-1947',
    number: 'No. 13',
    year: '1947 CE',
    yearNumeric: 1947,
    title: 'Dawn of the Sovereign Republic',
    location: 'New Delhi · Constituent Assembly & Red Fort',
    era: 'Epoch V · Republic & Constitutional Birth',
    epochId: 'republic-cosmos',
    medium: 'Archival Documentary Photograph',
    description:
      'August 1947: the birth of an independent constitutional republic bridging five millennia of diverse regional memory into modern civic democracy.',
    imagePath: '/images/works/republic-1947.jpg',
  },
  {
    id: 'archive-isro-cosmos',
    number: 'No. 14',
    year: '2023 CE',
    yearNumeric: 2023,
    title: 'ISRO Orbital & Lunar Milestones',
    location: 'Sriharikota & Bengaluru Space Centers',
    era: 'Epoch V · Republic & Cosmos',
    epochId: 'republic-cosmos',
    medium: 'Spaceflight Telemetry & Gold-Foil Craft',
    description:
      'From Aryabhata in 1975 to lunar south-pole landings, carrying India’s mathematical and astronomical heritage into deep-space exploration.',
    imagePath: '/images/works/isro-cosmos.jpg',
  },
];

