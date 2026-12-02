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
  Sparkles,
  Activity,
  Footprints,
  Clock,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Sun,
  Cloud,
  CloudFog,
  CloudRain,
  Snowflake,
  CloudLightning,
  Droplets,
  Umbrella,
  Moon,
  ShieldCheck,
  User,
  LogOut,
  CloudCheck,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import {
  DailyWeatherSummary,
  DayForecast,
  DnrLegalHours,
  LunarData,
  RutBiologyDetails,
  RutPhaseName,
  SitForecast,
  StandProfile,
  WeatherConditionCategory,
  degreesToCardinal,
  getAllRutBiologyPhases,
} from '@/lib/huntEngine';
import { fetch10DayHuntForecast } from '@/lib/weatherService';
import { formatCountyName, resolveStandLocation } from '@/lib/michiganLands';
import { DEFAULT_STANDS, resetDefaultStands, usePersistedStands } from '@/lib/standStorage';
import { StandManagerModal } from '@/components/StandManagerModal';
import { AuthModal, AuthUser } from '@/components/AuthModal';
import { AccountSettingsModal } from '@/components/AccountSettingsModal';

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

function getRutPhaseBadgeStyle(phaseName: RutPhaseName) {
  switch (phaseName) {
    case 'Peak Rut':
      return 'bg-emerald-600/25 text-emerald-200 border-emerald-400/70';
    case 'Pre-Rut':
      return 'bg-amber-500/20 text-amber-200 border-amber-400/70';
    case 'Post-Rut & Lockdown':
      return 'bg-orange-950/70 text-orange-200 border-orange-600/60';
    case 'Late Season':
      return 'bg-sky-950/70 text-sky-200 border-sky-700/60';
    case 'Winter Survival':
      return 'bg-slate-800/80 text-slate-200 border-slate-600/70';
    case 'Spring Green-Up & Fawning':
      return 'bg-teal-950/80 text-teal-200 border-teal-600/60';
    case 'Summer Velvet & Bachelor Groups':
      return 'bg-lime-950/80 text-lime-200 border-lime-600/60';
    case 'Pre-Season Velvet Shed':
      return 'bg-emerald-950/80 text-emerald-200 border-emerald-600/60';
    default:
      return 'bg-stone-800 text-stone-200 border-stone-600';
  }
}

function WeatherConditionIcon({
  category,
  className = 'w-4 h-4 shrink-0',
}: {
  category: WeatherConditionCategory;
  className?: string;
}) {
  switch (category) {
    case 'clear':
      return <Sun className={`${className} text-amber-400`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-stone-300`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-300`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-400`} />;
    case 'snow':
      return <Snowflake className={`${className} text-cyan-300`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-yellow-300`} />;
  }
}

function DnrLegalHoursBanner({ hours }: { hours: DnrLegalHours }) {
  const startNoTz = hours.legalStart.replace(/ (ET|CT)$/, '');
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-3 py-2 rounded-lg bg-amber-950/35 border border-amber-700/60 text-xs">
      <div className="inline-flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/50">
          DNR Zone {hours.zone} (+{hours.offsetMinutes}m)
        </span>
      </div>
      <div className="inline-flex items-center gap-1.5 text-amber-100 font-semibold">
        <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>
          Legal Hours: {startNoTz} – {hours.legalStop}
        </span>
      </div>
    </div>
  );
}

