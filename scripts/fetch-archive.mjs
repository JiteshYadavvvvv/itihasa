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
    candidates: ['File:Mohenjo-daro-01.jpg', 'File:Mohenjodaro Great Bath.jpg'],
    query: 'Mohenjo-daro Great Bath ruins',
  },
  {
    filename: 'indus-artifact.jpg',
    candidates: [
      'File:Mohenjo-daro Priesterkönig.jpeg',
      'File:Priest King, Mohenjo Daro.jpg',
      'File:Pashupati seal.jpg',
    ],
    query: 'Priest King Mohenjo Daro National Museum',
  },
  {
    filename: 'ashoka-capital.jpg',
    candidates: [
      'File:Sarnath Lion Capital of Ashoka.jpg',
      'File:Lion Capital of Ashoka, Sarnath Museum.jpg',
    ],
    query: 'Lion Capital of Ashoka Sarnath Museum',
  },
  {
    filename: 'sanchi-stupa.jpg',
    candidates: [
      'File:Sanchi Stupa, Madhya Pradesh.jpg',
      'File:East Gateway - Stupa 1 - Sanchi Hill 2013-02-21 4398.JPG',
    ],
    query: 'Sanchi Stupa Torana gateway',
  },
  {
    filename: 'ajanta-mural.jpg',
    candidates: [
      'File:Ajanta Padmapani.jpg',
      'File:Bodhisattva Padmapani - Ajanta.jpg',
      'File:Ajanta Cave 1 - Bodhisattva Padmapani.jpg',
    ],
    query: 'Padmapani Ajanta Cave 1',
  },
  {
    filename: 'ellora-kailasa.jpg',
    candidates: [
      'File:Kailasa temple, Ellora Caves.jpg',
      'File:Ellora cave16 001.jpg',
    ],
    query: 'Kailasa temple Ellora Caves monolith',
  },
  {
    filename: 'brihadisvara.jpg',
    candidates: [
      'File:Brihadeeswara Temple Thanjavur.jpg',
      'File:Brihadishvara Temple, Thanjavur, India.jpg',
    ],
    query: 'Brihadisvara Temple Thanjavur vimana',
  },
  {
    filename: 'konark-wheel.jpg',
    candidates: [
      'File:Konark Sun Temple Wheel.jpg',
      'File:Wheel at Konark Sun Temple.jpg',
    ],
    query: 'Konark Sun Temple stone wheel carving',
  },
  {
    filename: 'hampi-chariot.jpg',
    candidates: [
      'File:Stone Chariot at Vittala Temple, Hampi.jpg',
      'File:Hampi Stone Chariot.jpg',
    ],
    query: 'Hampi Vittala Temple stone chariot',
  },
  {
    filename: 'taj-mahal.jpg',
    candidates: [
      'File:Taj Mahal in India - Kristian Bertel.jpg',
      'File:Taj Mahal, Agra, India edit2.jpg',
    ],
    query: 'Taj Mahal Charbagh reflection Agra',
  },
  {
    filename: 'rani-ki-vav.jpg',
    candidates: [
      'File:Rani ki vav 02.jpg',
      'File:Rani ki Vav, Patan, Gujarat.jpg',
    ],
    query: 'Rani ki Vav stepwell Patan Gujarat',
  },
  {
    filename: 'swaraj-archive.jpg',
    candidates: [
      'File:Salt March.jpg',
      'File:Gandhi Salt March.jpg',
    ],
    query: 'Gandhi Dandi Salt March 1930',
  },
  {
    filename: 'republic-1947.jpg',
    candidates: [
      'File:Red Fort in Delhi 03-2016 img3.jpg',
      'File:Lal Qila, Red Fort, Delhi, India.jpg',
      'File:Constituent Assembly of India.jpg',
    ],
    query: 'Red Fort Delhi OR Constituent Assembly India',
  },
  {
    filename: 'isro-cosmos.jpg',
    candidates: [
      'File:Aryabhata Satellite.jpg',
      'File:Chandrayaan-3 Vikram lander model.jpg',
      'File:PSLV-C37 launch.jpg',
    ],
    query: 'ISRO PSLV launch OR Chandrayaan Vikram OR Aryabhata satellite',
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
    await sleep(350);
  }
}

main();
