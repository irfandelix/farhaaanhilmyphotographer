import { PORTFOLIO_WORKS, STORY_DATA, STUDIO_PROFILE } from '../data/portfolioData.js';

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,128}$/;
const LAYOUT_PATTERN = ['wide', 'tall', 'tall', 'wide', 'standard', 'standard'];

export const DEFAULT_PORTFOLIO_SETTINGS = {
  heroSlidesFolder: '',
  worksFolders: {
    Wedding: '',
    Prewedding: '',
    Graduation: '',
    Studio: '',
  },
  filmRollFolder: '',
  instagramReels: [],
};

export function extractDriveFolderId(rawInput) {
  const input = String(rawInput || '').trim();
  if (!input) return '';
  if (DRIVE_ID_REGEX.test(input)) return input;

  try {
    const parsed = new URL(input);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'drive.google.com' && host !== 'docs.google.com') return '';

    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{10,128})/);
    if (folderMatch) return folderMatch[1];

    const idParam = parsed.searchParams.get('id');
    if (idParam && DRIVE_ID_REGEX.test(idParam)) return idParam;
  } catch {
    return '';
  }

  return '';
}

export function extractInstagramReel(rawUrl) {
  const input = String(rawUrl || '').trim();
  if (!input) return null;

  try {
    const withProto = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

    const host = parsed.hostname.toLowerCase();
    if (host !== 'instagram.com' && host !== 'www.instagram.com' && host !== 'm.instagram.com' && host !== 'instagr.am') {
      return null;
    }

    const match = parsed.pathname.match(/\/(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,40})/);
    if (!match) return null;

    const kind = match[1] === 'reels' ? 'reel' : match[1];
    const code = match[2];
    return {
      code,
      watchUrl: `https://www.instagram.com/${kind}/${code}/`,
      embedUrl: `https://www.instagram.com/${kind}/${code}/embed/`,
    };
  } catch {
    return null;
  }
}

export function normalizePortfolioSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawWorks = src.worksFolders && typeof src.worksFolders === 'object' ? src.worksFolders : {};

  const reelsInput = Array.isArray(src.instagramReels)
    ? src.instagramReels
    : typeof src.instagramReels === 'string'
      ? src.instagramReels.split(/\r?\n/)
      : [];

  const seenCodes = new Set();
  const instagramReels = [];
  for (const item of reelsInput) {
    const parsed = extractInstagramReel(item);
    if (parsed && !seenCodes.has(parsed.code)) {
      seenCodes.add(parsed.code);
      instagramReels.push(parsed.watchUrl);
    }
  }

  return {
    heroSlidesFolder: String(src.heroSlidesFolder || '').trim(),
    worksFolders: {
      Wedding: String(rawWorks.Wedding || '').trim(),
      Prewedding: String(rawWorks.Prewedding || '').trim(),
      Graduation: String(rawWorks.Graduation || '').trim(),
      Studio: String(rawWorks.Studio || '').trim(),
    },
    filmRollFolder: String(src.filmRollFolder || '').trim(),
    instagramReels: instagramReels.slice(0, 12),
  };
}

