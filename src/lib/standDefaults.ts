// src/lib/standDefaults.ts
import type { StandProfile } from './huntEngine';
import {
  DEFAULT_COUNTY_ID,
  PRIVATE_CUSTOM_AREA_ID,
  formatCountyName,
  resolveStandLocation,
} from './michiganLands';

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

export function normalizeStand(raw: unknown): StandProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<StandProfile>;
  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;
  if (typeof candidate.name !== 'string' || !candidate.name.trim()) return null;

  const landType: 'public' | 'private' =
    candidate.landType === 'private' ? 'private' : 'public';

  const rawAreaId =
    typeof candidate.areaId === 'string' && candidate.areaId.trim()
      ? candidate.areaId
      : landType === 'private'
      ? PRIVATE_CUSTOM_AREA_ID
      : undefined;

  const { county, area } = resolveStandLocation(
    typeof candidate.countyId === 'string' ? candidate.countyId : DEFAULT_COUNTY_ID,
    landType === 'private' ? PRIVATE_CUSTOM_AREA_ID : rawAreaId
  );

  const lat =
    typeof candidate.lat === 'number' && Number.isFinite(candidate.lat)
      ? candidate.lat
      : area?.lat ?? county.lat;
  const lon =
    typeof candidate.lon === 'number' && Number.isFinite(candidate.lon)
      ? candidate.lon
      : area?.lon ?? county.lon;

  const fallbackLabel =
    landType === 'public' && area
      ? area.name
      : `Private Land • ${formatCountyName(county)}`;

  const locationLabel =
    typeof candidate.locationLabel === 'string' && candidate.locationLabel.trim()
      ? candidate.locationLabel.trim().slice(0, 120)
      : fallbackLabel;

  const safeWindDirections = Array.isArray(candidate.safeWindDirections)
    ? candidate.safeWindDirections.filter(
        (d): d is number => typeof d === 'number' && Number.isFinite(d)
      )
    : [];
  const badWindDirections = Array.isArray(candidate.badWindDirections)
    ? candidate.badWindDirections.filter(
        (d): d is number => typeof d === 'number' && Number.isFinite(d)
      )
    : [];

  return {
    id: candidate.id.trim().slice(0, 64),
    name: candidate.name.trim().slice(0, 80),
    countyId: county.id,
    areaId: landType === 'private' ? PRIVATE_CUSTOM_AREA_ID : area?.id ?? PRIVATE_CUSTOM_AREA_ID,
    locationLabel,
    lat,
    lon,
    landType,
    safeWindDirections,
    badWindDirections,
  };
}

export function sanitizeStandList(raw: unknown): StandProfile[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 100)
    .map(normalizeStand)
    .filter((s): s is StandProfile => s !== null);
}
