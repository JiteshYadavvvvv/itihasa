import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/images/works');

const USER_AGENT =
  'ITIHASA-Museum-Archive/1.0 (https://itihasaa.vercel.app/; contact@itihasaa.vercel.app) node-fetch';

const ITEMS = [
  {
    filename: 'mohenjo-daro.jpg',
    candidates: ['File:Mohenjo-daro-01.jpg', 'File:Great bath view Mohenjodaro.JPG'],
    query: 'Mohenjo-daro Great Bath ruins',
  },
  {
    filename: 'indus-artifact.jpg',
    candidates: ['File:Mohenjo-daro Priesterkönig.jpeg', 'File:Priest King, Mohenjo Daro.jpg'],
    query: 'Priest King Mohenjo Daro National Museum',
  },
  {
    filename: 'harappan-seals.jpg',
    candidates: ['File:Shiva Pashupati.jpg', 'File:Unicorn seal, Mohenjo-daro.jpg'],
    query: 'Pashupati seal Mohenjo daro',
  },
  {
    filename: 'ashoka-capital.jpg',
    candidates: [
      'File:Sarnath Lion Capital of Ashoka.jpg',
      'File:Lion capital of Ashoka at Sarnath (schematic reconstruction).jpg',
    ],
    query: 'Lion Capital of Ashoka Sarnath Museum',
  },
  {
    filename: 'sanchi-stupa.jpg',
    candidates: ['File:East Gateway - Stupa 1 - Sanchi Hill 2013-02-21 4398.JPG'],
    query: 'Sanchi Stupa Torana gateway',
  },
  {
    filename: 'ajanta-mural.jpg',
    candidates: ['File:Ajanta Padmapani.jpg'],
    query: 'Padmapani Ajanta Cave 1',
  },
  {
    filename: 'ellora-kailasa.jpg',
    candidates: ['File:The upper part of Kailasa (plate 16) by Thomas Daniell and James Wales, 1803.jpg'],
    query: 'Kailasa temple Ellora Caves monolith',
  },
  {
    filename: 'mahabalipuram.jpg',
    candidates: ['File:Shore Temple, Mahabalipuram, Tamil Nadu.jpg', 'File:Mahabalipuram Shore Temple.jpg'],
    query: 'Shore Temple Mahabalipuram Tamil Nadu',
  },
  {
    filename: 'brihadisvara.jpg',
    candidates: ['File:Brihadeeswara Temple Thanjavur.jpg'],
    query: 'Brihadisvara Temple Thanjavur vimana',
  },
  {
    filename: 'khajuraho.jpg',
    candidates: ['File:Kandariya Mahadeva Temple, Khajuraho.jpg', 'File:Khajuraho-Kandariya Mahadeo.jpg'],
    query: 'Kandariya Mahadeva Temple Khajuraho',
  },
  {
    filename: 'rani-ki-vav.jpg',
    candidates: ['File:Rani ki vav 02.jpg'],
    query: 'Rani ki Vav stepwell Patan Gujarat',
  },
  {
    filename: 'konark-wheel.jpg',
    candidates: ['File:Konark Sun Temple Wheel.jpg'],
    query: 'Konark Sun Temple stone wheel carving',
  },
  {
    filename: 'qutub-minar.jpg',
    candidates: ['File:Qutb Minar, Delhi.jpg', 'File:Qutub Minar Tower, Delhi.jpg', 'File:Qutb Minar in New Delhi 03-2016 img3.jpg'],
    query: 'Qutb Minar Delhi',
  },
  {
    filename: 'hampi-chariot.jpg',
    candidates: ['File:Hampi, Vittala Temple, chariot (9881832023).jpg'],
    query: 'Hampi Vittala Temple stone chariot',
  },
  {
    filename: 'humayun-tomb.jpg',
    candidates: ["File:Humayun's Tomb, Delhi, India 2019.jpg", 'File:Humayun Tomb Delhi.jpg'],
    query: "Humayun's Tomb Delhi Charbagh",
  },
  {
    filename: 'fatehpur-sikri.jpg',
    candidates: ['File:Buland Darwaza, Fatehpur Sikri.jpg', 'File:Fatehpur Sikri Panch Mahal.jpg'],
    query: 'Buland Darwaza Fatehpur Sikri',
  },
  {
    filename: 'amber-fort.jpg',
    candidates: ['File:Amber Fort, Jaipur, India.jpg', 'File:Amer Fort Jaipur.jpg'],
    query: 'Amer Fort Amber Palace Jaipur',
  },
  {
    filename: 'golconda-fort.jpg',
    candidates: ['File:Golconda Fort, Hyderabad.jpg', 'File:Golkonda Fort, Hyderabad.jpg'],
    query: 'Golconda Fort Hyderabad citadel',
  },
  {
    filename: 'taj-mahal.jpg',
    candidates: ['File:Taj Mahal, Agra, India edit2.jpg'],
    query: 'Taj Mahal Charbagh reflection Agra',
  },
  {
    filename: 'colonial-calcutta.jpg',
    candidates: ['File:Esplanade Row Calcutta Samuel Bourne.jpg', 'File:Calcutta Dalhousie Square 1910.jpg'],
    query: 'Samuel Bourne India 19th century architecture photograph',
  },
  {
    filename: 'gateway-bombay.jpg',
    candidates: ['File:Gateway of India Mumbai.jpg', 'File:Victoria Terminus Bombay 1900.jpg'],
    query: 'Chhatrapati Shivaji Terminus OR Gateway of India archival',
  },
  {
    filename: 'swaraj-archive.jpg',
    candidates: ['File:Gandhi Salt March.jpg'],
    query: 'Gandhi Dandi Salt March 1930',
  },
  {
    filename: 'republic-1947.jpg',
    candidates: ['File:Red Fort in Delhi 03-2016 img3.jpg'],
    query: 'Red Fort Delhi',
  },
  {
    filename: 'constitution-india.jpg',
    candidates: [
      'File:Constitution of India (calligraphed and illuminated version) - The Preamble.jpg',
      'File:Constitution of India Preamble.jpg',
    ],
    query: 'Constitution of India illuminated Preamble',
  },
  {
    filename: 'isro-cosmos.jpg',
    candidates: ['File:Aryabhata Satellite.jpg'],
    query: 'Aryabhata satellite ISRO',
  },
  {
    filename: 'chandrayaan-lunar.jpg',
    candidates: ['File:Chandrayaan-3 Vikram lander model.jpg', 'File:LVM3 M4 Chandrayaan-3 liftoff.jpg'],
    query: 'Chandrayaan-3 LVM3 liftoff OR Vikram lander',
  },
];

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, headers, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      const res = await fetch(url, {
        headers,
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        await sleep(1200 * (i + 1));
        continue;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return res;
    } catch (err) {
      lastErr = err;
      await sleep(1000 * (i + 1));
    }
  }
  throw lastErr;
}

