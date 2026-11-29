// src/lib/standStorage.ts
'use client';

import { useSyncExternalStore } from 'react';
import { StandProfile } from './huntEngine';
import { DEFAULT_STANDS, normalizeStand } from './standDefaults';

export { DEFAULT_STANDS };

const STANDS_STORAGE_KEY = 'whitetail-app:stands:v1';
const SELECTED_STAND_STORAGE_KEY = 'whitetail-app:selected-stand:v1';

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
