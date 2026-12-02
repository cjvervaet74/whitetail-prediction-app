// src/lib/standDefaults.ts
import type { StandProfile } from './huntEngine';
import {
  DEFAULT_COUNTY_ID,
  PRIVATE_CUSTOM_AREA_ID,
  formatCountyName,
  resolveStandLocation,
} from './michiganLands';

export const MAX_STANDS_PER_USER = 50;
export const MAX_WIND_DIRECTIONS_PER_STAND = 16;
export const MAX_STANDS_PAYLOAD_BYTES = 64 * 1024; // 64 KB cap per write

// Michigan + immediate Great Lakes border buffer
export const MICHIGAN_COORD_BOUNDS = {
  minLat: 41.0,
  maxLat: 49.0,
  minLon: -91.5,
  maxLon: -81.5,
} as const;

const SAFE_ID_REGEX = /^[a-zA-Z0-9_.:-]{1,64}$/;

export const DEFAULT_STANDS: StandProfile[] = [
  {
    id: 'pinckney-ridge',
    name: 'Pinckney Rec Area - Oak Ridge',
    countyId: 'livingston',
    areaId: 'pinckney-sra',
    locationLabel: 'Pinckney State Recreation Area',
    lat: 42.4167,
    lon: -83.9633,
    landType: 'public',
    safeWindDirections: [270, 315, 0], // W, NW, N
    badWindDirections: [90, 135, 180], // E, SE, S
  },
  {
    id: 'gregory-marsh-funnel',
    name: 'Gregory SGA - North Marsh Funnel',
    countyId: 'livingston',
    areaId: 'gregory-sga',
    locationLabel: 'Gregory State Game Area',
    lat: 42.4581,
    lon: -84.0844,
    landType: 'public',
    safeWindDirections: [225, 270, 315], // SW, W, NW
    badWindDirections: [45, 90, 135], // NE, E, SE
  },
  {
    id: 'howell-private-parcel',
    name: 'Howell Private Parcel',
    countyId: 'livingston',
    areaId: PRIVATE_CUSTOM_AREA_ID,
    locationLabel: 'Private Land • Howell, MI (48843)',
    lat: 42.6073,
    lon: -83.9294,
    landType: 'private',
    safeWindDirections: [180, 225, 270], // S, SW, W
    badWindDirections: [0, 45, 90], // N, NE, E
  },
];

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

export function isWithinMichiganBounds(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= MICHIGAN_COORD_BOUNDS.minLat &&
    lat <= MICHIGAN_COORD_BOUNDS.maxLat &&
    lon >= MICHIGAN_COORD_BOUNDS.minLon &&
    lon <= MICHIGAN_COORD_BOUNDS.maxLon
  );
}

function sanitizeWindDirections(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const clean: number[] = [];
  for (const item of raw) {
    if (typeof item !== 'number' || !Number.isFinite(item)) continue;
    const normalized = ((Math.round(item) % 360) + 360) % 360;
    if (!seen.has(normalized)) {
      seen.add(normalized);
      clean.push(normalized);
      if (clean.length >= MAX_WIND_DIRECTIONS_PER_STAND) break;
    }
  }
  return clean;
}

export function normalizeStand(raw: unknown): StandProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<StandProfile>;
  if (typeof candidate.id !== 'string') return null;
  if (typeof candidate.name !== 'string') return null;

  const cleanId = stripControlChars(candidate.id).slice(0, 64);
  const cleanName = stripControlChars(candidate.name).slice(0, 80);
  if (!cleanId || !cleanName) return null;

  const landType: 'public' | 'private' =
    candidate.landType === 'private' ? 'private' : 'public';

  const rawAreaId =
    typeof candidate.areaId === 'string' && candidate.areaId.trim()
      ? stripControlChars(candidate.areaId).slice(0, 64)
      : landType === 'private'
      ? PRIVATE_CUSTOM_AREA_ID
      : undefined;

  const rawCountyId =
    typeof candidate.countyId === 'string'
      ? stripControlChars(candidate.countyId).slice(0, 40)
      : DEFAULT_COUNTY_ID;

  const { county, area } = resolveStandLocation(
    rawCountyId,
    landType === 'private' ? PRIVATE_CUSTOM_AREA_ID : rawAreaId
  );

  const hasValidCoords =
    typeof candidate.lat === 'number' &&
    typeof candidate.lon === 'number' &&
    isWithinMichiganBounds(candidate.lat, candidate.lon);

  const lat = hasValidCoords
    ? Number(candidate.lat!.toFixed(6))
    : area?.lat ?? county.lat;
  const lon = hasValidCoords
    ? Number(candidate.lon!.toFixed(6))
    : area?.lon ?? county.lon;

  const fallbackLabel =
    landType === 'public' && area
      ? area.name
      : `Private Land • ${formatCountyName(county)}`;

  const cleanLabel =
    typeof candidate.locationLabel === 'string'
      ? stripControlChars(candidate.locationLabel).slice(0, 120)
      : '';

  return {
    id: cleanId,
    name: cleanName,
    countyId: county.id,
    areaId: landType === 'private' ? PRIVATE_CUSTOM_AREA_ID : area?.id ?? PRIVATE_CUSTOM_AREA_ID,
    locationLabel: cleanLabel || fallbackLabel,
    lat,
    lon,
    landType,
    safeWindDirections: sanitizeWindDirections(candidate.safeWindDirections),
    badWindDirections: sanitizeWindDirections(candidate.badWindDirections),
  };
}

