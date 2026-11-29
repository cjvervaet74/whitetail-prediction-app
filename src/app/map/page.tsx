// src/app/map/page.tsx
'use client';

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  LocateFixed,
  Sun,
  Sunset,
  X,
  MapPin,
  MapPinPlus,
  Thermometer,
  Wind,
  Gauge,
  ShieldCheck,
  Clock,
  AlertTriangle,
  Plus,
  Check,
  Star,
  Loader2,
  ArrowRight,
  Moon,
  Mountain,
  Satellite,
  Trees,
  Home,
  ExternalLink,
  CloudRain,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  LIVINGSTON_COORDS,
  LandType,
  SitForecast,
  StandProfile,
  degreesToCardinal,
} from '@/lib/huntEngine';
import {
  MICHIGAN_COUNTIES,
  PRIVATE_CUSTOM_AREA_ID,
  findNearbyPublicLand,
  findNearestMichiganCounty,
  formatCountyName,
  getCountyById,
} from '@/lib/michiganLands';
import {
  MapDayOption,
  MapScoredPin,
  MapViewportBounds,
  fetchViewportMapScores,
  getMapDayOptions,
} from '@/lib/mapForecastService';
import { RadarDataset, fetchLiveRadarDataset } from '@/lib/radarService';
import { WindVectorPoint, fetchViewportWindVectors } from '@/lib/windOverlayService';
import { usePersistedStands } from '@/lib/standStorage';
import type { AuthUser } from '@/components/AuthModal';
import type { HuntMapLayerStyle } from '@/components/HuntMapCanvas';

const HuntMapCanvas = dynamic(() => import('@/components/HuntMapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-stone-900 text-stone-400 text-sm">
      <Loader2 className="w-5 h-5 animate-spin mr-2 text-emerald-400" />
      Loading Michigan Hunt Map...
    </div>
  ),
});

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

function getBadgeStyle(rating: SitForecast['rating']): string {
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

const STATIC_DAY_OPTIONS: MapDayOption[] = Array.from({ length: 10 }, (_, offset) => ({
  dayOffset: offset,
  label: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : `Day ${offset + 1}`,
  dateStr: '',
}));

let cachedClientDayOptions: MapDayOption[] | null = null;

function subscribeNoop(): () => void {
  return () => {};
}

function getClientDayOptionsSnapshot(): MapDayOption[] {
  if (!cachedClientDayOptions) {
    cachedClientDayOptions = getMapDayOptions(new Date());
  }
  return cachedClientDayOptions;
}

function getServerDayOptionsSnapshot(): MapDayOption[] {
  return STATIC_DAY_OPTIONS;
}

function createSavedStandId(prefix: string): string {
  const clean = prefix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 6)
      : 'pin';
  return `map-${clean || 'custom'}-${suffix}`;
}

interface DroppedPinFormState {
  name: string;
  userEditedName: boolean;
  countyId: string;
  landType: LandType;
  nearbyAreaId: string | null;
  nearbyAreaName: string | null;
  nearbyDistanceMiles: number | null;
  safeWindDirections: number[];
  badWindDirections: number[];
}