function DailyWeatherStrip({ summary }: { summary: DailyWeatherSummary }) {
  const hasSnow = summary.snowfallInchesSum > 0 || summary.snowDepthInches > 0;
  const highGusts = summary.maxGustsMph >= 25;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-2 mb-4 text-xs">
      <div className="inline-flex items-center gap-1.5 font-semibold text-stone-100 px-2.5 py-1.5 rounded-lg bg-stone-950/75 border border-stone-800/80">
        <WeatherConditionIcon category={summary.conditionCategory} />
        <span className="leading-snug">{summary.conditionLabel}</span>
      </div>

      <div className="inline-flex items-center gap-1.5 text-stone-300 px-2.5 py-1.5 rounded-lg bg-stone-950/75 border border-stone-800/80">
        <Thermometer className="w-3.5 h-3.5 text-sky-400 shrink-0" />
        <span className="leading-snug">
          High <strong className="text-white">{summary.highTempF}°</strong> / Low{' '}
          <strong className="text-white">{summary.lowTempF}°</strong>{' '}
          <span className="text-stone-400">(Feels {summary.feelsLikeLowF}°)</span>
        </span>
      </div>

      <div className="inline-flex items-center gap-1.5 text-stone-300 px-2.5 py-1.5 rounded-lg bg-stone-950/75 border border-stone-800/80">
        {hasSnow ? (
          <>
            <Snowflake className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="leading-snug">
              Snow <strong className="text-cyan-200">{summary.snowfallInchesSum.toFixed(1)}&quot;</strong>{' '}
              <span className="text-stone-400">
                (Depth {summary.snowDepthInches.toFixed(1)}&quot;)
              </span>
            </span>
          </>
        ) : (
          <>
            <Umbrella className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="leading-snug">
              Precip <strong className="text-white">{summary.precipProbMax}%</strong>
              {summary.precipInchesSum > 0 && (
                <span className="text-stone-400"> ({summary.precipInchesSum.toFixed(2)}&quot;)</span>
              )}
            </span>
          </>
        )}
      </div>

      <div className="inline-flex items-center gap-1.5 text-stone-300 px-2.5 py-1.5 rounded-lg bg-stone-950/75 border border-stone-800/80">
        <Wind
          className={`w-3.5 h-3.5 shrink-0 ${
            highGusts ? 'text-rose-400' : 'text-stone-400'
          }`}
        />
        <span className={`leading-snug ${highGusts ? 'text-rose-300 font-medium' : ''}`}>
          Gusts up to {summary.maxGustsMph} mph
        </span>
      </div>
    </div>
  );
}

function DailyLunarStrip({ lunar }: { lunar: LunarData }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-2 mb-4 text-xs">
      <div className="inline-flex items-center gap-1.5 font-semibold text-indigo-200 px-2.5 py-1.5 rounded-lg bg-indigo-950/35 border border-indigo-800/50">
        <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
        <span className="leading-snug">
          {lunar.phaseName} • <strong className="text-white">{lunar.illuminationPct}%</strong> Illum.
        </span>
      </div>

      <div className="inline-flex items-center gap-1.5 text-stone-300 px-2.5 py-1.5 rounded-lg bg-indigo-950/20 border border-indigo-900/40">
        <span className="leading-snug">
          Rise <strong className="text-stone-100">{lunar.moonrise}</strong> • Set{' '}
          <strong className="text-stone-100">{lunar.moonset}</strong>
        </span>
      </div>

      <div className="inline-flex items-center gap-1.5 text-stone-300 px-2.5 py-1.5 rounded-lg bg-indigo-950/20 border border-indigo-900/40 sm:col-span-2 lg:col-span-1">
        <span className="leading-snug">
          Overhead <strong className="text-indigo-200">{lunar.overheadTransit}</strong> • Underfoot{' '}
          <strong className="text-indigo-200">{lunar.underfootTransit}</strong>
        </span>
      </div>
    </div>
  );
}

function RutIntelPanel({ biology }: { biology: RutBiologyDetails }) {
  const isHighRut = biology.phaseName === 'Peak Rut' || biology.phaseName === 'Pre-Rut';

  return (
    <div
      className={`rounded-lg border p-3.5 mb-4 ${
        biology.phaseName === 'Peak Rut'
          ? 'border-emerald-700/60 bg-emerald-950/20'
          : biology.phaseName === 'Pre-Rut'
          ? 'border-amber-700/50 bg-amber-950/15'
          : 'border-stone-800/90 bg-stone-950/50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
            <Sparkles
              className={`w-3.5 h-3.5 ${
                isHighRut ? 'text-emerald-400' : 'text-stone-400'
              }`}
            />
            Rut &amp; Behavior Intel
          </span>
          <span
            className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getRutPhaseBadgeStyle(
              biology.phaseName
            )}`}
          >
            {biology.phaseName}
          </span>
        </div>
        <span className="text-[11px] font-medium text-stone-400">
          Window: {biology.dateWindow}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-md bg-stone-900/75 border border-stone-800/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-rose-300 mb-1">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Peak Doe Estrus
          </div>
          <p className="text-stone-200 leading-relaxed">{biology.doeEstrusStatus}</p>
        </div>

        <div className="rounded-md bg-stone-900/75 border border-stone-800/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-300 mb-1">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            Buck Rut Stage
          </div>
          <p className="text-stone-200 leading-relaxed">{biology.buckRutActivity}</p>
        </div>

        <div className="rounded-md bg-stone-900/75 border border-stone-800/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-300 mb-1">
            <Footprints className="w-3.5 h-3.5 shrink-0" />
            Primary Behavior
          </div>
          <p className="text-stone-200 leading-relaxed">{biology.primaryBehavior}</p>
        </div>

        <div className="rounded-md bg-stone-900/75 border border-stone-800/80 p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-300 mb-1">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            Best Time of Day
          </div>
          <p className="text-stone-200 leading-relaxed">{biology.bestTimeOfDay}</p>
        </div>
      </div>
    </div>
  );
}