export function driveCdnImageUrl(fileId, width = 1400) {
  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w${width}`;
}

function cleanTitleFromFilename(filename, fallback) {
  const stripped = String(filename || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped || fallback;
}

async function fetchDriveFolderImages(folderInput, limit = 16) {
  const folderId = extractDriveFolderId(folderInput);
  if (!folderId) return [];

  const apiKey = process.env.GDRIVE_API_KEY || process.env.NEXT_PUBLIC_GDRIVE_API_KEY || '';
  if (!apiKey) return [];

  const query = `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=name&fields=files(id,name,imageMediaMetadata)&pageSize=${limit}&key=${encodeURIComponent(apiKey)}`;

  try {
    // 5-minute server cache keeps "/" fast and avoids exhausting Drive API quotas
    const res = await fetch(url, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data?.files)) return [];
    return data.files.slice(0, limit);
  } catch {
    return [];
  }
}

function inferLayout(file, index) {
  const w = Number(file?.imageMediaMetadata?.width || 0);
  const h = Number(file?.imageMediaMetadata?.height || 0);
  if (w > 0 && h > 0) {
    if (h > w * 1.05) return 'tall';
    if (w > h * 1.35) return 'wide';
    return 'standard';
  }
  return LAYOUT_PATTERN[index % LAYOUT_PATTERN.length];
}

export async function loadLivePortfolioData(rawPortfolioSettings) {
  const cfg = normalizePortfolioSettings(rawPortfolioSettings);

  const [heroFiles, weddingFiles, preweddingFiles, graduationFiles, studioFiles, filmFiles] =
    await Promise.all([
      fetchDriveFolderImages(cfg.heroSlidesFolder, 4),
      fetchDriveFolderImages(cfg.worksFolders.Wedding, 12),
      fetchDriveFolderImages(cfg.worksFolders.Prewedding, 12),
      fetchDriveFolderImages(cfg.worksFolders.Graduation, 12),
      fetchDriveFolderImages(cfg.worksFolders.Studio, 12),
      fetchDriveFolderImages(cfg.filmRollFolder, 10),
    ]);

  // Build Hero Left & Right slides (from Hero Slides folder, or fallback to defaults)
  const heroLeft = heroFiles[0]
    ? {
        id: `hero-drive-${heroFiles[0].id}`,
        src: driveCdnImageUrl(heroFiles[0].id, 1800),
        alt: cleanTitleFromFilename(heroFiles[0].name, STUDIO_PROFILE.heroReveal.alt),
        tag: 'FEATURED · DRIVE',
        time: STUDIO_PROFILE.heroReveal.time,
        caption: cleanTitleFromFilename(heroFiles[0].name, STUDIO_PROFILE.heroReveal.caption),
        category: 'FEATURED',
        moodClass: 'pf-hero-mood-left',
      }
    : {
        id: 'hero-left',
        src: STUDIO_PROFILE.heroReveal.src,
        alt: STUDIO_PROFILE.heroReveal.alt,
        tag: 'SAMPLE · SLIDE 01 (16:9)',
        time: STUDIO_PROFILE.heroReveal.time,
        caption: STUDIO_PROFILE.heroReveal.caption,
        category: 'FEATURED',
        moodClass: 'pf-hero-mood-left',
      };

  const heroRight = heroFiles[1]
    ? {
        id: `hero-drive-${heroFiles[1].id}`,
        src: driveCdnImageUrl(heroFiles[1].id, 1800),
        alt: cleanTitleFromFilename(heroFiles[1].name, PORTFOLIO_WORKS[0].title),
        tag: 'HIGHLIGHT · DRIVE',
        time: PORTFOLIO_WORKS[0].time,
        caption: cleanTitleFromFilename(heroFiles[1].name, PORTFOLIO_WORKS[0].title),
        category: 'HIGHLIGHT',
        moodClass: 'pf-hero-mood-right',
      }
    : {
        id: 'hero-right',
        src: PORTFOLIO_WORKS[0].src,
        alt: PORTFOLIO_WORKS[0].title,
        tag: 'SAMPLE · SLIDE 03 (16:9)',
        time: PORTFOLIO_WORKS[0].time,
        caption: `${PORTFOLIO_WORKS[0].title} · ${PORTFOLIO_WORKS[0].location}`,
        category: PORTFOLIO_WORKS[0].category.toUpperCase(),
        moodClass: 'pf-hero-mood-right',
      };

  // Build Works list (use live Drive folders if any category has files; otherwise keep sample frames)
  const categoryBuckets = [
    ['Wedding', weddingFiles],
    ['Prewedding', preweddingFiles],
    ['Graduation', graduationFiles],
    ['Studio', studioFiles],
  ];

  const liveWorks = [];
  let workCounter = 0;
  for (const [category, files] of categoryBuckets) {
    files.forEach((file, idx) => {
      liveWorks.push({
        id: `drive-${category.toLowerCase()}-${file.id}`,
        title: cleanTitleFromFilename(file.name, `${category} Session ${idx + 1}`),
        category,
        location: STUDIO_PROFILE.location,
        time: `${String((7 + (workCounter * 2)) % 24).padStart(2, '0')}.00`,
        layout: inferLayout(file, workCounter),
        src: driveCdnImageUrl(file.id, 1400),
      });
      workCounter += 1;
    });
  }

  const works = liveWorks.length > 0 ? liveWorks : PORTFOLIO_WORKS;

  // Build 35mm Film Strip frames
  const filmFrames =
    filmFiles.length > 0
      ? filmFiles.map((file, idx) => ({
          id: `film-drive-${file.id}`,
          code: `${String(idx + 1).padStart(2, '0')}A`,
          caption: cleanTitleFromFilename(file.name, `Frame ${idx + 1}`),
          src: driveCdnImageUrl(file.id, 900),
        }))
      : STORY_DATA.filmFrames;

  // Build validated Instagram Reels embed list
  const instagramReels = cfg.instagramReels
    .map((url) => extractInstagramReel(url))
    .filter(Boolean);

  return {
    heroLeft,
    heroRight,
    works,
    filmFrames,
    instagramReels,
  };
}