export default function MichiganHuntMapPage() {
  const {
    stands: guestStands,
    selectedStandId: guestSelectedStandId,
    setStands: setGuestStands,
    setSelectedStandId: setGuestSelectedStandId,
  } = usePersistedStands();

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [cloudStands, setCloudStands] = useState<StandProfile[] | null>(null);
  const [cloudActiveStandId, setCloudActiveStandId] = useState<string | null>(null);

  const stands = authUser && cloudStands ? cloudStands : guestStands;
  const selectedStandId =
    authUser && cloudStands
      ? cloudActiveStandId ?? cloudStands[0].id
      : guestSelectedStandId;
  const activeStand = stands.find((s) => s.id === selectedStandId) ?? stands[0];

  const [period, setPeriod] = useState<'Morning' | 'Evening'>('Morning');
  const [dayOffset, setDayOffset] = useState<number>(0);
  const [tileStyle, setTileStyle] = useState<HuntMapLayerStyle>('dark');
  const [bounds, setBounds] = useState<MapViewportBounds | null>(null);
  const [pins, setPins] = useState<MapScoredPin[]>([]);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [loadingPins, setLoadingPins] = useState<boolean>(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [recenterTarget, setRecenterTarget] = useState<{
    lat: number;
    lon: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  // Live Precipitation Radar overlay state
  const [showRadar, setShowRadar] = useState<boolean>(false);
  const [radarDataset, setRadarDataset] = useState<RadarDataset | null>(null);
  const [radarFrameIndex, setRadarFrameIndex] = useState<number | null>(null);
  const [loadingRadar, setLoadingRadar] = useState<boolean>(false);

  // Wind Direction & Scent-Drift overlay state
  const [showWind, setShowWind] = useState<boolean>(false);
  const [windVectors, setWindVectors] = useState<WindVectorPoint[]>([]);
  const [loadingWind, setLoadingWind] = useState<boolean>(false);
  const windFetchCounterRef = useRef<number>(0);

  // Drop Custom Pin placement state
  const [isPlacingPin, setIsPlacingPin] = useState<boolean>(false);
  const [droppedPin, setDroppedPin] = useState<{ lat: number; lon: number } | null>(null);
  const [droppedForm, setDroppedForm] = useState<DroppedPinFormState | null>(null);
  const [savingDroppedPin, setSavingDroppedPin] = useState<boolean>(false);
  const [droppedPinError, setDroppedPinError] = useState<string | null>(null);

  const hasAutoSelectedInitialRef = useRef<boolean>(false);
  const fetchCounterRef = useRef<number>(0);

  const dayOptions = useSyncExternalStore(
    subscribeNoop,
    getClientDayOptionsSnapshot,
    getServerDayOptionsSnapshot
  );

  // Restore authenticated user & cloud stands if logged in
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
          const nextActiveId = standsData.activeStandId ?? standsData.stands[0].id;
          setCloudActiveStandId(nextActiveId);
          const cloudActive =
            standsData.stands.find((s) => s.id === nextActiveId) ?? standsData.stands[0];
          setRecenterTarget({
            lat: cloudActive.lat,
            lon: cloudActive.lon,
            zoom: 11,
            nonce: 1,
          });
        }
      })
      .catch(() => {
        // Stay cleanly in guest mode
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch & auto-refresh live precipitation radar frames every 5 minutes while enabled
  useEffect(() => {
    if (!showRadar) return;
    let isCancelled = false;

    const loadRadar = (forceRefresh = false) => {
      fetchLiveRadarDataset(forceRefresh)
        .then((dataset) => {
          if (isCancelled) return;
          setRadarDataset(dataset);
          setRadarFrameIndex(null);
          setLoadingRadar(false);
        })
        .catch(() => {
          if (!isCancelled) {
            setLoadingRadar(false);
          }
        });
    };

    loadRadar(false);
    const intervalId = setInterval(() => loadRadar(true), 5 * 60 * 1000);

    return () => {
      isCancelled = true;
      clearInterval(intervalId);
    };
  }, [showRadar]);

  const handleToggleRadar = () => {
    setShowRadar((prev) => {
      const next = !prev;
      if (next) {
        setLoadingRadar(true);
      } else {
        setLoadingRadar(false);
      }
      return next;
    });
  };

  const activeRadarFrames = radarDataset?.frames ?? [];
  const effectiveRadarIndex =
    activeRadarFrames.length > 0
      ? radarFrameIndex !== null && radarFrameIndex < activeRadarFrames.length
        ? radarFrameIndex
        : activeRadarFrames.length - 1
      : -1;
  const activeRadarFrame =
    effectiveRadarIndex >= 0 ? activeRadarFrames[effectiveRadarIndex] : null;

  const selectedDateStr = dayOptions[dayOffset]?.dateStr ?? dayOptions[0]?.dateStr ?? '2026-11-15';

  // Sync 4x4 Wind Direction Vectors whenever viewport, dayOffset, or sit period changes
  useEffect(() => {
    if (!showWind || !bounds) return;
    const reqId = ++windFetchCounterRef.current;
    let isCancelled = false;
    const targetDate = new Date(`${selectedDateStr}T12:00:00`);

    fetchViewportWindVectors({
      bounds,
      targetDate,
      targetPeriod: period,
    })
      .then((vectors) => {
        if (isCancelled || reqId !== windFetchCounterRef.current) return;
        setWindVectors(vectors);
        setLoadingWind(false);
      })
      .catch(() => {
        if (isCancelled || reqId !== windFetchCounterRef.current) return;
        setLoadingWind(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [showWind, bounds, selectedDateStr, period]);

  const handleToggleWind = () => {
    setShowWind((prev) => {
      const next = !prev;
      if (next) {
        if (bounds) setLoadingWind(true);
      } else {
        setLoadingWind(false);
        setWindVectors([]);
      }
      return next;
    });
  };

  // Batch score viewport pins whenever bounds, stands, dayOffset, or period change
  useEffect(() => {
    if (!bounds) return;
    const reqId = ++fetchCounterRef.current;

    let isCancelled = false;
    fetchViewportMapScores({
      bounds,
      savedStands: stands,
      dayOffset,
      period,
      maxPins: 28,
    })
      .then((scored) => {
        if (isCancelled || reqId !== fetchCounterRef.current) return;
        setPins(scored);
        setMapError(null);
        setLoadingPins(false);

        if (!hasAutoSelectedInitialRef.current && scored.length > 0) {
          hasAutoSelectedInitialRef.current = true;
          const activePin =
            scored.find((p) => p.id === `stand:${activeStand?.id}`) ?? scored[0];
          setSelectedPinId(activePin.id);
        }
      })
      .catch((err: unknown) => {
        if (isCancelled || reqId !== fetchCounterRef.current) return;
        setMapError(err instanceof Error ? err.message : 'Unable to load map forecast scores');
        setLoadingPins(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [bounds, stands, dayOffset, period, activeStand?.id]);

  const handleBoundsChange = useCallback((nextBounds: MapViewportBounds) => {
    setLoadingPins(true);
    setBounds(nextBounds);
  }, []);

  const handleSelectPin = useCallback((pin: MapScoredPin) => {
    setSelectedPinId(pin.id);
    setSavedNoticeId(null);
  }, []);

  const handleTogglePlacePin = () => {
    if (isPlacingPin) {
      setIsPlacingPin(false);
      setDroppedPin(null);
      setDroppedForm(null);
      setDroppedPinError(null);
    } else {
      setIsPlacingPin(true);
      setSelectedPinId(null);
      setDroppedPin(null);
      setDroppedForm(null);
      setDroppedPinError(null);
    }
  };

  const handleMapClickForPin = useCallback((lat: number, lon: number) => {
    const roundedLat = Number(lat.toFixed(4));
    const roundedLon = Number(lon.toFixed(4));
    const nearestCounty = findNearestMichiganCounty(roundedLat, roundedLon);
    const nearbyPublic = findNearbyPublicLand(roundedLat, roundedLon, 1.5);

    const suggestedName = nearbyPublic
      ? `${nearbyPublic.area.name} Custom Spot`
      : `Custom Stand - ${formatCountyName(nearestCounty)}`;

    setSelectedPinId(null);
    setDroppedPin({ lat: roundedLat, lon: roundedLon });
    setDroppedPinError(null);
    setDroppedForm((prev) => ({
      name: prev?.userEditedName ? prev.name : suggestedName,
      userEditedName: prev?.userEditedName ?? false,
      countyId: nearestCounty.id,
      landType: nearbyPublic ? 'public' : 'private',
      nearbyAreaId: nearbyPublic?.area.id ?? null,
      nearbyAreaName: nearbyPublic?.area.name ?? null,
      nearbyDistanceMiles: nearbyPublic
        ? Number(nearbyPublic.distanceMiles.toFixed(1))
        : null,
      safeWindDirections: prev?.safeWindDirections ?? [270, 315],
      badWindDirections: prev?.badWindDirections ?? [90, 135],
    }));
  }, []);

  const handleCancelDroppedPin = () => {
    setIsPlacingPin(false);
    setDroppedPin(null);
    setDroppedForm(null);
    setDroppedPinError(null);
  };

  const toggleDroppedSafeWind = (deg: number) => {
    setDroppedForm((prev) => {
      if (!prev) return prev;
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

  const toggleDroppedBadWind = (deg: number) => {
    setDroppedForm((prev) => {
      if (!prev) return prev;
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

  const handleSaveDroppedPinStand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!droppedPin || !droppedForm) return;

    const trimmedName = droppedForm.name.trim();
    if (!trimmedName) {
      setDroppedPinError('Please enter a name for your stand.');
      return;
    }

    const county = getCountyById(droppedForm.countyId) ?? findNearestMichiganCounty(droppedPin.lat, droppedPin.lon);
    const isPublicNearby =
      droppedForm.landType === 'public' && droppedForm.nearbyAreaId && droppedForm.nearbyAreaName;

    const locationLabel = isPublicNearby
      ? `${droppedForm.nearbyAreaName} (Custom Pin)`
      : `${droppedForm.landType === 'public' ? 'Public Land' : 'Private Land'} • ${formatCountyName(county)} (${droppedPin.lat.toFixed(3)}°N, ${Math.abs(droppedPin.lon).toFixed(3)}°W)`;

    const newStand: StandProfile = {
      id: createSavedStandId(trimmedName),
      name: trimmedName,
      countyId: county.id,
      areaId: isPublicNearby ? droppedForm.nearbyAreaId! : PRIVATE_CUSTOM_AREA_ID,
      locationLabel,
      lat: droppedPin.lat,
      lon: droppedPin.lon,
      landType: droppedForm.landType,
      safeWindDirections: droppedForm.safeWindDirections,
      badWindDirections: droppedForm.badWindDirections,
    };

    setSavingDroppedPin(true);
    setDroppedPinError(null);
    const nextStands = [...stands, newStand];

    try {
      if (authUser) {
        setCloudStands(nextStands);
        setCloudActiveStandId(newStand.id);
        const res = await fetch('/api/stands', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stands: nextStands, activeStandId: newStand.id }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          setMapError(errBody.error || 'Stand added locally, but cloud sync failed.');
        }
      } else {
        setGuestStands(nextStands);
        setGuestSelectedStandId(newStand.id);
      }

      setIsPlacingPin(false);
      setDroppedPin(null);
      setDroppedForm(null);
      setLoadingPins(true);
      setSelectedPinId(`stand:${newStand.id}`);
    } catch {
      setDroppedPinError('Unable to save stand right now. Please try again.');
    } finally {
      setSavingDroppedPin(false);
    }
  };

  const handleRecenter = () => {
    const lat = activeStand?.lat ?? LIVINGSTON_COORDS.lat;
    const lon = activeStand?.lon ?? LIVINGSTON_COORDS.lon;
    setRecenterTarget((prev) => ({
      lat,
      lon,
      zoom: 11,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    const activePin = pins.find((p) => p.id === `stand:${activeStand?.id}`);
    if (activePin && !isPlacingPin) {
      setSelectedPinId(activePin.id);
    }
  };

  const handleSavePublicPinAsStand = async (pin: MapScoredPin) => {
    const newStand: StandProfile = {
      id: createSavedStandId(pin.areaId),
      name: pin.name,
      countyId: pin.countyId,
      areaId: pin.areaId,
      locationLabel: pin.name,
      lat: pin.lat,
      lon: pin.lon,
      landType: 'public',
      safeWindDirections: [270, 315],
      badWindDirections: [90, 135],
    };

    const nextStands = [...stands, newStand];
    if (authUser) {
      setCloudStands(nextStands);
      setCloudActiveStandId(newStand.id);
      try {
        await fetch('/api/stands', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stands: nextStands, activeStandId: newStand.id }),
        });
      } catch {
        // Optimistic state already updated
      }
    } else {
      setGuestStands(nextStands);
      setGuestSelectedStandId(newStand.id);
    }

    setSavedNoticeId(pin.id);
    setSelectedPinId(`stand:${newStand.id}`);
  };

  const handleActivateSavedStand = async (standId: string) => {
    if (authUser && cloudStands) {
      setCloudActiveStandId(standId);
      try {
        await fetch('/api/stands', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stands: cloudStands, activeStandId: standId }),
        });
      } catch {
        // Ignore network failure on quick switch
      }
    } else {
      setGuestSelectedStandId(standId);
    }
  };

  const selectedPin = !droppedPin ? pins.find((p) => p.id === selectedPinId) ?? null : null;
  const initialCenter: [number, number] = [
    activeStand?.lat ?? LIVINGSTON_COORDS.lat,
    activeStand?.lon ?? LIVINGSTON_COORDS.lon,
  ];

  const selectedActiveSit = selectedPin
    ? period === 'Morning'
      ? selectedPin.morning
      : selectedPin.evening
    : null;

  const isAlreadySavedArea =
    selectedPin &&
    !selectedPin.isSavedStand &&
    stands.some((s) => s.areaId === selectedPin.areaId && s.countyId === selectedPin.countyId);

  const droppedCounty =
    droppedForm ? getCountyById(droppedForm.countyId) ?? MICHIGAN_COUNTIES[0] : null;

  return (
    <main className="flex-1 overflow-x-hidden bg-stone-950 text-stone-100 px-3.5 py-4 sm:p-6 pb-24">
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-3.5">
        {/* Map Controls Bar */}
        <section className="rounded-xl border border-stone-800 bg-stone-900/75 p-3 sm:p-4 flex flex-col gap-2.5">
          {/* Row 1: Hunt Window & Date Controls (left) + Drop Pin & Recenter (right) */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-stone-950 border border-stone-800 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setLoadingPins(true);
                    setPeriod('Morning');
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    period === 'Morning'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                  <span>Morning Sit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoadingPins(true);
                    setPeriod('Evening');
                  }}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    period === 'Evening'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Sunset className="w-3.5 h-3.5 shrink-0" />
                  <span>Evening Sit</span>
                </button>
              </div>

              <select
                aria-label="Select forecast day for map"
                value={dayOffset}
                onChange={(e) => {
                  setLoadingPins(true);
                  setDayOffset(Number(e.target.value));
                }}
                className="min-h-[44px] min-w-[205px] sm:w-[225px] shrink-0 bg-stone-950 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
              >
                {dayOptions.map((opt) => (
                  <option key={opt.dayOffset} value={opt.dayOffset}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlacePin}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  isPlacingPin
                    ? 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white shadow-sm'
                    : 'bg-amber-600 hover:bg-amber-500 border-amber-400/70 text-white shadow-sm'
                }`}
              >
                {isPlacingPin ? (
                  <>
                    <X className="w-4 h-4 shrink-0" />
                    <span>Cancel Pin</span>
                  </>
                ) : (
                  <>
                    <MapPinPlus className="w-4 h-4 shrink-0" />
                    <span>Drop Pin</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleRecenter}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-950 hover:bg-stone-800 border border-stone-700 text-stone-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <LocateFixed className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Recenter</span>
              </button>
            </div>
          </div>

          {/* Row 2: Map Layers (left) + Weather Overlays (right) */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 pt-2.5 border-t border-stone-800/70">
            <div
              role="group"
              aria-label="Map basemap style"
              className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-stone-950 border border-stone-800 shrink-0"
            >
              <button
                type="button"
                onClick={() => setTileStyle('dark')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  tileStyle === 'dark'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5 shrink-0" />
                <span>Dark Map</span>
              </button>
              <button
                type="button"
                onClick={() => setTileStyle('topo')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  tileStyle === 'topo'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Mountain className="w-3.5 h-3.5 shrink-0" />
                <span>Topo</span>
              </button>
              <button
                type="button"
                onClick={() => setTileStyle('satellite')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  tileStyle === 'satellite'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Satellite className="w-3.5 h-3.5 shrink-0" />
                <span>Satellite</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleRadar}
                aria-pressed={showRadar}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  showRadar
                    ? 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white shadow-sm'
                    : 'bg-stone-950 hover:bg-stone-800 border-stone-700 text-stone-200'
                }`}
              >
                {loadingRadar ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <CloudRain
                    className={`w-4 h-4 shrink-0 ${showRadar ? 'text-white' : 'text-sky-400'}`}
                  />
                )}
                <span>Radar</span>
              </button>

              <button
                type="button"
                onClick={handleToggleWind}
                aria-pressed={showWind}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  showWind
                    ? 'bg-cyan-600 hover:bg-cyan-500 border-cyan-400 text-white shadow-sm'
                    : 'bg-stone-950 hover:bg-stone-800 border-stone-700 text-stone-200'
                }`}
              >
                {loadingWind ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Wind
                    className={`w-4 h-4 shrink-0 ${showWind ? 'text-white' : 'text-cyan-400'}`}
                  />
                )}
                <span>Wind</span>
              </button>
            </div>
          </div>

          {/* Row 3: Legend & Viewport Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-stone-800/80 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Prime (78+)
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-lime-600/20 text-lime-300 border border-lime-500/50 font-semibold">
                <span className="w-2 h-2 rounded-full bg-lime-500" />
                Good (60+)
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-600/20 text-amber-300 border border-amber-500/50 font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Fair (40+)
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/20 text-rose-300 border border-rose-500/50 font-semibold">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Poor (&lt;40)
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/50 font-semibold">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                My Stand
              </span>

              {showRadar && (
                <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-950/70 text-sky-200 border border-sky-500/50 font-semibold">
                  <CloudRain className="w-3 h-3 text-sky-400 shrink-0" />
                  <span>
                    Live Radar{activeRadarFrame ? ` • ${activeRadarFrame.timeLabel}` : ''}
                  </span>
                  <span className="text-sky-400/60" aria-hidden="true">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-stone-200">
                    <span>Light</span>
                    <span
                      className="inline-block w-12 h-2 rounded-full bg-gradient-to-r from-sky-400 via-blue-500 via-yellow-400 to-rose-500"
                      aria-hidden="true"
                    />
                    <span>Heavy / Snow</span>
                    <span
                      className="inline-block w-2 h-2 rounded-full bg-cyan-200 border border-sky-300"
                      title="Snow bands"
                      aria-hidden="true"
                    />
                  </span>
                  {activeRadarFrames.length > 1 && (
                    <span className="inline-flex items-center gap-0.5 ml-1">
                      <button
                        type="button"
                        onClick={() =>
                          setRadarFrameIndex(Math.max(0, effectiveRadarIndex - 1))
                        }
                        disabled={effectiveRadarIndex <= 0}
                        aria-label="Previous radar frame"
                        className="p-0.5 rounded hover:bg-sky-800/70 disabled:opacity-35 transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRadarFrameIndex(
                            Math.min(activeRadarFrames.length - 1, effectiveRadarIndex + 1)
                          )
                        }
                        disabled={effectiveRadarIndex >= activeRadarFrames.length - 1}
                        aria-label="Next radar frame"
                        className="p-0.5 rounded hover:bg-sky-800/70 disabled:opacity-35 transition-colors"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              {showWind && (
                <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-950/70 text-cyan-200 border border-cyan-500/50 font-semibold">
                  <Wind className="w-3 h-3 text-cyan-400 shrink-0" />
                  <span>Wind Overlay • Arrows show downwind drift</span>
                  <span className="text-cyan-400/60" aria-hidden="true">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-stone-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                    <span>Safe</span>
                    <span className="w-2 h-2 rounded-full bg-amber-400 ml-0.5" aria-hidden="true" />
                    <span>Neutral</span>
                    <span className="w-2 h-2 rounded-full bg-rose-400 ml-0.5" aria-hidden="true" />
                    <span>Blown</span>
                  </span>
                </div>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 text-stone-400">
              {loadingPins ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                  <span>Scoring visible Michigan lands...</span>
                </>
              ) : (
                <span>
                  {pins.length} {pins.length === 1 ? 'location' : 'locations'} in view • Pan or zoom out to explore MI
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Drop Pin Instruction Banner */}
        {isPlacingPin && (
          <div className="rounded-xl border border-cyan-500/60 bg-cyan-950/40 px-4 py-2.5 text-xs text-cyan-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPinPlus className="w-4 h-4 text-cyan-300 shrink-0" />
              <span className="leading-snug">
                {droppedPin
                  ? 'Pin placed! Drag the glowing marker on the map to fine-tune your exact tree line or ridge, then save below.'
                  : 'Tap anywhere on the map (or switch to Satellite View) to place your stand pin.'}
              </span>
            </div>
            {tileStyle !== 'satellite' && (
              <button
                type="button"
                onClick={() => setTileStyle('satellite')}
                className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline shrink-0"
              >
                Switch to Satellite View
              </button>
            )}
          </div>
        )}

        {mapError && (
          <div className="rounded-lg border border-rose-500/70 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
            {mapError}
          </div>
        )}

        {/* Map Canvas + Floating Desktop / Bottom-Sheet Mobile Drawers */}
        <div className="relative w-full h-[64dvh] sm:h-[70dvh] min-h-[430px] max-h-[760px] rounded-xl border border-stone-800 overflow-hidden bg-stone-900 shadow-2xl">
          <HuntMapCanvas
            initialCenter={initialCenter}
            initialZoom={11}
            pins={pins}
            selectedPinId={selectedPinId}
            tileStyle={tileStyle}
            showRadar={showRadar}
            radarTileUrl={activeRadarFrame?.tileUrl ?? null}
            radarAttribution={radarDataset?.attribution}
            radarMaxNativeZoom={radarDataset?.maxNativeZoom}
            showWind={showWind}
            windVectors={windVectors}
            recenterTarget={recenterTarget}
            isPlacingPin={isPlacingPin}
            droppedPin={droppedPin}
            onBoundsChange={handleBoundsChange}
            onSelectPin={handleSelectPin}
            onMapClickForPin={handleMapClickForPin}
          />

          {/* Save Dropped Pin as Custom Stand Drawer / Sheet */}
          {droppedPin && droppedForm && droppedCounty && (
            <aside
              aria-label="Save Custom Stand Pin"
              className="fixed bottom-0 inset-x-0 z-[1000] md:absolute md:bottom-4 md:right-4 md:left-auto md:w-[430px] max-h-[78dvh] md:max-h-[calc(100%-2rem)] bg-stone-950/95 backdrop-blur-md border-t md:border border-cyan-600/60 rounded-t-2xl md:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-stone-800 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-cyan-300 text-xs font-bold uppercase tracking-wider">
                    <MapPinPlus className="w-4 h-4 shrink-0" />
                    <span>Save Custom Map Pin as Stand</span>
                  </div>
                  <p className="text-[11px] font-mono text-stone-300 mt-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                    {droppedPin.lat.toFixed(4)}° N, {Math.abs(droppedPin.lon).toFixed(4)}° W
                    <span className="text-stone-500 font-sans ml-1">(drag pin to adjust)</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCancelDroppedPin}
                  aria-label="Cancel custom pin"
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={(e) => void handleSaveDroppedPinStand(e)}
                className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 text-xs"
              >
                {droppedPinError && (
                  <div className="rounded-lg border border-rose-500/70 bg-rose-950/60 px-3 py-2 text-rose-200">
                    {droppedPinError}
                  </div>
                )}

                {/* Auto-Detected County & DNR Zone Badge */}
                <div className="rounded-lg bg-stone-900 border border-stone-800 px-3 py-2 flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-emerald-300 font-semibold">
                    {formatCountyName(droppedCounty)} • {droppedCounty.region} • DNR Zone{' '}
                    {droppedCounty.dnrTimeZone}
                    {droppedCounty.isCentralTime ? ' (CT)' : ' (ET)'}
                  </span>
                  {droppedForm.nearbyAreaName && (
                    <span className="text-[11px] text-sky-300">
                      Near {droppedForm.nearbyAreaName} ({droppedForm.nearbyDistanceMiles} mi)
                    </span>
                  )}
                </div>

                {/* Stand Name */}
                <div>
                  <label
                    htmlFor="dropped-stand-name"
                    className="block text-xs font-medium text-stone-300 mb-1"
                  >
                    Stand / Blind Name
                  </label>
                  <input
                    id="dropped-stand-name"
                    type="text"
                    value={droppedForm.name}
                    onChange={(e) =>
                      setDroppedForm((prev) =>
                        prev
                          ? { ...prev, name: e.target.value, userEditedName: true }
                          : prev
                      )
                    }
                    placeholder="e.g., North Oak Ridge Pinch Point"
                    className="w-full min-h-[44px] bg-stone-900 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* County Override Dropdown */}
                <div>
                  <label
                    htmlFor="dropped-county-select"
                    className="block text-xs font-medium text-stone-300 mb-1"
                  >
                    Michigan County (Auto-Detected; Border Override)
                  </label>
                  <select
                    id="dropped-county-select"
                    value={droppedForm.countyId}
                    onChange={(e) =>
                      setDroppedForm((prev) =>
                        prev ? { ...prev, countyId: e.target.value } : prev
                      )
                    }
                    className="w-full min-h-[44px] bg-stone-900 border border-stone-700 text-stone-100 text-base sm:text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500"
                  >
                    {MICHIGAN_COUNTIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {formatCountyName(c)} ({c.region} • DNR Zone {c.dnrTimeZone})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Land Type Toggle */}
                <div>
                  <span className="block text-xs font-medium text-stone-300 mb-1">
                    Land Type {droppedForm.nearbyAreaName ? '(Auto-suggested: Public)' : '(Auto-suggested: Private)'}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDroppedForm((prev) =>
                          prev ? { ...prev, landType: 'private' } : prev
                        )
                      }
                      className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                        droppedForm.landType === 'private'
                          ? 'bg-amber-950/80 border-amber-500 text-amber-200'
                          : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-700'
                      }`}
                    >
                      <Home className="w-3.5 h-3.5 shrink-0" />
                      Private Land
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDroppedForm((prev) =>
                          prev ? { ...prev, landType: 'public' } : prev
                        )
                      }
                      className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                        droppedForm.landType === 'public'
                          ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
                          : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-700'
                      }`}
                    >
                      <Trees className="w-3.5 h-3.5 shrink-0" />
                      Public Land
                    </button>
                  </div>
                </div>

                {/* Safe Winds */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-emerald-300">
                      Safe Wind Directions
                    </span>
                    <span className="text-[11px] text-stone-400">
                      {droppedForm.safeWindDirections.length > 0
                        ? droppedForm.safeWindDirections.map(degreesToCardinal).join(', ')
                        : 'None'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {COMPASS_POINTS.map((pt) => {
                      const active = droppedForm.safeWindDirections.includes(pt.deg);
                      return (
                        <button
                          key={`drop-safe-${pt.label}`}
                          type="button"
                          onClick={() => toggleDroppedSafeWind(pt.deg)}
                          className={`min-h-[44px] rounded-lg border text-xs font-bold transition-colors ${
                            active
                              ? 'bg-emerald-600 border-emerald-400 text-white'
                              : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-600'
                          }`}
                        >
                          {pt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bad Winds */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-rose-300">
                      Bad / Blown Wind Directions
                    </span>
                    <span className="text-[11px] text-stone-400">
                      {droppedForm.badWindDirections.length > 0
                        ? droppedForm.badWindDirections.map(degreesToCardinal).join(', ')
                        : 'None'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {COMPASS_POINTS.map((pt) => {
                      const active = droppedForm.badWindDirections.includes(pt.deg);
                      return (
                        <button
                          key={`drop-bad-${pt.label}`}
                          type="button"
                          onClick={() => toggleDroppedBadWind(pt.deg)}
                          className={`min-h-[44px] rounded-lg border text-xs font-bold transition-colors ${
                            active
                              ? 'bg-rose-600 border-rose-400 text-white'
                              : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-600'
                          }`}
                        >
                          {pt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sticky Footer Actions */}
                <div className="sticky bottom-0 bg-stone-950/95 pt-2.5 pb-1 border-t border-stone-800 flex flex-col-reverse sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={handleCancelDroppedPin}
                    className="min-h-[44px] px-4 py-2 rounded-lg border border-stone-700 text-stone-300 hover:text-white hover:bg-stone-800 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingDroppedPin}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold transition-colors"
                  >
                    {savingDroppedPin ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving Stand...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Save Stand &amp; Set Active</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </aside>
          )}

          {/* Selected Location Detail Drawer / Card */}
          {selectedPin && selectedActiveSit && (
            <aside
              aria-label="Selected Hunting Location Details"
              className="fixed bottom-0 inset-x-0 z-[1000] md:absolute md:bottom-4 md:right-4 md:left-auto md:w-[410px] max-h-[72dvh] md:max-h-[calc(100%-2rem)] bg-stone-950/95 backdrop-blur-md border-t md:border border-stone-700 rounded-t-2xl md:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="flex items-start justify-between gap-2.5 px-4 py-3 border-b border-stone-800 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selectedPin.isSavedStand && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/50">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        My Stand
                      </span>
                    )}
                    <h2 className="text-base font-bold text-white leading-tight break-words">
                      {selectedPin.name}
                    </h2>
                  </div>
                  <p className="text-xs text-emerald-300 font-medium mt-1 leading-snug">
                    {selectedPin.categoryLabel} • {selectedPin.countyName} • DNR Zone{' '}
                    {selectedPin.dnrTimeZone}
                  </p>
                  <p className="text-[11px] font-mono text-stone-400 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-emerald-500 shrink-0" />
                    {selectedPin.lat.toFixed(4)}° N, {Math.abs(selectedPin.lon).toFixed(4)}° W
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPinId(null)}
                  aria-label="Close location details"
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 text-xs">
                {/* Morning & Evening Sit Score Tiles */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPeriod('Morning')}
                    className={`text-left rounded-lg border p-2.5 transition-colors ${
                      period === 'Morning'
                        ? 'border-emerald-500/80 bg-stone-900'
                        : 'border-stone-800 bg-stone-900/50 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-[11px] font-semibold uppercase text-stone-400">
                        Morning Sit
                      </span>
                      <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    </div>
                    <div
                      className={`inline-block px-2 py-0.5 rounded-full border text-xs font-bold ${getBadgeStyle(
                        selectedPin.morning.rating
                      )}`}
                    >
                      {selectedPin.morning.rating === 'Closed'
                        ? 'Closed'
                        : `${selectedPin.morning.score}/100 • ${selectedPin.morning.rating}`}
                    </div>
                    <p className="text-[10px] text-stone-500 mt-1">
                      {selectedPin.morning.startTime} – {selectedPin.morning.endTime}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPeriod('Evening')}
                    className={`text-left rounded-lg border p-2.5 transition-colors ${
                      period === 'Evening'
                        ? 'border-emerald-500/80 bg-stone-900'
                        : 'border-stone-800 bg-stone-900/50 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-[11px] font-semibold uppercase text-stone-400">
                        Evening Sit
                      </span>
                      <Sunset className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    </div>
                    <div
                      className={`inline-block px-2 py-0.5 rounded-full border text-xs font-bold ${getBadgeStyle(
                        selectedPin.evening.rating
                      )}`}
                    >
                      {selectedPin.evening.rating === 'Closed'
                        ? 'Closed'
                        : `${selectedPin.evening.score}/100 • ${selectedPin.evening.rating}`}
                    </div>
                    <p className="text-[10px] text-stone-500 mt-1">
                      {selectedPin.evening.startTime} – {selectedPin.evening.endTime}
                    </p>
                  </button>
                </div>

                {/* Clickable Michigan DNR Season Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={selectedPin.seasonStatus.dnrRegulationsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="View official Michigan DNR Deer Hunting Regulations"
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border transition-colors ${
                      !selectedPin.seasonStatus.isOffSeason
                        ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300 hover:border-emerald-400 hover:text-emerald-200'
                        : 'bg-stone-800/90 border-stone-600/60 text-stone-300 hover:border-amber-400/60 hover:text-amber-200'
                    }`}
                  >
                    <span>
                      {selectedPin.seasonStatus.seasonYearLabel}{' '}
                      {selectedPin.seasonStatus.seasonName}
                    </span>
                    <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
                  </a>
                  <span className="text-[11px] text-stone-400">
                    {selectedPin.seasonStatus.weaponType}
                  </span>
                </div>

                {/* DNR Legal Shooting Hours */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg bg-amber-950/35 border border-amber-700/50 text-amber-100">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    DNR Zone {selectedPin.dnrLegalHours.zone} (+
                    {selectedPin.dnrLegalHours.offsetMinutes}m)
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    {selectedPin.dnrLegalHours.legalStart.replace(/ (ET|CT)$/, '')} –{' '}
                    {selectedPin.dnrLegalHours.legalStop}
                  </span>
                </div>

                {/* Key Weather & Wind Summary */}
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-stone-900/90 border border-stone-800 p-2.5 text-stone-200">
                  <div className="flex items-start gap-1.5 min-w-0">
                    <Thermometer className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold leading-tight">{selectedActiveSit.tempF}°F</p>
                      <p className="text-[10px] text-stone-400">
                        Feels {selectedActiveSit.feelsLikeF}°F
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5 min-w-0">
                    <Wind className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold leading-tight">
                        {selectedActiveSit.windCardinal} {selectedActiveSit.windSpeedMph} mph
                      </p>
                      <p className="text-[10px] text-stone-400">
                        Gusts {selectedActiveSit.windGustsMph} mph
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-1.5 min-w-0">
                    <Gauge className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold leading-tight">
                        {selectedActiveSit.pressureInHg}&quot;
                      </p>
                      <p className="text-[10px] text-stone-400">
                        {selectedActiveSit.pressureTrend}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Top Prediction Reasons */}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-1.5">
                    {period} Sit Key Factors
                  </p>
                  <ul className="space-y-1">
                    {selectedActiveSit.reasons.map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-1.5 text-stone-300 leading-snug">
                        {reason.startsWith('WARNING') ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                        ) : (
                          <span className="text-emerald-500 mt-0.5">•</span>
                        )}
                        <span
                          className={
                            reason.startsWith('WARNING') ? 'text-rose-300 font-medium' : ''
                          }
                        >
                          {reason}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Quick Action Button */}
                <div className="pt-2 border-t border-stone-800 flex flex-col sm:flex-row gap-2">
                  {selectedPin.isSavedStand && selectedPin.stand ? (
                    <Link
                      href="/"
                      onClick={() => {
                        if (selectedPin.stand) {
                          void handleActivateSavedStand(selectedPin.stand.id);
                        }
                      }}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2 transition-colors"
                    >
                      <span>Open 10-Day Forecast for Stand</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSavePublicPinAsStand(selectedPin)}
                      disabled={savedNoticeId === selectedPin.id}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white text-xs font-bold px-3.5 py-2 transition-colors"
                    >
                      {savedNoticeId === selectedPin.id ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Saved to My Stands</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>
                            {isAlreadySavedArea
                              ? '+ Save Another Stand Here'
                              : '+ Save as My Stand'}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}