async function fetchJson(url) {
  const res = await fetchWithRetry(url, {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
  });
  return res.json();
}

function pickBestUrl(pages) {
  if (!pages) return null;
  for (const page of Object.values(pages)) {
    if (!page || page.missing !== undefined) continue;
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const mime = String(info.mime || '');
    if (!mime.startsWith('image/jpeg') && !mime.startsWith('image/png')) {
      continue;
    }
    const url = info.thumburl || info.url;
    if (url) {
      return { url, title: page.title, width: info.thumbwidth || info.width, mime };
    }
  }
  return null;
}

async function resolveImageUrl(item) {
  const titlesParam = encodeURIComponent(item.candidates.join('|'));
  const exactUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&titles=${titlesParam}` +
    `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1200&format=json`;

  try {
    const data = await fetchJson(exactUrl);
    const hit = pickBestUrl(data?.query?.pages);
    if (hit) return hit;
  } catch {
  }

  const searchParam = encodeURIComponent(`${item.query} filetype:bitmap`);
  const searchUrl =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
    `&gsrsearch=${searchParam}&gsrnamespace=6&gsrlimit=8` +
    `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1200&format=json`;

  const searchData = await fetchJson(searchUrl);
  const hit = pickBestUrl(searchData?.query?.pages);
  if (hit) return hit;

  throw new Error(`No suitable Wikimedia Commons image found for ${item.filename}`);
}

async function downloadBinary(url) {
  const res = await fetchWithRetry(url, {
    'User-Agent': USER_AGENT,
    Accept: 'image/jpeg,image/png,image/*,*/*;q=0.8',
  });
  const arrayBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrayBuf);
  if (buf.length < 4096) {
    throw new Error(`Downloaded image too small (${buf.length} bytes): ${url}`);
  }
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (!isJpeg && !isPng) {
    throw new Error(`Downloaded file is not JPEG/PNG binary: ${url}`);
  }
  return buf;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  for (const item of ITEMS) {
    const dest = path.join(OUT_DIR, item.filename);
    try {
      const stat = await fs.stat(dest).catch(() => null);
      if (stat && stat.size > 8192) {
        console.log(`[SKIP] ${item.filename} (${Math.round(stat.size / 1024)} KB)`);
        continue;
      }
      const resolved = await resolveImageUrl(item);
      const buf = await downloadBinary(resolved.url);
      await fs.writeFile(dest, buf);
      console.log(
        `[OK] ${item.filename} <- ${resolved.title} (${Math.round(buf.length / 1024)} KB)`
      );
    } catch (err) {
      console.error(`[ERR] ${item.filename}:`, err instanceof Error ? err.message : err);
      process.exitCode = 1;
    }
    await sleep(320);
  }
}

main();
