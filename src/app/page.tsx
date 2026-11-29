// src/app/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import {
  Compass,
  Wind,
  Thermometer,
  Gauge,
  AlertTriangle,
  Calendar,
  Trees,
  Plus,
  MapPin,
} from 'lucide-react';
import { DayForecast, SitForecast, StandProfile, degreesToCardinal } from '@/lib/huntEngine';
import { fetch10DayHuntForecast } from '@/lib/weatherService';
import { formatCountyName, resolveStandLocation } from '@/lib/michiganLands';
import { resetDefaultStands, usePersistedStands } from '@/lib/standStorage';
import { StandManagerModal } from '@/components/StandManagerModal';

function getScoreBadgeStyle(rating: SitForecast['rating']) {
  switch (rating) {
    case 'Prime':
      return 'bg-emerald-600 text-white border-emerald-400';
    case 'Good':
      return 'bg-lime-600 text-white border-lime-400';
    case 'Fair':
      return 'bg-amber-600 text-white border-amber-400';
    case 'Poor':
      return 'bg-rose-700 text-white border-rose-500';
    default:
      return 'bg-stone-700 text-stone-300 border-stone-600';
  }
}

function SitCard({ sit }: { sit: SitForecast }) {
  const windIconColor =
    sit.windStatus === 'Blown'
      ? 'text-rose-400'
      : sit.windStatus === 'Ideal'
      ? 'text-emerald-400'
      : 'text-amber-400';

  return (
    <div
      className={`rounded-lg border p-4 ${
        sit.windStatus === 'Blown'
          ? 'border-rose-500/60 bg-rose-950/20'
          : 'border-stone-800 bg-stone-900/80'
      }`}
    >
      <div className="flex items-center justify-between mb-3">
        <div>
          <span className="text-sm font-semibold uppercase tracking-wider text-stone-400">
            {sit.period} Sit
          </span>
          <p className="text-xs text-stone-500">
            {sit.startTime} – {sit.endTime}
          </p>
        </div>
        <div className={`px-3 py-1 rounded-full border text-sm font-bold ${getScoreBadgeStyle(sit.rating)}`}>
          {sit.rating === 'Closed' ? 'Closed' : `${sit.score} / 100 • ${sit.rating}`}
        </div>
      </div>

      {sit.rating !== 'Closed' && (
        <>
          <div className="grid grid-cols-3 gap-2 text-xs text-stone-300 bg-stone-950/60 p-2.5 rounded-md mb-3">
            <div className="flex items-center gap-1.5">
              <Thermometer className="w-4 h-4 text-sky-400 shrink-0" />
              <span>
                {sit.tempF}°F ({sit.tempDelta24h > 0 ? `+${sit.tempDelta24h}` : sit.tempDelta24h}°)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Wind className={`w-4 h-4 shrink-0 ${windIconColor}`} />
              <span>
                {sit.windCardinal} {sit.windSpeedMph} mph
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-purple-400 shrink-0" />
              <span>
                {sit.pressureInHg}&quot; ({sit.pressureTrend})
              </span>
            </div>
          </div>

          <ul className="space-y-1">
            {sit.reasons.map((reason, i) => (
              <li key={i} className="text-xs text-stone-300 flex items-start gap-1.5">
                {reason.startsWith('WARNING') ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <span className="text-emerald-500 mt-0.5">•</span>
                )}
                <span className={reason.startsWith('WARNING') ? 'text-rose-300 font-medium' : ''}>
                  {reason}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function getStandRequestKey(stand: StandProfile): string {
  return [
    stand.id,
    stand.countyId,
    stand.areaId,
    stand.locationLabel,
    stand.lat,
    stand.lon,
    stand.landType,
    stand.safeWindDirections.join(','),
    stand.badWindDirections.join(','),
  ].join('|');
}

export default function MichiganHuntDashboard() {
  const { stands, selectedStandId, setStands, setSelectedStandId } = usePersistedStands();
  const [isManagerOpen, setIsManagerOpen] = useState<boolean>(false);
  const [forecast, setForecast] = useState<DayForecast[]>([]);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeStand = stands.find((s) => s.id === selectedStandId) ?? stands[0];
  const activeLocation = resolveStandLocation(activeStand.countyId, activeStand.areaId);
  const activeCountyName = formatCountyName(activeLocation.county);
  const activeRequestKey = getStandRequestKey(activeStand);
  const loading = loadedRequestKey !== activeRequestKey;

  useEffect(() => {
    let isMounted = true;
    fetch10DayHuntForecast(activeStand)
      .then((data) => {
        if (isMounted) {
          setForecast(data);
          setError(null);
          setLoadedRequestKey(activeRequestKey);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load forecast');
          setLoadedRequestKey(activeRequestKey);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeStand, activeRequestKey]);

  const handleSaveStand = (savedStand: StandProfile) => {
    const exists = stands.some((s) => s.id === savedStand.id);
    const updatedStands = exists
      ? stands.map((s) => (s.id === savedStand.id ? savedStand : s))
      : [...stands, savedStand];
    setStands(updatedStands);
    setSelectedStandId(savedStand.id);
    setIsManagerOpen(false);
  };

  const handleDeleteStand = (standId: string) => {
    if (stands.length <= 1) return;
    const remaining = stands.filter((s) => s.id !== standId);
    setStands(remaining);
    if (selectedStandId === standId) {
      setSelectedStandId(remaining[0].id);
    }
  };

  return (
    <main className="min-h-screen bg-stone-950 text-stone-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-800 pb-6 mb-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-emerald-400 text-xs md:text-sm font-semibold uppercase tracking-wider mb-1">
              <Trees className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {activeCountyName}, Michigan ({activeLocation.county.region}) •{' '}
                {activeStand.locationLabel} • 10-Day Whitetail Forecast
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">
              Whitetail Movement &amp; Stand Predictor
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-stone-400">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                {activeLocation.area ? activeLocation.area.category : 'Custom Private Location'} (
                {activeStand.lat.toFixed(2)}°N, {Math.abs(activeStand.lon).toFixed(2)}°W)
              </span>
              <span className="text-stone-700">•</span>
              <span className={activeStand.landType === 'public' ? 'text-sky-300' : 'text-amber-300'}>
                {activeStand.landType === 'public' ? 'Public Land' : 'Private Land'}
              </span>
              <span className="text-stone-700">•</span>
              <span className="text-emerald-400">
                Safe Winds:{' '}
                {activeStand.safeWindDirections.length > 0
                  ? activeStand.safeWindDirections.map(degreesToCardinal).join(', ')
                  : 'None'}
              </span>
              <span className="text-stone-700">•</span>
              <span className="text-rose-400">
                Bad Winds:{' '}
                {activeStand.badWindDirections.length > 0
                  ? activeStand.badWindDirections.map(degreesToCardinal).join(', ')
                  : 'None'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 w-full lg:w-auto lg:min-w-[380px]">
            <label htmlFor="stand-select" className="text-xs font-medium text-stone-400 flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              Active Stand / Blind Profile
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                id="stand-select"
                value={activeStand.id}
                onChange={(e) => setSelectedStandId(e.target.value)}
                className="flex-1 bg-stone-900 border border-stone-700 text-stone-100 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
              >
                {stands.map((stand) => {
                  const loc = resolveStandLocation(stand.countyId, stand.areaId);
                  return (
                    <option key={stand.id} value={stand.id}>
                      {stand.name} — {formatCountyName(loc.county)}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                onClick={() => setIsManagerOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
                Manage Stands / + New Stand
              </button>
            </div>
          </div>
        </header>

        {loading && (
          <div className="text-center py-16 text-stone-400">
            Calculating barometric trends, thermal shifts, and DNR windows for {activeStand.locationLabel}...
          </div>
        )}

        {!loading && error && (
          <div className="bg-rose-950/50 border border-rose-500 text-rose-200 p-4 rounded-lg">
            Error loading forecast: {error}
          </div>
        )}

        {!loading && !error && (
          <div className="space-y-4">
            {forecast.map((day) => (
              <div
                key={day.date}
                className="bg-stone-900/40 border border-stone-800/90 rounded-xl p-4 md:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-stone-800/70">
                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-emerald-400" />
                    <div>
                      <h2 className="text-lg font-bold text-white">{day.dayOfWeek}</h2>
                      <p className="text-xs text-stone-400">
                        Sunrise: {day.sunrise} • Sunset: {day.sunset} • {day.rutPhase}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-md ${
                        day.seasonStatus.isOpen
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {day.seasonStatus.seasonName}
                    </span>
                    {day.seasonStatus.isOpen && (
                      <p className="text-[11px] text-stone-500 mt-0.5">{day.seasonStatus.weaponType}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <SitCard sit={day.morning} />
                  <SitCard sit={day.evening} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <StandManagerModal
        isOpen={isManagerOpen}
        stands={stands}
        selectedStandId={activeStand.id}
        onClose={() => setIsManagerOpen(false)}
        onSaveStand={handleSaveStand}
        onDeleteStand={handleDeleteStand}
        onSelectStand={(id) => setSelectedStandId(id)}
        onResetDefaults={resetDefaultStands}
      />
    </main>
  );
}
