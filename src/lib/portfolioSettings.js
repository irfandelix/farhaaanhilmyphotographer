import { PORTFOLIO_WORKS, STORY_DATA, STUDIO_PROFILE } from '../data/portfolioData.js';

const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,128}$/;
const LAYOUT_PATTERN = ['wide', 'tall', 'tall', 'wide', 'standard', 'standard'];

export const MAX_WORKS_IG_POSTS = 6;

export const DEFAULT_HERO_SLIDE_STYLE = {
  fit: 'cover', // 'cover' | 'contain'
  posY: 50, // 0..100
  zoom: 100, // 100..150
  time: '', // empty hides clock; defaults provided per side when unset
  caption: '',
};

export const DEFAULT_WORKS_STYLE = {
  aspect: 'auto', // 'auto' | '4:5' | '2:3' | 'original'
  focus: 'top', // 'top' | 'center' | 'bottom'
};

export const DEFAULT_PORTFOLIO_SETTINGS = {
  heroSlidesFolder: '',
  heroLeftStyle: { ...DEFAULT_HERO_SLIDE_STYLE, time: STUDIO_PROFILE.heroReveal.time },
  heroRightStyle: { ...DEFAULT_HERO_SLIDE_STYLE, time: PORTFOLIO_WORKS[0].time },
  worksFolders: {
    Wedding: '',
    Prewedding: '',
    Graduation: '',
    Studio: '',
  },
  worksStyle: { ...DEFAULT_WORKS_STYLE },
  filmRollFolder: '',
  instagramReels: [],
};

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function normalizeHeroSlideStyle(raw, defaultTime = '') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const fit = src.fit === 'contain' ? 'contain' : 'cover';
  const posY = clampInt(src.posY, 0, 100, DEFAULT_HERO_SLIDE_STYLE.posY);
  const zoom = clampInt(src.zoom, 100, 150, DEFAULT_HERO_SLIDE_STYLE.zoom);
  const time = src.time === undefined ? defaultTime : String(src.time).trim().slice(0, 24);
  const caption = String(src.caption || '').trim().slice(0, 80);
  return { fit, posY, zoom, time, caption };
}

export function normalizeWorksStyle(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const allowedAspects = new Set(['auto', '4:5', '2:3', 'original']);
  const allowedFocus = new Set(['top', 'center', 'bottom']);
  return {
    aspect: allowedAspects.has(src.aspect) ? src.aspect : DEFAULT_WORKS_STYLE.aspect,
    focus: allowedFocus.has(src.focus) ? src.focus : DEFAULT_WORKS_STYLE.focus,
  };
}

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
      kind,
      watchUrl: `https://www.instagram.com/${kind}/${code}/`,
      embedUrl: `https://www.instagram.com/${kind}/${code}/embed/`,
    };
  } catch {
    return null;
  }
}