function SitCard({ sit }: { sit: SitForecast }) {
  const windIconColor =
    sit.windStatus === 'Blown'
      ? 'text-rose-400'
      : sit.windStatus === 'Ideal'
      ? 'text-emerald-400'
      : 'text-amber-400';

  const precipAccumLabel =
    sit.snowfallInches > 0
      ? `Snow ${sit.snowfallInches.toFixed(1)}"`
      : sit.precipInches > 0
      ? `${sit.precipInches.toFixed(2)}" liquid`
      : 'Dry';

  return (
    <div
      className={`rounded-lg border p-3.5 sm:p-4 ${
        sit.windStatus === 'Blown'
          ? 'border-rose-500/60 bg-rose-950/20'
          : 'border-stone-800 bg-stone-900/80'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span className="text-sm font-semibold uppercase tracking-wider text-stone-400">
            {sit.period} Sit
          </span>
          <p className="text-xs text-stone-500">
            {sit.startTime} – {sit.endTime}
          </p>
        </div>
        <div className={`px-3 py-1 rounded-full border text-xs sm:text-sm font-bold ${getScoreBadgeStyle(sit.rating)}`}>
          {sit.rating === 'Closed' ? 'Closed' : `${sit.score} / 100 • ${sit.rating}`}
        </div>
      </div>

      {sit.rating !== 'Closed' && (
        <>
          {sit.lunarEventBadge && (
            <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-950/60 border border-indigo-700/60 text-indigo-200 text-xs font-semibold">
              <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
              <span className="leading-snug">{sit.lunarEventBadge}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs text-stone-200 bg-stone-950/65 border border-stone-800/70 p-2.5 rounded-md mb-3">
            {/* 1. Temp & 24h Delta + Feels Like */}
            <div className="flex items-start gap-1.5 min-w-0">
              <Thermometer className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-medium leading-snug">
                  {sit.tempF}°F ({sit.tempDelta24h > 0 ? `+${sit.tempDelta24h}` : sit.tempDelta24h}°)
                </p>
                <p className="text-[11px] text-stone-400 leading-snug mt-0.5">
                  Feels {sit.feelsLikeF}°F
                </p>
              </div>
            </div>

            {/* 2. Wind & Gusts */}
            <div className="flex items-start gap-1.5 min-w-0">
              <Wind className={`w-4 h-4 shrink-0 mt-0.5 ${windIconColor}`} />
              <div className="min-w-0">
                <p className="font-medium leading-snug">
                  {sit.windCardinal} {sit.windSpeedMph} mph
                </p>
                <p
                  className={`text-[11px] leading-snug mt-0.5 ${
                    sit.windGustsMph >= 25 ? 'text-rose-300 font-medium' : 'text-stone-400'
                  }`}
                >
                  Gusts {sit.windGustsMph} mph
                </p>
              </div>
            </div>

            {/* 3. Barometer & Trend */}
            <div className="flex items-start gap-1.5 min-w-0">
              <Gauge className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-medium leading-snug">{sit.pressureInHg}&quot;</p>
                <p className="text-[11px] text-stone-400 leading-snug mt-0.5">
                  {sit.pressureTrend}
                </p>
              </div>
            </div>

            {/* 4. Sky & Cloud Cover */}
            <div className="flex items-start gap-1.5 min-w-0">
              <WeatherConditionIcon
                category={sit.conditionCategory}
                className="w-4 h-4 shrink-0 mt-0.5"
              />
              <div className="min-w-0">
                <p className="font-medium leading-snug break-words">{sit.conditionLabel}</p>
                <p className="text-[11px] text-stone-400 leading-snug mt-0.5">
                  {sit.cloudCoverPct}% clouds
                </p>
              </div>
            </div>

            {/* 5. Precip Chance & Accumulation */}
            <div className="flex items-start gap-1.5 min-w-0">
              <Umbrella className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-medium leading-snug">Precip {sit.precipProb}%</p>
                <p className="text-[11px] text-stone-400 leading-snug mt-0.5">
                  {precipAccumLabel}
                </p>
              </div>
            </div>

            {/* 6. Humidity & Ground Snow */}
            <div className="flex items-start gap-1.5 min-w-0">
              <Droplets className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-medium leading-snug">Humidity {sit.humidityPct}%</p>
                <p className="text-[11px] text-stone-400 leading-snug mt-0.5">
                  {sit.snowDepthInches > 0
                    ? `Snowpack ${sit.snowDepthInches.toFixed(1)}"`
                    : 'No snow'}
                </p>
              </div>
            </div>
          </div>

          <ul className="space-y-1.5">
            {sit.reasons.map((reason, i) => (
              <li key={i} className="text-xs text-stone-300 flex items-start gap-1.5 leading-relaxed">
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
  const {
    stands: guestStands,
    selectedStandId: guestSelectedStandId,
    setStands: setGuestStands,
    setSelectedStandId: setGuestSelectedStandId,
  } = usePersistedStands();

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [cloudStands, setCloudStands] = useState<StandProfile[] | null>(null);
  const [cloudActiveStandId, setCloudActiveStandId] = useState<string | null>(null);
  const [syncingStands, setSyncingStands] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [accountNotice, setAccountNotice] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState<boolean>(false);

  const [isManagerOpen, setIsManagerOpen] = useState<boolean>(false);
  const [isRutReferenceOpen, setIsRutReferenceOpen] = useState<boolean>(false);
  const [forecast, setForecast] = useState<DayForecast[]>([]);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stands = authUser && cloudStands ? cloudStands : guestStands;
  const selectedStandId =
    authUser && cloudStands
      ? cloudActiveStandId ?? cloudStands[0].id
      : guestSelectedStandId;

  const activeStand = stands.find((s) => s.id === selectedStandId) ?? stands[0];
  const activeLocation = resolveStandLocation(activeStand.countyId, activeStand.areaId);
  const activeCountyName = formatCountyName(activeLocation.county);
  const activeRegion = activeLocation.county.region;
  const activeRequestKey = getStandRequestKey(activeStand);
  const loading = loadedRequestKey !== activeRequestKey;

  const allRegionalPhases = getAllRutBiologyPhases(activeRegion);
  const currentPhaseName = forecast[0]?.rutBiology.phaseName ?? null;

  const loadCloudStands = async () => {
    setSyncingStands(true);
    setSyncError(null);
    try {
      const res = await fetch('/api/stands', { cache: 'no-store' });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setSyncError(errBody.error || 'Could not load cloud stands.');
        return;
      }
      const data = (await res.json()) as {
        stands?: StandProfile[];
        activeStandId?: string;
      };
      if (Array.isArray(data.stands) && data.stands.length > 0) {
        setCloudStands(data.stands);
        setCloudActiveStandId(data.activeStandId ?? data.stands[0].id);
      }
    } catch {
      setSyncError('Offline: using local stand profile until reconnected.');
    } finally {
      setSyncingStands(false);
    }
  };

  const syncCloudStands = async (nextStands: StandProfile[], nextActiveId: string) => {
    setSyncingStands(true);
    setSyncError(null);
    try {
      const res = await fetch('/api/stands', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stands: nextStands, activeStandId: nextActiveId }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setSyncError(errBody.error || 'Failed to sync stands to cloud.');
      }
    } catch {
      setSyncError('Offline: stand changes could not sync to cloud.');
    } finally {
      setSyncingStands(false);
    }
  };

  // Restore existing HTTP-only session on initial page load
  useEffect(() => {
    let isMounted = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then(async (data: { user?: AuthUser | null }) => {
        if (!isMounted || !data.user) return;
        setAuthUser(data.user);
        const standsRes = await fetch('/api/stands', { cache: 'no-store' });
        if (!isMounted || !standsRes.ok) return;
        const standsData = (await standsRes.json()) as {
          stands?: StandProfile[];
          activeStandId?: string;
        };
        if (isMounted && Array.isArray(standsData.stands) && standsData.stands.length > 0) {
          setCloudStands(standsData.stands);
          setCloudActiveStandId(standsData.activeStandId ?? standsData.stands[0].id);
        }
      })
      .catch(() => {
        // Stay seamlessly in guest mode if session check fails
      });

    return () => {
      isMounted = false;
    };
  }, []);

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

  const handleSelectStand = (standId: string) => {
    if (authUser && cloudStands) {
      setCloudActiveStandId(standId);
      void syncCloudStands(cloudStands, standId);
    } else {
      setGuestSelectedStandId(standId);
    }
  };

  const handleSaveStand = (savedStand: StandProfile) => {
    const exists = stands.some((s) => s.id === savedStand.id);
    const updatedStands = exists
      ? stands.map((s) => (s.id === savedStand.id ? savedStand : s))
      : [...stands, savedStand];

    if (authUser) {
      setCloudStands(updatedStands);
      setCloudActiveStandId(savedStand.id);
      void syncCloudStands(updatedStands, savedStand.id);
    } else {
      setGuestStands(updatedStands);
      setGuestSelectedStandId(savedStand.id);
    }
    setIsManagerOpen(false);
  };

  const handleDeleteStand = (standId: string) => {
    if (stands.length <= 1) return;
    const remaining = stands.filter((s) => s.id !== standId);
    const nextActiveId = selectedStandId === standId ? remaining[0].id : selectedStandId;

    if (authUser) {
      setCloudStands(remaining);
      setCloudActiveStandId(nextActiveId);
      void syncCloudStands(remaining, nextActiveId);
    } else {
      setGuestStands(remaining);
      setGuestSelectedStandId(nextActiveId);
    }
  };

  const handleResetDefaults = () => {
    if (authUser) {
      setCloudStands(DEFAULT_STANDS);
      setCloudActiveStandId(DEFAULT_STANDS[0].id);
      void syncCloudStands(DEFAULT_STANDS, DEFAULT_STANDS[0].id);
    } else {
      resetDefaultStands();
    }
  };

  const handleAuthSuccess = (
    user: AuthUser,
    initialStands?: StandProfile[],
    initialActiveStandId?: string
  ) => {
    setAuthUser(user);
    setIsAuthModalOpen(false);
    setSyncError(null);
    if (initialStands && initialStands.length > 0) {
      setCloudStands(initialStands);
      setCloudActiveStandId(initialActiveStandId ?? initialStands[0].id);
    } else {
      void loadCloudStands();
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthUser(null);
      setCloudStands(null);
      setCloudActiveStandId(null);
      setSyncError(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('wt-auth-changed'));
      }
    }
  };

  const handleAccountDeleted = () => {
    setAuthUser(null);
    setCloudStands(null);
    setCloudActiveStandId(null);
    setSyncError(null);
    setIsAccountModalOpen(false);
    setAccountNotice(
      'Your account and all cloud-synced stands have been permanently deleted.'
    );
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-stone-950 text-stone-100 px-3.5 py-4 sm:p-6 md:p-8 pb-20">
      <div className="max-w-5xl mx-auto w-full">
        {/* Compact Account & Sync Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-stone-900 text-xs">
          <div className="inline-flex items-center gap-1.5 text-stone-400 min-w-0">
            {authUser ? (
              <>
                {syncingStands ? (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
                ) : (
                  <CloudCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="truncate">
                  {syncingStands ? 'Syncing stands...' : 'Cloud stands synced'}
                </span>
              </>
            ) : (
              <span>Guest mode • Local browser stands</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {authUser ? (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-stone-900 border border-stone-700 pl-2.5 pr-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(true)}
                  title="Account settings & delete account"
                  className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 px-1.5 py-1 rounded-full hover:bg-stone-800 transition-colors font-semibold"
                >
                  <User className="w-3.5 h-3.5" />@{authUser.username}
                </button>
                <span className="text-stone-700">•</span>
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(true)}
                  className="inline-flex items-center text-stone-400 hover:text-white px-2 py-1 rounded-full hover:bg-stone-800 transition-colors font-medium"
                >
                  Account
                </button>
                <span className="text-stone-700">•</span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1 text-stone-300 hover:text-white px-2 py-1 rounded-full hover:bg-stone-800 transition-colors font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-stone-900 hover:bg-stone-800 border border-emerald-700/70 text-emerald-300 hover:text-emerald-200 font-semibold px-3.5 py-1.5 transition-colors"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                Sign In / Save Stands
              </button>
            )}
          </div>
        </div>

        {accountNotice && (
          <div className="mb-4 rounded-lg border border-emerald-700/70 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200 flex items-center justify-between gap-2">
            <span>{accountNotice}</span>
            <button
              type="button"
              onClick={() => setAccountNotice(null)}
              className="text-emerald-300 hover:text-white underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {syncError && (
          <div className="mb-4 rounded-lg border border-amber-700/70 bg-amber-950/40 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="text-amber-300 hover:text-white underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        <header className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-stone-800 pb-6 mb-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2 text-emerald-400 text-xs sm:text-sm font-semibold uppercase tracking-wider mb-1.5 leading-snug">
              <Trees className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-words">
                {activeCountyName}, Michigan ({activeRegion} • DNR Zone {activeLocation.county.dnrTimeZone}) •{' '}
                {activeStand.locationLabel} • 10-Day Whitetail Forecast
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
              Whitetail Movement &amp; Stand Predictor
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 mt-2.5 text-xs text-stone-400">
              <span className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded bg-amber-950/60 text-amber-200 border border-amber-700/60">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                DNR Zone {activeLocation.county.dnrTimeZone}
                {activeLocation.county.isCentralTime ? ' (CT)' : ' (ET)'}
              </span>
              <span className="text-stone-700 hidden sm:inline">•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                {activeLocation.area ? activeLocation.area.category : 'Custom Private Location'} (
                {activeStand.lat.toFixed(2)}°N, {Math.abs(activeStand.lon).toFixed(2)}°W)
              </span>
              <span className="text-stone-700 hidden sm:inline">•</span>
              <span className={activeStand.landType === 'public' ? 'text-sky-300' : 'text-amber-300'}>
                {activeStand.landType === 'public' ? 'Public Land' : 'Private Land'}
              </span>
              <span className="text-stone-700 hidden sm:inline">•</span>
              <span className="text-emerald-400">
                Safe Winds:{' '}
                {activeStand.safeWindDirections.length > 0
                  ? activeStand.safeWindDirections.map(degreesToCardinal).join(', ')
                  : 'None'}
              </span>
              <span className="text-stone-700 hidden sm:inline">•</span>
              <span className="text-rose-400">
                Bad Winds:{' '}
                {activeStand.badWindDirections.length > 0
                  ? activeStand.badWindDirections.map(degreesToCardinal).join(', ')
                  : 'None'}
              </span>
            </div>
          </div>

          {/* Bounded Stand Selector Control Box */}
          <div className="w-full lg:w-[340px] lg:shrink-0 rounded-xl border border-stone-800 bg-stone-900/70 p-3 flex flex-col gap-2">
            <label
              htmlFor="stand-select"
              className="text-xs font-medium text-stone-300 flex items-center gap-1.5"
            >
              <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Active Stand / Blind Profile
            </label>
            <select
              id="stand-select"
              value={activeStand.id}
              onChange={(e) => handleSelectStand(e.target.value)}
              className="w-full min-w-0 min-h-[44px] bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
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
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm sm:text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" />
              Manage / Add Stand
            </button>
          </div>
        </header>

        {/* Collapsible 5-Phase Michigan Whitetail Rut & Behavior Reference */}
        <section className="mb-6 rounded-xl border border-stone-800 bg-stone-900/50 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsRutReferenceOpen((prev) => !prev)}
            aria-expanded={isRutReferenceOpen}
            className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-stone-900/90 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
              <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-sm font-semibold text-stone-100 leading-snug">
                5-Phase Michigan Whitetail Rut &amp; Behavior Reference
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-stone-800 text-stone-300 border border-stone-700">
                Calibrated for {activeRegion}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 shrink-0">
              <span className="hidden sm:inline">
                {isRutReferenceOpen ? 'Hide Guide' : 'View All 5 Phases'}
              </span>
              {isRutReferenceOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {isRutReferenceOpen && (
            <div className="p-3.5 sm:p-4 pt-2 border-t border-stone-800/80 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              {allRegionalPhases.map((phase) => {
                const isCurrent = currentPhaseName === phase.phaseName;
                return (
                  <div
                    key={phase.phaseName}
                    className={`rounded-lg border p-3 flex flex-col gap-2 text-xs ${
                      isCurrent
                        ? 'border-emerald-500/80 bg-emerald-950/25'
                        : 'border-stone-800 bg-stone-950/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${getRutPhaseBadgeStyle(
                          phase.phaseName
                        )}`}
                      >
                        {phase.phaseName}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-semibold uppercase text-emerald-300">
                          Now
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-stone-300">{phase.dateWindow}</p>
                    <div className="space-y-1.5 text-[11px] text-stone-300 leading-relaxed">
                      <p>
                        <strong className="text-rose-300">Doe Estrus:</strong> {phase.doeEstrusStatus}
                      </p>
                      <p>
                        <strong className="text-amber-300">Buck Rut:</strong> {phase.buckRutActivity}
                      </p>
                      <p>
                        <strong className="text-sky-300">Behavior:</strong> {phase.primaryBehavior}
                      </p>
                      <p>
                        <strong className="text-emerald-300">Best Time:</strong> {phase.bestTimeOfDay}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {loading && (
          <div className="text-center py-16 text-stone-400 text-sm px-4">
            Calculating barometric trends, thermal shifts, and DNR windows for {activeStand.locationLabel}...
          </div>
        )}

        {!loading && error && (
          <div className="bg-rose-950/50 border border-rose-500 text-rose-200 p-4 rounded-lg text-sm">
            Error loading forecast: {error}
          </div>
        )}

        {!loading && !error && forecast[0]?.seasonStatus.isOffSeason && (
          <div className="mb-4 rounded-xl border border-amber-700/50 bg-stone-900/90 px-4 py-3 text-xs text-stone-300 flex flex-wrap items-center justify-between gap-2">
            <span className="leading-snug">
              <strong className="text-amber-200">Off-Season Mode:</strong> Showing live deer
              movement, wind &amp; scouting conditions. Check current Michigan DNR regulations
              before hunting.
            </span>
            <a
              href={forecast[0].seasonStatus.dnrRegulationsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold underline shrink-0"
            >
              <span>Michigan DNR Regs</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {!loading && !error && (
          <div className="space-y-4">
            {forecast.map((day) => (
              <div
                key={day.date}
                className="bg-stone-900/40 border border-stone-800/90 rounded-xl p-3.5 sm:p-5"
              >
                <div className="flex flex-wrap items-start sm:items-center justify-between gap-2.5 mb-3 pb-3 border-b border-stone-800/70">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <Calendar className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-white leading-tight">{day.dayOfWeek}</h2>
                      <p className="text-xs text-stone-400 leading-snug mt-0.5">
                        Sunrise: {day.sunrise} • Sunset: {day.sunset} • {day.rutPhase}
                      </p>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <a
                      href={day.seasonStatus.dnrRegulationsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View official Michigan DNR Deer Hunting Regulations"
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border transition-colors ${
                        !day.seasonStatus.isOffSeason
                          ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300 hover:border-emerald-400 hover:text-emerald-200'
                          : 'bg-stone-800/90 border-stone-600/60 text-stone-300 hover:border-amber-400/60 hover:text-amber-200'
                      }`}
                    >
                      <span>
                        {day.seasonStatus.seasonYearLabel} {day.seasonStatus.seasonName}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
                    </a>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {day.seasonStatus.isOffSeason
                        ? `${day.seasonStatus.weaponType} • DNR Regs ↗`
                        : day.seasonStatus.weaponType}
                    </p>
                  </div>
                </div>

                <DnrLegalHoursBanner hours={day.dnrLegalHours} />
                <DailyWeatherStrip summary={day.dailySummary} />
                <DailyLunarStrip lunar={day.lunar} />
                <RutIntelPanel biology={day.rutBiology} />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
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
        username={authUser?.username ?? null}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onClose={() => setIsManagerOpen(false)}
        onSaveStand={handleSaveStand}
        onDeleteStand={handleDeleteStand}
        onSelectStand={handleSelectStand}
        onResetDefaults={handleResetDefaults}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        guestStands={guestStands}
        guestActiveStandId={guestSelectedStandId}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      <AccountSettingsModal
        isOpen={isAccountModalOpen}
        user={authUser}
        standCount={stands.length}
        onClose={() => setIsAccountModalOpen(false)}
        onAccountDeleted={handleAccountDeleted}
      />
    </main>
  );
}