export function sanitizeStandList(raw: unknown): StandProfile[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: StandProfile[] = [];
  for (const entry of raw) {
    if (result.length >= MAX_STANDS_PER_USER) break;
    const normalized = normalizeStand(entry);
    if (!normalized || seenIds.has(normalized.id)) continue;
    seenIds.add(normalized.id);
    result.push(normalized);
  }
  return result;
}

export type StandPayloadValidationResult =
  | { ok: true; stands: StandProfile[] }
  | { ok: false; error: string };

/**
 * Strict server-side validator for database write requests (`PUT /api/stands`).
 * Enforces the 50-stand per-user quota, Michigan coordinate bounds, string
 * length ceilings, and bounded deduplicated wind arrays.
 */
export function validateStandWritePayload(raw: unknown): StandPayloadValidationResult {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Stands payload must be an array.' };
  }

  if (raw.length === 0) {
    return { ok: false, error: 'At least one valid stand profile is required.' };
  }

  if (raw.length > MAX_STANDS_PER_USER) {
    return {
      ok: false,
      error: `Stand limit exceeded. You can save up to ${MAX_STANDS_PER_USER} stands per account.`,
    };
  }

  const seenIds = new Set<string>();
  const validated: StandProfile[] = [];

  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: `Invalid stand object at position ${i + 1}.` };
    }

    const candidate = entry as Record<string, unknown>;
    if (typeof candidate.id !== 'string' || !SAFE_ID_REGEX.test(candidate.id.trim())) {
      return {
        ok: false,
        error: `Stand #${i + 1} has an invalid ID (1–64 safe characters required).`,
      };
    }

    if (typeof candidate.name !== 'string') {
      return { ok: false, error: `Stand #${i + 1} must include a name.` };
    }
    const cleanName = stripControlChars(candidate.name);
    if (cleanName.length < 1 || cleanName.length > 80) {
      return {
        ok: false,
        error: `Stand #${i + 1} name must be between 1 and 80 characters.`,
      };
    }

    if (
      typeof candidate.locationLabel === 'string' &&
      stripControlChars(candidate.locationLabel).length > 120
    ) {
      return {
        ok: false,
        error: `Stand "${cleanName}" location label exceeds 120 characters.`,
      };
    }

    if (
      typeof candidate.countyId === 'string' &&
      stripControlChars(candidate.countyId).length > 40
    ) {
      return {
        ok: false,
        error: `Stand "${cleanName}" county identifier exceeds maximum length.`,
      };
    }

    if (
      typeof candidate.areaId === 'string' &&
      stripControlChars(candidate.areaId).length > 64
    ) {
      return {
        ok: false,
        error: `Stand "${cleanName}" area identifier exceeds maximum length.`,
      };
    }

    if (
      typeof candidate.lat !== 'number' ||
      typeof candidate.lon !== 'number' ||
      !isWithinMichiganBounds(candidate.lat, candidate.lon)
    ) {
      return {
        ok: false,
        error: `Stand "${cleanName}" coordinates must be within Michigan bounds (${MICHIGAN_COORD_BOUNDS.minLat}–${MICHIGAN_COORD_BOUNDS.maxLat}°N, ${MICHIGAN_COORD_BOUNDS.minLon}–${MICHIGAN_COORD_BOUNDS.maxLon}°W).`,
      };
    }

    if (
      Array.isArray(candidate.safeWindDirections) &&
      candidate.safeWindDirections.length > MAX_WIND_DIRECTIONS_PER_STAND
    ) {
      return {
        ok: false,
        error: `Stand "${cleanName}" exceeds the maximum number of safe wind directions.`,
      };
    }

    if (
      Array.isArray(candidate.badWindDirections) &&
      candidate.badWindDirections.length > MAX_WIND_DIRECTIONS_PER_STAND
    ) {
      return {
        ok: false,
        error: `Stand "${cleanName}" exceeds the maximum number of bad wind directions.`,
      };
    }

    const normalized = normalizeStand(candidate);
    if (!normalized) {
      return { ok: false, error: `Stand #${i + 1} failed validation.` };
    }
    if (seenIds.has(normalized.id)) {
      continue;
    }
    seenIds.add(normalized.id);
    validated.push(normalized);
  }

  if (validated.length === 0) {
    return { ok: false, error: 'At least one valid stand profile is required.' };
  }

  return { ok: true, stands: validated };
}
