// src/lib/standStorage.ts
'use client';

import { useSyncExternalStore } from 'react';
import { StandProfile } from './huntEngine';
import {
  DEFAULT_COUNTY_ID,
  PRIVATE_CUSTOM_AREA_ID,
  formatCountyName,
  resolveStandLocation,
} from './michiganLands';

const STANDS_STORAGE_KEY = 'whitetail-app:stands:v1';
const SELECTED_STAND_STORAGE_KEY = 'whitetail-app:selected-stand:v1';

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

type Listener = () => void;
const listeners = new Set<Listener>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STANDS_STORAGE_KEY || event.key === SELECTED_STAND_STORAGE_KEY) {
      cachedStandsRaw = undefined;
      cachedSelectedRaw = undefined;
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function normalizeStand(raw: unknown): StandProfile | null {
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
      ? candidate.locationLabel.trim()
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
    id: candidate.id,
    name: candidate.name.trim(),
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

let cachedStandsRaw: string | null | undefined = undefined;
let cachedStands: StandProfile[] = DEFAULT_STANDS;

function getStandsSnapshot(): StandProfile[] {
  if (typeof window === 'undefined') return DEFAULT_STANDS;
  try {
    const raw = window.localStorage.getItem(STANDS_STORAGE_KEY);
    if (raw === cachedStandsRaw) return cachedStands;
    cachedStandsRaw = raw;
    if (!raw) {
      cachedStands = DEFAULT_STANDS;
      return cachedStands;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedStands = DEFAULT_STANDS;
      return cachedStands;
    }
    const valid = parsed.map(normalizeStand).filter((s): s is StandProfile => s !== null);
    cachedStands = valid.length > 0 ? valid : DEFAULT_STANDS;
    return cachedStands;
  } catch {
    cachedStands = DEFAULT_STANDS;
    return cachedStands;
  }
}

function getStandsServerSnapshot(): StandProfile[] {
  return DEFAULT_STANDS;
}

let cachedSelectedRaw: string | null | undefined = undefined;
let cachedSelectedId: string = DEFAULT_STANDS[0].id;

function getSelectedStandIdSnapshot(): string {
  if (typeof window === 'undefined') return DEFAULT_STANDS[0].id;
  try {
    const raw = window.localStorage.getItem(SELECTED_STAND_STORAGE_KEY);
    if (raw === cachedSelectedRaw) return cachedSelectedId;
    cachedSelectedRaw = raw;
    cachedSelectedId = raw && raw.trim() ? raw : DEFAULT_STANDS[0].id;
    return cachedSelectedId;
  } catch {
    cachedSelectedId = DEFAULT_STANDS[0].id;
    return cachedSelectedId;
  }
}

function getSelectedStandIdServerSnapshot(): string {
  return DEFAULT_STANDS[0].id;
}

export function saveStands(stands: StandProfile[]): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(stands);
  try {
    window.localStorage.setItem(STANDS_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
  cachedStandsRaw = serialized;
  cachedStands = stands;
  emitChange();
}

export function saveSelectedStandId(standId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SELECTED_STAND_STORAGE_KEY, standId);
  } catch {
    // Ignore storage quota errors
  }
  cachedSelectedRaw = standId;
  cachedSelectedId = standId;
  emitChange();
}

export function resetDefaultStands(): void {
  saveStands(DEFAULT_STANDS);
  saveSelectedStandId(DEFAULT_STANDS[0].id);
}

export function usePersistedStands(): {
  stands: StandProfile[];
  selectedStandId: string;
  setStands: (stands: StandProfile[]) => void;
  setSelectedStandId: (standId: string) => void;
} {
  const stands = useSyncExternalStore(subscribe, getStandsSnapshot, getStandsServerSnapshot);
  const selectedStandId = useSyncExternalStore(
    subscribe,
    getSelectedStandIdSnapshot,
    getSelectedStandIdServerSnapshot
  );

  return {
    stands,
    selectedStandId,
    setStands: saveStands,
    setSelectedStandId: saveSelectedStandId,
  };
}
