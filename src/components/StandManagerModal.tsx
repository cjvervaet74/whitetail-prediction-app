// src/components/StandManagerModal.tsx
'use client';

import React, { useState } from 'react';
import {
  X,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  Compass,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  Search,
  Trees,
  Home,
  Loader2,
} from 'lucide-react';
import { LandType, StandProfile, degreesToCardinal } from '@/lib/huntEngine';
import {
  AreaCategory,
  DEFAULT_COUNTY_ID,
  MICHIGAN_COUNTIES,
  PRIVATE_CUSTOM_AREA_ID,
  formatCountyName,
  getCountyById,
  getPublicLandsForCounty,
  resolveStandLocation,
} from '@/lib/michiganLands';
import { MichiganGeocodeResult, searchMichiganLocations } from '@/lib/geocodingService';

const COMPASS_POINTS: Array<{ label: string; deg: number }> = [
  { label: 'N', deg: 0 },
  { label: 'NE', deg: 45 },
  { label: 'E', deg: 90 },
  { label: 'SE', deg: 135 },
  { label: 'S', deg: 180 },
  { label: 'SW', deg: 225 },
  { label: 'W', deg: 270 },
  { label: 'NW', deg: 315 },
];

function getShortCategoryLabel(category: AreaCategory): string {
  switch (category) {
    case 'State Recreation Area':
      return 'State Rec Area';
    case 'State Game Area':
      return 'State Game Area';
    case 'State Park':
      return 'State Park';
    case 'State/National Forest':
      return 'State/Natl Forest';
  }
}

function getCategoryBadgeClass(category: AreaCategory): string {
  switch (category) {
    case 'State Game Area':
      return 'bg-emerald-950/80 text-emerald-300 border-emerald-700/70';
    case 'State Park':
      return 'bg-sky-950/80 text-sky-300 border-sky-700/70';
    case 'State Recreation Area':
      return 'bg-teal-950/80 text-teal-300 border-teal-700/70';
    case 'State/National Forest':
      return 'bg-lime-950/80 text-lime-300 border-lime-700/70';
  }
}

interface StandManagerModalProps {
  isOpen: boolean;
  stands: StandProfile[];
  selectedStandId: string;
  username?: string | null;
  onOpenAuth?: () => void;
  onClose: () => void;
  onSaveStand: (stand: StandProfile) => void;
  onDeleteStand: (standId: string) => void;
  onSelectStand: (standId: string) => void;
  onResetDefaults: () => void;
}

interface FormState {
  editingId: string | null;
  name: string;
  landType: LandType;
  countyId: string;
  areaId: string;
  locationLabel: string;
  latInput: string;
  lonInput: string;
  safeWindDirections: number[];
  badWindDirections: number[];
}

function createStandId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Date.now().toString(36);
  return `custom-${slug || 'stand'}-${suffix}`;
}

function createEmptyForm(): FormState {
  const { county, area } = resolveStandLocation(DEFAULT_COUNTY_ID, 'pinckney-sra');
  const firstPublic = area ?? getPublicLandsForCounty(county.id)[0];
  return {
    editingId: null,
    name: '',
    landType: 'public',
    countyId: county.id,
    areaId: firstPublic?.id ?? PRIVATE_CUSTOM_AREA_ID,
    locationLabel: firstPublic?.name ?? `${formatCountyName(county)} Public Land`,
    latInput: (firstPublic?.lat ?? county.lat).toFixed(4),
    lonInput: (firstPublic?.lon ?? county.lon).toFixed(4),
    safeWindDirections: [270, 315],
    badWindDirections: [90, 135],
  };
}

function createFormFromStand(stand: StandProfile): FormState {
  const { county, area } = resolveStandLocation(stand.countyId, stand.areaId);
  return {
    editingId: stand.id,
    name: stand.name,
    landType: stand.landType,
    countyId: county.id,
    areaId:
      stand.landType === 'private'
        ? PRIVATE_CUSTOM_AREA_ID
        : area?.id ?? getPublicLandsForCounty(county.id)[0]?.id ?? PRIVATE_CUSTOM_AREA_ID,
    locationLabel: stand.locationLabel,
    latInput: stand.lat.toFixed(4),
    lonInput: stand.lon.toFixed(4),
    safeWindDirections: [...stand.safeWindDirections],
    badWindDirections: [...stand.badWindDirections],
  };
}

