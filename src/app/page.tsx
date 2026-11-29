// src/app/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { Compass, Wind, Thermometer, Gauge, AlertTriangle, Calendar, Trees } from 'lucide-react';
import { DayForecast, SitForecast, StandProfile } from '@/lib/huntEngine';
import { fetch10DayHuntForecast } from '@/lib/weatherService';

const DEFAULT_STANDS: StandProfile[] = [
  {
    id: 'pinckney-ridge',
    name: 'Pinckney Rec Area - Oak Ridge (Public)',
    landType: 'public',
    safeWindDirections: [270, 315, 0], // W, NW, N
    badWindDirections: [90, 135, 180], // E, SE, S
  },
  {
    id: 'private-swamp-funnel',
    name: 'Howell Tamarack Funnel (Private)',
    landType: 'private',
    safeWindDirections: [180, 225, 270], // S, SW, W
    badWindDirections: [0, 45, 90], // N, NE, E
  },
  {
    id: 'ag-field-edge',
    name: 'Cut Cornfield Blind (Private)',
    landType: 'private',
    safeWindDirections: [315, 0, 45], // NW, N, NE
    badWindDirections: [135, 180, 225], // SE, S, SW
  },
];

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

export default function LivingstonHuntDashboard() {
  const [stands] = useState<StandProfile[]>(DEFAULT_STANDS);
  const [selectedStandId, setSelectedStandId] = useState<string>(DEFAULT_STANDS[0].id);
  const [forecast, setForecast] = useState<DayForecast[]>([]);
  const [loadedStandId, setLoadedStandId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeStand = stands.find((s) => s.id === selectedStandId) || stands[0];
  const loading = loadedStandId !== activeStand.id;

  useEffect(() => {
    let isMounted = true;
    fetch10DayHuntForecast(activeStand)
      .then((data) => {
        if (isMounted) {
          setForecast(data);
          setError(null);
          setLoadedStandId(activeStand.id);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load forecast');
          setLoadedStandId(activeStand.id);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [activeStand]);

  return (
    <main className="min-h-screen bg-stone-950 text-stone-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-800 pb-6 mb-6">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold uppercase tracking-wider mb-1">
              <Trees className="w-4 h-4" />
              <span>Livingston County, Michigan • 10-Day Whitetail Forecast</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">
              Whitetail Movement &amp; Stand Predictor
            </h1>
          </div>

          <div className="flex flex-col gap-1.5 min-w-[280px]">
            <label htmlFor="stand-select" className="text-xs font-medium text-stone-400 flex items-center gap-1">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              Active Stand / Blind Profile
            </label>
            <select
              id="stand-select"
              value={selectedStandId}
              onChange={(e) => setSelectedStandId(e.target.value)}
              className="bg-stone-900 border border-stone-700 text-stone-100 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
            >
              {stands.map((stand) => (
                <option key={stand.id} value={stand.id}>
                  {stand.name}
                </option>
              ))}
            </select>
          </div>
        </header>

        {loading && (
          <div className="text-center py-16 text-stone-400">
            Calculating barometric trends, thermal shifts, and DNR windows...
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
    </main>
  );
}
