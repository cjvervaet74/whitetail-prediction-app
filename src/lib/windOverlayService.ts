// src/lib/windOverlayService.ts
// Zero-API-key Open-Meteo batch wind grid loader for the interactive Hunt Map.
import { degreesToCardinal } from './huntEngine';
import type { MapViewportBounds } from './mapForecastService';

export interface WindVectorPoint {
  lat: number;
  lon: number;
  /** Meteorological wind direction in degrees (where wind blows FROM, 0–359) */
  fromDeg: number;
  /** Downwind travel direction in degrees (where arrows & scent drift point TOWARD) */
  toDeg: number;
  speedMph: number;
  gustMph: number;
  cardinal: string;
}

interface CachedWindSlot {
  fetchedAt: number;
  fromDeg: number;
  toDeg: number;
  speedMph: number;
  gustMph: number;
  cardinal: string;
}

interface OpenMeteoWindHourly {
  time: string[];
  wind_speed_10m: number[];
  wind_direction_10m: number[];
  wind_gusts_10m?: number[];
}

const WIND_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const windSlotCache = new Map<string, CachedWindSlot>();

function snapCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

function makeCacheKey(
  snapLat: number,
  snapLon: number,
  dateStr: string,
  period: 'Morning' | 'Evening'
): string {
  return `${snapLat.toFixed(1)},${snapLon.toFixed(1)},${dateStr},${period}`;
}

function formatDateStr(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Detroit' });
}

interface GridPoint {
  displayLat: number;
  displayLon: number;
  snapLat: number;
  snapLon: number;
}

/**
 * Generates an evenly spaced 4x4 (16-point) coordinate grid inside the active
 * viewport with a small inset margin, snapping query/cache coordinates to 0.1°
 * so minor pans hit the in-memory cache without extra network requests.
 */
function buildViewportGrid(bounds: MapViewportBounds): GridPoint[] {
  const latSpan = Math.max(0.02, bounds.north - bounds.south);
  const lonSpan = Math.max(0.02, bounds.east - bounds.west);
  const padLat = latSpan * 0.12;
  const padLon = lonSpan * 0.12;

  const minLat = bounds.south + padLat;
  const maxLat = bounds.north - padLat;
  const minLon = bounds.west + padLon;
  const maxLon = bounds.east - padLon;

  const rows = 4;
  const cols = 4;
  const grid: GridPoint[] = [];

  for (let r = 0; r < rows; r++) {
    const latFrac = r / (rows - 1);
    const displayLat = minLat + (maxLat - minLat) * latFrac;
    for (let c = 0; c < cols; c++) {
      const lonFrac = c / (cols - 1);
      const displayLon = minLon + (maxLon - minLon) * lonFrac;
      grid.push({
        displayLat,
        displayLon,
        snapLat: snapCoord(displayLat),
        snapLon: snapCoord(displayLon),
      });
    }
  }

  return grid;
}

function populateCacheFromHourly(
  snapLat: number,
  snapLon: number,
  hourly: OpenMeteoWindHourly,
  fetchedAt: number
): void {
  const times = hourly.time ?? [];
  const speeds = hourly.wind_speed_10m ?? [];
  const dirs = hourly.wind_direction_10m ?? [];
  const gusts = hourly.wind_gusts_10m ?? [];

  for (let i = 0; i < times.length; i++) {
    const stamp = times[i];
    if (!stamp) continue;
    const isMorning = stamp.endsWith('T08:00');
    const isEvening = stamp.endsWith('T17:00');
    if (!isMorning && !isEvening) continue;

    const dateStr = stamp.split('T')[0];
    const period: 'Morning' | 'Evening' = isMorning ? 'Morning' : 'Evening';
    const rawDir = Number.isFinite(dirs[i]) ? dirs[i] : 270;
    const fromDeg = ((Math.round(rawDir) % 360) + 360) % 360;
    const toDeg = (fromDeg + 180) % 360;
    const speedMph = Math.round(Number.isFinite(speeds[i]) ? speeds[i] : 0);
    const gustMph = Math.round(Number.isFinite(gusts[i]) ? gusts[i] : speedMph);

    windSlotCache.set(makeCacheKey(snapLat, snapLon, dateStr, period), {
      fetchedAt,
      fromDeg,
      toDeg,
      speedMph,
      gustMph,
      cardinal: degreesToCardinal(fromDeg),
    });
  }
}

export async function fetchViewportWindVectors(params: {
  bounds: MapViewportBounds;
  targetDate: Date;
  targetPeriod: 'Morning' | 'Evening';
}): Promise<WindVectorPoint[]> {
  const { bounds, targetDate, targetPeriod } = params;
  const dateStr = formatDateStr(targetDate);
  const grid = buildViewportGrid(bounds);
  const now = Date.now();

  const missingCoords = new Map<string, { snapLat: number; snapLon: number }>();
  for (const pt of grid) {
    const slotKey = makeCacheKey(pt.snapLat, pt.snapLon, dateStr, targetPeriod);
    const cached = windSlotCache.get(slotKey);
    if (!cached || now - cached.fetchedAt > WIND_CACHE_TTL_MS) {
      const coordKey = `${pt.snapLat.toFixed(1)},${pt.snapLon.toFixed(1)}`;
      if (!missingCoords.has(coordKey)) {
        missingCoords.set(coordKey, { snapLat: pt.snapLat, snapLon: pt.snapLon });
      }
    }
  }

  if (missingCoords.size > 0) {
    const coordList = Array.from(missingCoords.values());
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set(
      'latitude',
      coordList.map((pt) => pt.snapLat.toFixed(2)).join(',')
    );
    url.searchParams.set(
      'longitude',
      coordList.map((pt) => pt.snapLon.toFixed(2)).join(',')
    );
    url.searchParams.set('hourly', 'wind_speed_10m,wind_direction_10m,wind_gusts_10m');
    url.searchParams.set('wind_speed_unit', 'mph');
    url.searchParams.set('timezone', 'America/Detroit');
    url.searchParams.set('forecast_days', '10');

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error(`Open-Meteo wind grid request failed (${res.status})`);
    }

    const rawJson: unknown = await res.json();
    const results = (Array.isArray(rawJson) ? rawJson : [rawJson]) as Array<{
      hourly?: OpenMeteoWindHourly;
    }>;

    const fetchedAt = Date.now();
    coordList.forEach((pt, idx) => {
      const hourly = results[idx]?.hourly;
      if (hourly) {
        populateCacheFromHourly(pt.snapLat, pt.snapLon, hourly, fetchedAt);
      }
    });
  }

  const vectors: WindVectorPoint[] = [];
  for (const pt of grid) {
    const slotKey = makeCacheKey(pt.snapLat, pt.snapLon, dateStr, targetPeriod);
    const slot = windSlotCache.get(slotKey);
    if (!slot) continue;

    vectors.push({
      lat: pt.displayLat,
      lon: pt.displayLon,
      fromDeg: slot.fromDeg,
      toDeg: slot.toDeg,
      speedMph: slot.speedMph,
      gustMph: slot.gustMph,
      cardinal: slot.cardinal,
    });
  }

  return vectors;
}