export function StandManagerModal({
  isOpen,
  stands,
  selectedStandId,
  username,
  onOpenAuth,
  onClose,
  onSaveStand,
  onDeleteStand,
  onSelectStand,
  onResetDefaults,
}: StandManagerModalProps) {
  const [form, setForm] = useState<FormState>(() => createEmptyForm());
  const [countyFilter, setCountyFilter] = useState<string>('');
  const [geoQuery, setGeoQuery] = useState<string>('');
  const [geoResults, setGeoResults] = useState<MichiganGeocodeResult[]>([]);
  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoSearched, setGeoSearched] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredCounties = countyFilter.trim()
    ? MICHIGAN_COUNTIES.filter((c) => {
        const q = countyFilter.trim().toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.region.toLowerCase() === q ||
          `${c.name} county`.toLowerCase().includes(q)
        );
      })
    : MICHIGAN_COUNTIES;

  const selectedCounty = getCountyById(form.countyId) ?? MICHIGAN_COUNTIES[0];
  const countyPublicLands = getPublicLandsForCounty(selectedCounty.id);
  const selectedPublicArea =
    form.landType === 'public'
      ? countyPublicLands.find((a) => a.id === form.areaId) ?? countyPublicLands[0]
      : null;

  const resetGeoSearch = () => {
    setGeoQuery('');
    setGeoResults([]);
    setGeoError(null);
    setGeoSearched(false);
  };

  const handleStartNew = () => {
    setForm(createEmptyForm());
    setCountyFilter('');
    resetGeoSearch();
    setValidationError(null);
  };

  const handleStartEdit = (stand: StandProfile) => {
    setForm(createFormFromStand(stand));
    setCountyFilter('');
    resetGeoSearch();
    setValidationError(null);
  };

  const handleLandTypeChange = (nextLandType: LandType) => {
    if (nextLandType === form.landType) return;
    if (nextLandType === 'public') {
      const publicAreas = getPublicLandsForCounty(form.countyId);
      const firstArea = publicAreas[0];
      setForm((prev) => ({
        ...prev,
        landType: 'public',
        areaId: firstArea?.id ?? PRIVATE_CUSTOM_AREA_ID,
        locationLabel: firstArea?.name ?? `${formatCountyName(selectedCounty)} Public Land`,
        latInput: (firstArea?.lat ?? selectedCounty.lat).toFixed(4),
        lonInput: (firstArea?.lon ?? selectedCounty.lon).toFixed(4),
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        landType: 'private',
        areaId: PRIVATE_CUSTOM_AREA_ID,
        locationLabel: `Private Land • ${formatCountyName(selectedCounty)}`,
        latInput: selectedCounty.lat.toFixed(4),
        lonInput: selectedCounty.lon.toFixed(4),
      }));
    }
    setValidationError(null);
  };

  const handleCountyChange = (nextCountyId: string) => {
    const nextCounty = getCountyById(nextCountyId);
    if (!nextCounty) return;
    if (form.landType === 'public') {
      const publicAreas = getPublicLandsForCounty(nextCounty.id);
      const firstArea = publicAreas[0];
      setForm((prev) => ({
        ...prev,
        countyId: nextCounty.id,
        areaId: firstArea?.id ?? PRIVATE_CUSTOM_AREA_ID,
        locationLabel: firstArea?.name ?? `${formatCountyName(nextCounty)} Public Land`,
        latInput: (firstArea?.lat ?? nextCounty.lat).toFixed(4),
        lonInput: (firstArea?.lon ?? nextCounty.lon).toFixed(4),
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        countyId: nextCounty.id,
        areaId: PRIVATE_CUSTOM_AREA_ID,
        locationLabel: `Private Land • ${formatCountyName(nextCounty)}`,
        latInput: nextCounty.lat.toFixed(4),
        lonInput: nextCounty.lon.toFixed(4),
      }));
    }
  };

  const handlePublicAreaChange = (nextAreaId: string) => {
    const area = countyPublicLands.find((a) => a.id === nextAreaId);
    if (!area) return;
    setForm((prev) => ({
      ...prev,
      areaId: area.id,
      locationLabel: area.name,
      latInput: area.lat.toFixed(4),
      lonInput: area.lon.toFixed(4),
    }));
  };

  const handleGeoSearch = async () => {
    const q = geoQuery.trim();
    if (q.length < 2) {
      setGeoError('Enter a Michigan ZIP code (e.g., 48843) or town name (e.g., Howell).');
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    setGeoSearched(true);
    try {
      const matches = await searchMichiganLocations(q);
      setGeoResults(matches);
    } catch (err: unknown) {
      setGeoError(err instanceof Error ? err.message : 'Unable to search Michigan locations');
      setGeoResults([]);
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSelectGeoResult = (result: MichiganGeocodeResult) => {
    setForm((prev) => ({
      ...prev,
      landType: 'private',
      countyId: result.countyId,
      areaId: PRIVATE_CUSTOM_AREA_ID,
      locationLabel: result.locationLabel,
      latInput: result.lat.toFixed(4),
      lonInput: result.lon.toFixed(4),
    }));
    setGeoResults([]);
    setGeoSearched(false);
    setValidationError(null);
  };

  const toggleSafeWind = (deg: number) => {
    setForm((prev) => {
      const exists = prev.safeWindDirections.includes(deg);
      return {
        ...prev,
        safeWindDirections: exists
          ? prev.safeWindDirections.filter((d) => d !== deg)
          : [...prev.safeWindDirections, deg],
        badWindDirections: exists
          ? prev.badWindDirections
          : prev.badWindDirections.filter((d) => d !== deg),
      };
    });
  };

  const toggleBadWind = (deg: number) => {
    setForm((prev) => {
      const exists = prev.badWindDirections.includes(deg);
      return {
        ...prev,
        badWindDirections: exists
          ? prev.badWindDirections.filter((d) => d !== deg)
          : [...prev.badWindDirections, deg],
        safeWindDirections: exists
          ? prev.safeWindDirections
          : prev.safeWindDirections.filter((d) => d !== deg),
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setValidationError('Please enter a stand or blind name.');
      return;
    }

    const parsedLat = Number.parseFloat(form.latInput);
    const parsedLon = Number.parseFloat(form.lonInput);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLon)) {
      setValidationError('Please provide valid numeric latitude and longitude coordinates.');
      return;
    }
    if (parsedLat < 41.0 || parsedLat > 49.0 || parsedLon < -91.0 || parsedLon > -81.5) {
      setValidationError('Coordinates appear outside Michigan (expected ~41.6–48.3°N, -90.5 to -82.1°W).');
      return;
    }

    const standId = form.editingId ?? createStandId(trimmedName);

    const finalLocationLabel =
      form.landType === 'public' && selectedPublicArea
        ? selectedPublicArea.name
        : form.locationLabel.trim() || `Private Land • ${formatCountyName(selectedCounty)}`;

    const saved: StandProfile = {
      id: standId,
      name: trimmedName,
      countyId: selectedCounty.id,
      areaId:
        form.landType === 'public' && selectedPublicArea
          ? selectedPublicArea.id
          : PRIVATE_CUSTOM_AREA_ID,
      locationLabel: finalLocationLabel,
      lat: Number(parsedLat.toFixed(4)),
      lon: Number(parsedLon.toFixed(4)),
      landType: form.landType,
      safeWindDirections: form.safeWindDirections,
      badWindDirections: form.badWindDirections,
    };

    onSaveStand(saved);
    handleStartNew();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 md:p-6 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stand-manager-title"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] sm:max-h-[88dvh] bg-stone-900 border-t sm:border border-stone-700 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Sticky Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-stone-800 bg-stone-950/95 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 id="stand-manager-title" className="text-base sm:text-lg font-bold text-white leading-tight">
                Statewide Michigan Stand &amp; Location Manager
              </h2>
              <p className="text-xs text-stone-400 leading-snug mt-0.5 hidden sm:block">
                All 83 Michigan counties, DNR State Parks, Recreation Areas, State Game Areas, or custom Private Land via ZIP / Town / GPS.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors shrink-0"
            aria-label="Close stand manager"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Guest vs Cloud Sync Banner */}
        <div className="px-4 sm:px-5 py-2 border-b border-stone-800 bg-stone-950/60 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          {username ? (
            <span className="text-emerald-300 font-medium">
              Signed in as <strong>@{username}</strong> — stand changes sync automatically to the cloud.
            </span>
          ) : (
            <>
              <span className="text-stone-400">
                Guest mode: Sign in to save stands across devices.
              </span>
              {onOpenAuth && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="text-emerald-400 hover:text-emerald-300 font-semibold underline"
                >
                  Sign In / Create Account
                </button>
              )}
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-stone-800">
          {/* Saved Stands List */}
          <div className="lg:col-span-5 p-4 md:p-5 bg-stone-950/30 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Saved Stands ({stands.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartNew}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded-md bg-emerald-950/60 border border-emerald-800/70"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    handleStartNew();
                  }}
                  title="Restore default Livingston County stands"
                  className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-stone-200 px-2 py-1 rounded-md bg-stone-800/70 border border-stone-700"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>
            </div>

            <div className="space-y-2.5 overflow-y-auto pr-1">
              {stands.map((stand) => {
                const loc = resolveStandLocation(stand.countyId, stand.areaId);
                const isActive = stand.id === selectedStandId;
                const isEditing = form.editingId === stand.id;
                return (
                  <div
                    key={stand.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      isEditing
                        ? 'border-emerald-500 bg-emerald-950/30'
                        : isActive
                        ? 'border-stone-600 bg-stone-800/70'
                        : 'border-stone-800 bg-stone-900/70 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectStand(stand.id)}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-white truncate">
                            {stand.name}
                          </span>
                          {isActive && (
                            <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 border border-emerald-700/60">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-300 mt-0.5 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-emerald-500 shrink-0" />
                          <span className="truncate">{stand.locationLabel}</span>
                        </p>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          {formatCountyName(loc.county)} ({loc.county.region}) •{' '}
                          {stand.lat.toFixed(2)}°N, {Math.abs(stand.lon).toFixed(2)}°W
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(stand)}
                          className="p-1.5 rounded-md text-stone-400 hover:text-emerald-300 hover:bg-stone-800"
                          aria-label={`Edit ${stand.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={stands.length <= 1}
                          onClick={() => {
                            if (form.editingId === stand.id) handleStartNew();
                            onDeleteStand(stand.id);
                          }}
                          className="p-1.5 rounded-md text-stone-400 hover:text-rose-400 hover:bg-stone-800 disabled:opacity-30 disabled:cursor-not-allowed"
                          aria-label={`Delete ${stand.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-stone-800/80 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                      <span
                        className={`px-1.5 py-0.5 rounded font-medium ${
                          stand.landType === 'public'
                            ? 'bg-sky-950/70 text-sky-300 border border-sky-800/60'
                            : 'bg-amber-950/70 text-amber-300 border border-amber-800/60'
                        }`}
                      >
                        {stand.landType === 'public' ? 'Public Land' : 'Private Land'}
                      </span>
                      <span className="text-emerald-400">
                        Safe:{' '}
                        {stand.safeWindDirections.length > 0
                          ? stand.safeWindDirections.map(degreesToCardinal).join(', ')
                          : 'None'}
                      </span>
                      <span className="text-rose-400">
                        Bad:{' '}
                        {stand.badWindDirections.length > 0
                          ? stand.badWindDirections.map(degreesToCardinal).join(', ')
                          : 'None'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add / Edit Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {form.editingId ? 'Edit Stand Profile' : 'Create New Stand Profile'}
              </h3>
              {form.editingId && (
                <button
                  type="button"
                  onClick={handleStartNew}
                  className="text-xs text-stone-400 hover:text-white underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {validationError && (
              <div className="text-xs bg-rose-950/60 border border-rose-500/70 text-rose-200 px-3 py-2 rounded-lg">
                {validationError}
              </div>
            )}

            {/* 1. Stand Name */}
            <div>
              <label htmlFor="stand-name-input" className="block text-xs font-medium text-stone-300 mb-1">
                Stand / Blind Name
              </label>
              <input
                id="stand-name-input"
                type="text"
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  if (validationError) setValidationError(null);
                }}
                placeholder="e.g., Gregory North Marsh Funnel or Back 40 Oak Ridge"
                className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
              />
            </div>

            {/* 2. Land Classification Toggle */}
            <div>
              <span className="block text-xs font-medium text-stone-300 mb-1.5">
                Land Classification
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleLandTypeChange('public')}
                  className={`min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                    form.landType === 'public'
                      ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
                      : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                  }`}
                >
                  <Trees className="w-4 h-4 shrink-0" />
                  <span>Public Land (State Park / Game Area)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLandTypeChange('private')}
                  className={`min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                    form.landType === 'private'
                      ? 'bg-amber-950/80 border-amber-500 text-amber-200'
                      : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-700'
                  }`}
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span>Private Land (ZIP / Town / GPS)</span>
                </button>
              </div>
            </div>

            {/* 3A. Public Land Controls */}
            {form.landType === 'public' && (
              <div className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/40 p-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="county-filter-input" className="block text-xs font-medium text-stone-300 mb-1">
                      Filter 83 Michigan Counties
                    </label>
                    <input
                      id="county-filter-input"
                      type="text"
                      value={countyFilter}
                      onChange={(e) => setCountyFilter(e.target.value)}
                      placeholder="Type county or UP / NLP / SLP..."
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 placeholder:text-stone-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="public-county-select" className="block text-xs font-medium text-stone-300 mb-1">
                      Michigan County ({filteredCounties.length} shown)
                    </label>
                    <select
                      id="public-county-select"
                      value={form.countyId}
                      onChange={(e) => handleCountyChange(e.target.value)}
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
                    >
                      {!filteredCounties.some((c) => c.id === selectedCounty.id) && (
                        <option value={selectedCounty.id}>
                          {formatCountyName(selectedCounty)} ({selectedCounty.region})
                        </option>
                      )}
                      {filteredCounties.map((county) => (
                        <option key={county.id} value={county.id}>
                          {formatCountyName(county)} ({county.region})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="public-area-select" className="block text-xs font-medium text-stone-300 mb-1">
                    State Park / Recreation Area / State Game Area
                  </label>
                  <select
                    id="public-area-select"
                    value={selectedPublicArea?.id ?? ''}
                    onChange={(e) => handlePublicAreaChange(e.target.value)}
                    className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
                  >
                    {countyPublicLands.map((area) => (
                      <option key={area.id} value={area.id}>
                        [{getShortCategoryLabel(area.category)}] {area.name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPublicArea && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-stone-900/90 border border-stone-800 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${getCategoryBadgeClass(
                          selectedPublicArea.category
                        )}`}
                      >
                        {selectedPublicArea.category}
                      </span>
                      <span className="text-stone-400">
                        Region: <strong className="text-stone-200">{selectedCounty.region}</strong>
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-stone-400">
                      {selectedPublicArea.lat.toFixed(4)}°N, {Math.abs(selectedPublicArea.lon).toFixed(4)}°W
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* 3B. Private Land Controls */}
            {form.landType === 'private' && (
              <div className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/40 p-3.5">
                <div>
                  <label htmlFor="private-geo-search" className="block text-xs font-medium text-stone-300 mb-1">
                    Search Michigan ZIP Code or Town
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="private-geo-search"
                      type="text"
                      value={geoQuery}
                      onChange={(e) => setGeoQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleGeoSearch();
                        }
                      }}
                      placeholder="e.g., 48843, Howell, Harrisville, Grayling..."
                      className="flex-1 min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500 placeholder:text-stone-600"
                    />
                    <button
                      type="button"
                      onClick={() => void handleGeoSearch()}
                      disabled={geoLoading}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors shrink-0"
                    >
                      {geoLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                      Find
                    </button>
                  </div>

                  {geoError && (
                    <p className="text-xs text-rose-400 mt-1.5">{geoError}</p>
                  )}

                  {geoResults.length > 0 && (
                    <ul className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-stone-700 bg-stone-950 divide-y divide-stone-800">
                      {geoResults.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectGeoResult(item)}
                            className="w-full text-left px-3 py-2 hover:bg-stone-800/80 transition-colors flex items-center justify-between gap-2"
                          >
                            <span className="text-xs text-stone-200 font-medium">
                              {item.displayLabel}
                            </span>
                            <span className="text-[11px] font-mono text-stone-500 shrink-0">
                              {item.lat.toFixed(3)}, {item.lon.toFixed(3)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {geoSearched && !geoLoading && !geoError && geoResults.length === 0 && (
                    <p className="text-xs text-stone-400 mt-1.5">
                      No Michigan matches found for &ldquo;{geoQuery}&rdquo;. Try a nearby town or enter exact GPS coordinates below.
                    </p>
                  )}
                </div>

                {/* Selected Location Label + County Override + Manual Lat/Lon */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="private-location-label" className="block text-xs font-medium text-stone-300 mb-1">
                      Location Display Label
                    </label>
                    <input
                      id="private-location-label"
                      type="text"
                      value={form.locationLabel}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, locationLabel: e.target.value }))
                      }
                      placeholder="Private Land • Howell, MI (48843)"
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="private-county-select" className="block text-xs font-medium text-stone-300 mb-1">
                      County (DNR Region Override)
                    </label>
                    <select
                      id="private-county-select"
                      value={form.countyId}
                      onChange={(e) => {
                        const nextCounty = getCountyById(e.target.value);
                        if (!nextCounty) return;
                        setForm((prev) => ({
                          ...prev,
                          countyId: nextCounty.id,
                          locationLabel: prev.locationLabel.startsWith('Private Land •')
                            ? `Private Land • ${formatCountyName(nextCounty)}`
                            : prev.locationLabel,
                        }));
                      }}
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
                    >
                      {MICHIGAN_COUNTIES.map((county) => (
                        <option key={county.id} value={county.id}>
                          {formatCountyName(county)} ({county.region})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="private-lat-input" className="block text-xs font-medium text-stone-300 mb-1">
                      Latitude (Manual GPS)
                    </label>
                    <input
                      id="private-lat-input"
                      type="number"
                      step="0.0001"
                      value={form.latInput}
                      onChange={(e) => setForm((prev) => ({ ...prev, latInput: e.target.value }))}
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-xs font-mono rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="private-lon-input" className="block text-xs font-medium text-stone-300 mb-1">
                      Longitude (Manual GPS)
                    </label>
                    <input
                      id="private-lon-input"
                      type="number"
                      step="0.0001"
                      value={form.lonInput}
                      onChange={(e) => setForm((prev) => ({ ...prev, lonInput: e.target.value }))}
                      className="w-full min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-xs font-mono rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 4. Safe & Bad Wind Direction Compass Toggles */}
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Safe Wind Directions (Ideal Scent Carry)
                  </span>
                  <span className="text-[11px] text-stone-500">
                    {form.safeWindDirections.length > 0
                      ? form.safeWindDirections.map(degreesToCardinal).join(', ')
                      : 'None selected'}
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {COMPASS_POINTS.map((pt) => {
                    const active = form.safeWindDirections.includes(pt.deg);
                    return (
                      <button
                        key={`safe-${pt.label}`}
                        type="button"
                        onClick={() => toggleSafeWind(pt.deg)}
                        className={`min-h-[44px] py-2 rounded-lg border text-xs font-bold transition-colors ${
                          active
                            ? 'bg-emerald-600 border-emerald-400 text-white shadow-sm'
                            : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                        }`}
                      >
                        {pt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Bad / Blown Wind Directions (Scent Into Bedding/Trails)
                  </span>
                  <span className="text-[11px] text-stone-500">
                    {form.badWindDirections.length > 0
                      ? form.badWindDirections.map(degreesToCardinal).join(', ')
                      : 'None selected'}
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {COMPASS_POINTS.map((pt) => {
                    const active = form.badWindDirections.includes(pt.deg);
                    return (
                      <button
                        key={`bad-${pt.label}`}
                        type="button"
                        onClick={() => toggleBadWind(pt.deg)}
                        className={`min-h-[44px] py-2 rounded-lg border text-xs font-bold transition-colors ${
                          active
                            ? 'bg-rose-600 border-rose-400 text-white shadow-sm'
                            : 'bg-stone-950 border-stone-800 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                        }`}
                      >
                        {pt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Footer Submit Actions */}
            <div className="sticky bottom-0 bg-stone-900/95 backdrop-blur-sm flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 pb-1 border-t border-stone-800">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-stone-700 text-xs font-semibold text-stone-300 hover:text-white hover:bg-stone-800"
              >
                Done
              </button>
              <button
                type="submit"
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
              >
                <Plus className="w-4 h-4" />
                {form.editingId ? 'Save Changes' : 'Add Stand & Load Forecast'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