export function parseWorkCategoryLines(rawValue) {
  const lines = String(rawValue || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const driveFolderIds = [];
  const instagramPosts = [];
  const invalidLines = [];
  const seenFolders = new Set();
  const seenCodes = new Set();

  for (const line of lines) {
    const folderId = extractDriveFolderId(line);
    if (folderId) {
      if (!seenFolders.has(folderId)) {
        seenFolders.add(folderId);
        driveFolderIds.push(folderId);
      }
      continue;
    }

    const ig = extractInstagramReel(line);
    if (ig) {
      if (!seenCodes.has(ig.code)) {
        seenCodes.add(ig.code);
        instagramPosts.push(ig);
      }
      continue;
    }

    invalidLines.push(line);
  }

  return { driveFolderIds, instagramPosts, invalidLines };
}

function normalizeWorkLinesText(rawValue) {
  const lines = String(rawValue || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.join('\n');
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
    heroLeftStyle: normalizeHeroSlideStyle(src.heroLeftStyle, STUDIO_PROFILE.heroReveal.time),
    heroRightStyle: normalizeHeroSlideStyle(src.heroRightStyle, PORTFOLIO_WORKS[0].time),
    worksFolders: {
      Wedding: normalizeWorkLinesText(rawWorks.Wedding),
      Prewedding: normalizeWorkLinesText(rawWorks.Prewedding),
      Graduation: normalizeWorkLinesText(rawWorks.Graduation),
      Studio: normalizeWorkLinesText(rawWorks.Studio),
    },
    worksStyle: normalizeWorksStyle(src.worksStyle),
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

  const categories = ['Wedding', 'Prewedding', 'Graduation', 'Studio'];
  const parsedWorksByCat = Object.fromEntries(
    categories.map((cat) => [cat, parseWorkCategoryLines(cfg.worksFolders[cat])])
  );

  // Collect all unique Drive folders across categories to fetch in parallel
  const [heroFiles, filmFiles, ...categoryDriveResults] = await Promise.all([
    fetchDriveFolderImages(cfg.heroSlidesFolder, 4),
    fetchDriveFolderImages(cfg.filmRollFolder, 10),
    ...categories.map(async (cat) => {
      const folderIds = parsedWorksByCat[cat].driveFolderIds;
      if (folderIds.length === 0) return [];
      const lists = await Promise.all(
        folderIds.map((fid) => fetchDriveFolderImages(fid, 12))
      );
      return lists.flat().slice(0, 16);
    }),
  ]);

  // Build Hero Left & Right slides (strictly from Google Drive Hero folder, or fallback)
  const heroLeft = heroFiles[0]
    ? {
        id: `hero-drive-${heroFiles[0].id}`,
        src: driveCdnImageUrl(heroFiles[0].id, 1800),
        alt: cfg.heroLeftStyle.caption || cleanTitleFromFilename(heroFiles[0].name, STUDIO_PROFILE.heroReveal.alt),
        tag: 'FEATURED · DRIVE',
        time: cfg.heroLeftStyle.time,
        caption: cfg.heroLeftStyle.caption || cleanTitleFromFilename(heroFiles[0].name, STUDIO_PROFILE.heroReveal.caption),
        category: 'FEATURED',
        moodClass: 'pf-hero-mood-left',
        style: cfg.heroLeftStyle,
      }
    : {
        id: 'hero-left',
        src: STUDIO_PROFILE.heroReveal.src,
        alt: STUDIO_PROFILE.heroReveal.alt,
        tag: 'SAMPLE · SLIDE 01 (16:9)',
        time: cfg.heroLeftStyle.time,
        caption: cfg.heroLeftStyle.caption || STUDIO_PROFILE.heroReveal.caption,
        category: 'FEATURED',
        moodClass: 'pf-hero-mood-left',
        style: cfg.heroLeftStyle,
      };

  const heroRight = heroFiles[1]
    ? {
        id: `hero-drive-${heroFiles[1].id}`,
        src: driveCdnImageUrl(heroFiles[1].id, 1800),
        alt: cfg.heroRightStyle.caption || cleanTitleFromFilename(heroFiles[1].name, PORTFOLIO_WORKS[0].title),
        tag: 'HIGHLIGHT · DRIVE',
        time: cfg.heroRightStyle.time,
        caption: cfg.heroRightStyle.caption || cleanTitleFromFilename(heroFiles[1].name, PORTFOLIO_WORKS[0].title),
        category: 'HIGHLIGHT',
        moodClass: 'pf-hero-mood-right',
        style: cfg.heroRightStyle,
      }
    : {
        id: 'hero-right',
        src: PORTFOLIO_WORKS[0].src,
        alt: PORTFOLIO_WORKS[0].title,
        tag: 'SAMPLE · SLIDE 03 (16:9)',
        time: cfg.heroRightStyle.time,
        caption: cfg.heroRightStyle.caption || `${PORTFOLIO_WORKS[0].title} · ${PORTFOLIO_WORKS[0].location}`,
        category: PORTFOLIO_WORKS[0].category.toUpperCase(),
        moodClass: 'pf-hero-mood-right',
        style: cfg.heroRightStyle,
      };

  // Build Works list (Google Drive folders + capped Instagram post embeds)
  const liveWorks = [];
  let workCounter = 0;
  let igWorksCount = 0;

  categories.forEach((category, catIdx) => {
    const driveFiles = categoryDriveResults[catIdx] || [];
    driveFiles.forEach((file, idx) => {
      liveWorks.push({
        id: `drive-${category.toLowerCase()}-${file.id}`,
        source: 'drive',
        title: cleanTitleFromFilename(file.name, `${category} Session ${idx + 1}`),
        category,
        location: STUDIO_PROFILE.location,
        time: `${String((7 + workCounter * 2) % 24).padStart(2, '0')}.00`,
        layout: inferLayout(file, workCounter),
        src: driveCdnImageUrl(file.id, 1400),
      });
      workCounter += 1;
    });

    const igPosts = parsedWorksByCat[category].instagramPosts || [];
    igPosts.forEach((ig, idx) => {
      if (igWorksCount >= MAX_WORKS_IG_POSTS) return;
      liveWorks.push({
        id: `ig-${category.toLowerCase()}-${ig.code}`,
        source: 'instagram',
        title: `${category} Highlight ${String(idx + 1).padStart(2, '0')}`,
        category,
        location: STUDIO_PROFILE.instagramHandle,
        time: `${String((9 + workCounter * 2) % 24).padStart(2, '0')}.00`,
        layout: 'tall',
        src: '',
        embedUrl: ig.embedUrl,
        watchUrl: ig.watchUrl,
      });
      workCounter += 1;
      igWorksCount += 1;
    });
  });

  const works = liveWorks.length > 0 ? liveWorks : PORTFOLIO_WORKS;

  // Build 35mm Film Strip frames (strictly Google Drive)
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
    worksStyle: cfg.worksStyle,
    filmFrames,
    instagramReels,
  };
}
