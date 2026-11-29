// src/lib/radarService.ts
// Zero-API-key live precipitation radar tile loader using RainViewer public API
// with automatic fallback to Iowa Environmental Mesonet (US NEXRAD) tiles.

export interface RadarFrame {
  time: number; // Unix timestamp in seconds
  timeLabel: string;
  tileUrl: string;
}

export interface RadarDataset {
  provider: 'rainviewer' | 'nexrad';
  attribution: string;
  maxNativeZoom: number;
  latestFrame: RadarFrame;
  frames: RadarFrame[];
  fetchedAt: number;
}

const RAINVIEWER_MAPS_URL = 'https://api.rainviewer.com/public/weather-maps.json';
const NEXRAD_FALLBACK_TILE_URL =
  'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png';
const CACHE_TTL_MS = 60 * 1000;

let cachedDataset: RadarDataset | null = null;

interface RainViewerApiResponse {
  host?: string;
  radar?: {
    past?: Array<{
      time?: number;
      path?: string;
    }>;
  };
}

function formatRadarTimestamp(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  if (Number.isNaN(date.getTime())) return 'Live';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function createNexradFallbackDataset(): RadarDataset {
  const nowSec = Math.floor(Date.now() / 1000);
  const frame: RadarFrame = {
    time: nowSec,
    timeLabel: `${formatRadarTimestamp(nowSec)} (NEXRAD)`,
    tileUrl: NEXRAD_FALLBACK_TILE_URL,
  };
  return {
    provider: 'nexrad',
    attribution: 'Radar &copy; Iowa Environmental Mesonet (NEXRAD)',
    maxNativeZoom: 12,
    latestFrame: frame,
    frames: [frame],
    fetchedAt: Date.now(),
  };
}

/**
 * Fetches the latest RainViewer precipitation radar frame (plus recent ~60 min
 * past frames using Universal Blue + snow/rain differentiation), falling back
 * gracefully to Iowa State Mesonet's free US NEXRAD reflectivity tiles.
 */
export async function fetchLiveRadarDataset(forceRefresh = false): Promise<RadarDataset> {
  if (!forceRefresh && cachedDataset && Date.now() - cachedDataset.fetchedAt < CACHE_TTL_MS) {
    return cachedDataset;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(RAINVIEWER_MAPS_URL, {
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`RainViewer API returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as RainViewerApiResponse;
    const host = typeof data.host === 'string' ? data.host.replace(/\/$/, '') : '';
    const pastRaw = Array.isArray(data.radar?.past) ? data.radar.past : [];

    const validPast = pastRaw.filter(
      (entry): entry is { time: number; path: string } =>
        typeof entry?.time === 'number' &&
        typeof entry?.path === 'string' &&
        entry.path.length > 0
    );

    if (!host || validPast.length === 0) {
      throw new Error('RainViewer response missing radar frames');
    }

    // Keep the most recent 6 frames (~50–60 minutes of radar motion)
    const recentSlice = validPast.slice(-6);
    const frames: RadarFrame[] = recentSlice.map((frame) => ({
      time: frame.time,
      timeLabel: formatRadarTimestamp(frame.time),
      // Universal Blue color scheme (2) with smoothing (1) & snow differentiation (1)
      tileUrl: `${host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`,
    }));

    const latestFrame = frames[frames.length - 1];
    const dataset: RadarDataset = {
      provider: 'rainviewer',
      attribution: 'Radar &copy; RainViewer',
      maxNativeZoom: 7,
      latestFrame,
      frames,
      fetchedAt: Date.now(),
    };

    cachedDataset = dataset;
    return dataset;
  } catch {
    const fallback = createNexradFallbackDataset();
    cachedDataset = fallback;
    return fallback;
  }
}
