// src/lib/mapForecastService.ts
import * as SunCalc from 'suncalc';
import {
  DnrLegalHours,
  SeasonInfo,
  SitForecast,
  StandProfile,
  calculateSitScore,
  getDnrLegalShootingHours,
  getLunarPhaseName,
  getMichiganSeason,
} from './huntEngine';
import {
  DEFAULT_COUNTY_ID,
  DnrTimeZone,
  MICHIGAN_COUNTIES,
  MICHIGAN_PUBLIC_LANDS,
  MichiganRegion,
  formatCountyName,
  getCountyById,
  getMichiganTimeZone,
  resolveStandLocation,
} from './michiganLands';

export interface MapViewportBounds {
  north: number;
  south: number;
  east: number;
  west: number;
  centerLat: number;
  centerLon: number;
}

export interface MapDayOption {
  dayOffset: number; // 0 = Today .. 9 = Day 10
  label: string;
  dateStr: string;
}

export interface MapScoredPin {
  id: string;
  name: string;
  categoryLabel: string;
  isSavedStand: boolean;
  stand?: StandProfile;
  countyId: string;
  countyName: string;
  region: MichiganRegion;
  dnrTimeZone: DnrTimeZone;
  isCentralTime: boolean;
  areaId: string;
  lat: number;
  lon: number;
  morning: SitForecast;
  evening: SitForecast;
  seasonStatus: SeasonInfo;
  dnrLegalHours: DnrLegalHours;
  activeSit: SitForecast;
}

interface MapCandidate {
  id: string;
  name: string;
  categoryLabel: string;
  isSavedStand: boolean;
  stand: StandProfile;
  countyId: string;
  countyName: string;
  region: MichiganRegion;
  dnrTimeZone: DnrTimeZone;
  isCentralTime: boolean;
  areaId: string;
  lat: number;
  lon: number;
  distSq: number;
}

interface OpenMeteoBatchHourly {
  time: string[];
  temperature_2m: number[];
  apparent_temperature: number[];
  relative_humidity_2m: number[];
  precipitation_probability: number[];
  precipitation: number[];
  snowfall: number[];
  snow_depth: number[];
  weather_code: number[];
  cloud_cover: number[];
  surface_pressure: number[];
  wind_speed_10m: number[];
  wind_direction_10m: number[];
  wind_gusts_10m: number[];
}

interface CachedHourlyEntry {
  fetchedAt: number;
  hourly: OpenMeteoBatchHourly;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const hourlyCache = new Map<string, CachedHourlyEntry>();

function coordKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

function formatLocalTime(date: Date, timeZone: string): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
}

function getUtcOffsetMinutes(date: Date, timeZone: string, fallbackMinutes: number): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (!tzPart) return fallbackMinutes;
    const match = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
    if (!match) return fallbackMinutes;
    const sign = match[1] === '+' ? 1 : -1;
    const hours = Number.parseInt(match[2], 10);
    const mins = match[3] ? Number.parseInt(match[3], 10) : 0;
    return sign * (hours * 60 + mins);
  } catch {
    return fallbackMinutes;
  }
}

function formatOffsetString(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

export function getMapDayOptions(baseDate = new Date()): MapDayOption[] {
  const options: MapDayOption[] = [];
  for (let offset = 0; offset < 10; offset++) {
    const d = new Date(baseDate.getTime() + offset * 86400000);
    const dateStr = d.toLocaleDateString('en-CA', { timeZone: 'America/Detroit' });
    const shortDate = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'America/Detroit',
    });
    const label =
      offset === 0
        ? `Today (${shortDate})`
        : offset === 1
        ? `Tomorrow (${shortDate})`
        : shortDate;
    options.push({ dayOffset: offset, label, dateStr });
  }
  return options;
}

function buildCandidatesInBounds(
  bounds: MapViewportBounds,
  savedStands: StandProfile[],
  maxPins: number
): MapCandidate[] {
  const latSpan = Math.max(0.15, bounds.north - bounds.south);
  const lonSpan = Math.max(0.15, bounds.east - bounds.west);
  const padLat = latSpan * 0.08;
  const padLon = lonSpan * 0.08;

  const isInBounds = (lat: number, lon: number) =>
    lat >= bounds.south - padLat &&
    lat <= bounds.north + padLat &&
    lon >= bounds.west - padLon &&
    lon <= bounds.east + padLon;

  const distSqToCenter = (lat: number, lon: number) => {
    const dLat = lat - bounds.centerLat;
    const dLon = (lon - bounds.centerLon) * Math.cos((bounds.centerLat * Math.PI) / 180);
    return dLat * dLat + dLon * dLon;
  };

  const standCandidates: MapCandidate[] = [];
  const savedCoordKeys = new Set<string>();

  for (const stand of savedStands) {
    if (!isInBounds(stand.lat, stand.lon)) continue;
    const { county, area } = resolveStandLocation(stand.countyId, stand.areaId);
    savedCoordKeys.add(coordKey(stand.lat, stand.lon));
    standCandidates.push({
      id: `stand:${stand.id}`,
      name: stand.name,
      categoryLabel: area ? area.category : 'Private Stand',
      isSavedStand: true,
      stand,
      countyId: county.id,
      countyName: formatCountyName(county),
      region: county.region,
      dnrTimeZone: county.dnrTimeZone,
      isCentralTime: Boolean(county.isCentralTime),
      areaId: stand.areaId,
      lat: stand.lat,
      lon: stand.lon,
      distSq: distSqToCenter(stand.lat, stand.lon),
    });
  }

  standCandidates.sort((a, b) => a.distSq - b.distSq);

  const publicCandidates: MapCandidate[] = [];
  for (const area of MICHIGAN_PUBLIC_LANDS) {
    if (!isInBounds(area.lat, area.lon)) continue;
    const primaryCounty =
      getCountyById(area.countyIds[0] ?? DEFAULT_COUNTY_ID) ?? MICHIGAN_COUNTIES[0];

    const syntheticStand: StandProfile = {
      id: `public-${area.id}`,
      name: area.name,
      countyId: primaryCounty.id,
      areaId: area.id,
      locationLabel: area.name,
      lat: area.lat,
      lon: area.lon,
      landType: 'public',
      safeWindDirections: [],
      badWindDirections: [],
    };

    publicCandidates.push({
      id: `public:${area.id}`,
      name: area.name,
      categoryLabel: area.category,
      isSavedStand: false,
      stand: syntheticStand,
      countyId: primaryCounty.id,
      countyName: formatCountyName(primaryCounty),
      region: primaryCounty.region,
      dnrTimeZone: primaryCounty.dnrTimeZone,
      isCentralTime: Boolean(primaryCounty.isCentralTime),
      areaId: area.id,
      lat: area.lat,
      lon: area.lon,
      distSq: distSqToCenter(area.lat, area.lon),
    });
  }

  publicCandidates.sort((a, b) => a.distSq - b.distSq);

  // Saved stands always take priority, followed by closest DNR public lands up to maxPins
  const combined: MapCandidate[] = [...standCandidates];
  for (const candidate of publicCandidates) {
    if (combined.length >= maxPins) break;
    // Skip duplicate public pin directly underneath a saved stand at identical coordinates
    const hasExactOverlap =
      savedCoordKeys.has(coordKey(candidate.lat, candidate.lon)) &&
      standCandidates.some((s) => s.areaId === candidate.areaId);
    if (hasExactOverlap) continue;
    combined.push(candidate);
  }

  return combined.slice(0, maxPins);
}

async function fetchMissingBatchWeather(candidates: MapCandidate[]): Promise<void> {
  const now = Date.now();
  const uniqueMissing = new Map<string, { lat: number; lon: number }>();

  for (const c of candidates) {
    const key = coordKey(c.lat, c.lon);
    const cached = hourlyCache.get(key);
    if (!cached || now - cached.fetchedAt > CACHE_TTL_MS) {
      if (!uniqueMissing.has(key)) {
        uniqueMissing.set(key, { lat: c.lat, lon: c.lon });
      }
    }
  }

  if (uniqueMissing.size === 0) return;

  const entries = Array.from(uniqueMissing.entries());
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set(
    'latitude',
    entries.map(([, pt]) => pt.lat.toFixed(4)).join(',')
  );
  url.searchParams.set(
    'longitude',
    entries.map(([, pt]) => pt.lon.toFixed(4)).join(',')
  );
  url.searchParams.set(
    'hourly',
    'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,snowfall,snow_depth,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m'
  );
  url.searchParams.set('temperature_unit', 'fahrenheit');
  url.searchParams.set('wind_speed_unit', 'mph');
  url.searchParams.set('timezone', 'America/Detroit');
  url.searchParams.set('past_days', '1');
  url.searchParams.set('forecast_days', '10');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Batch Open-Meteo request failed (${res.status})`);
  }

  const rawJson: unknown = await res.json();
  const results = (Array.isArray(rawJson) ? rawJson : [rawJson]) as Array<{
    hourly?: OpenMeteoBatchHourly;
  }>;

  const fetchedAt = Date.now();
  entries.forEach(([key], index) => {
    const hourly = results[index]?.hourly;
    if (hourly) {
      hourlyCache.set(key, { fetchedAt, hourly });
    }
  });
}

function scoreCandidateForDay(
  candidate: MapCandidate,
  hourly: OpenMeteoBatchHourly,
  dayOffset: number,
  period: 'Morning' | 'Evening'
): MapScoredPin {
  const clampedOffset = Math.max(0, Math.min(9, dayOffset));
  const dayIdx = clampedOffset + 1; // index 0 is past_days=1 yesterday
  const baseHourIdx = dayIdx * 24;
  const dateStr = hourly.time[baseHourIdx]?.split('T')[0] ?? new Date().toISOString().split('T')[0];

  const timeZone = getMichiganTimeZone(candidate.countyId);
  const fallbackOffsetMinutes = candidate.isCentralTime ? -360 : -300;
  const probeDate = new Date(`${dateStr}T12:00:00Z`);
  const utcOffsetMinutes = getUtcOffsetMinutes(probeDate, timeZone, fallbackOffsetMinutes);
  const offsetStr = formatOffsetString(utcOffsetMinutes);
  const dateObj = new Date(`${dateStr}T12:00:00${offsetStr}`);

  const dnrLegalHours = getDnrLegalShootingHours(
    dateObj,
    candidate.dnrTimeZone,
    candidate.isCentralTime
  );
  const morningEnd = new Date(dnrLegalHours.legalStartMs + 210 * 60000);
  const eveningStart = new Date(dnrLegalHours.legalStopMs - 180 * 60000);

  // Lunar context for solunar sit bonuses
  const illum = SunCalc.getMoonIllumination(dateObj);
  const illuminationPct = Math.round(illum.fraction * 100);
  const phaseName = getLunarPhaseName(illum.phase);
  const moonTimes = SunCalc.getMoonTimes(dateObj, candidate.lat, candidate.lon, utcOffsetMinutes);

  const sharedLunar = {
    phaseName,
    illuminationPct,
    overheadTransitMs: moonTimes.transit?.getTime(),
    overheadTransitLabel: moonTimes.transit ? formatLocalTime(moonTimes.transit, timeZone) : undefined,
    underfootTransitMs: moonTimes.lowerTransit?.getTime(),
    underfootTransitLabel: moonTimes.lowerTransit
      ? formatLocalTime(moonTimes.lowerTransit, timeZone)
      : undefined,
    moonriseMs: moonTimes.rise?.getTime(),
    moonriseLabel: moonTimes.rise ? formatLocalTime(moonTimes.rise, timeZone) : undefined,
    moonsetMs: moonTimes.set?.getTime(),
    moonsetLabel: moonTimes.set ? formatLocalTime(moonTimes.set, timeZone) : undefined,
  };

  const amIdx = baseHourIdx + 8;
  const amPrevDayIdx = amIdx - 24;
  const amSixHoursAgoIdx = amIdx - 6;

  const pmIdx = baseHourIdx + 17;
  const pmPrevDayIdx = pmIdx - 24;
  const pmSixHoursAgoIdx = pmIdx - 6;

  const hpaToInHg = (hpa: number) => hpa * 0.02953;
  const metersToInches = (m: number) => (m || 0) * 39.3701;

  const morning = calculateSitScore({
    date: dateObj,
    period: 'Morning',
    startTime: dnrLegalHours.legalStart,
    endTime: `${formatLocalTime(morningEnd, timeZone)} ${dnrLegalHours.timezoneLabel}`,
    tempF: hourly.temperature_2m[amIdx],
    feelsLikeF: hourly.apparent_temperature[amIdx] ?? hourly.temperature_2m[amIdx],
    tempDelta24h: hourly.temperature_2m[amIdx] - hourly.temperature_2m[amPrevDayIdx],
    pressureInHg: hpaToInHg(hourly.surface_pressure[amIdx]),
    pressureChange6h:
      hpaToInHg(hourly.surface_pressure[amIdx]) - hpaToInHg(hourly.surface_pressure[amSixHoursAgoIdx]),
    windSpeedMph: hourly.wind_speed_10m[amIdx],
    windGustsMph: hourly.wind_gusts_10m[amIdx] ?? hourly.wind_speed_10m[amIdx],
    windDirDegrees: hourly.wind_direction_10m[amIdx],
    weatherCode: hourly.weather_code[amIdx] ?? 0,
    cloudCoverPct: hourly.cloud_cover[amIdx] ?? 0,
    humidityPct: hourly.relative_humidity_2m[amIdx] ?? 0,
    precipProb: hourly.precipitation_probability[amIdx] ?? 0,
    precipMm: hourly.precipitation[amIdx] ?? 0,
    snowfallCm: hourly.snowfall[amIdx] ?? 0,
    snowDepthInches: metersToInches(hourly.snow_depth[amIdx]),
    lunar: {
      ...sharedLunar,
      sitStartMs: dnrLegalHours.legalStartMs,
      sitEndMs: morningEnd.getTime(),
    },
    stand: candidate.stand,
  });

  const evening = calculateSitScore({
    date: dateObj,
    period: 'Evening',
    startTime: `${formatLocalTime(eveningStart, timeZone)} ${dnrLegalHours.timezoneLabel}`,
    endTime: dnrLegalHours.legalStop,
    tempF: hourly.temperature_2m[pmIdx],
    feelsLikeF: hourly.apparent_temperature[pmIdx] ?? hourly.temperature_2m[pmIdx],
    tempDelta24h: hourly.temperature_2m[pmIdx] - hourly.temperature_2m[pmPrevDayIdx],
    pressureInHg: hpaToInHg(hourly.surface_pressure[pmIdx]),
    pressureChange6h:
      hpaToInHg(hourly.surface_pressure[pmIdx]) - hpaToInHg(hourly.surface_pressure[pmSixHoursAgoIdx]),
    windSpeedMph: hourly.wind_speed_10m[pmIdx],
    windGustsMph: hourly.wind_gusts_10m[pmIdx] ?? hourly.wind_speed_10m[pmIdx],
    windDirDegrees: hourly.wind_direction_10m[pmIdx],
    weatherCode: hourly.weather_code[pmIdx] ?? 0,
    cloudCoverPct: hourly.cloud_cover[pmIdx] ?? 0,
    humidityPct: hourly.relative_humidity_2m[pmIdx] ?? 0,
    precipProb: hourly.precipitation_probability[pmIdx] ?? 0,
    precipMm: hourly.precipitation[pmIdx] ?? 0,
    snowfallCm: hourly.snowfall[pmIdx] ?? 0,
    snowDepthInches: metersToInches(hourly.snow_depth[pmIdx]),
    lunar: {
      ...sharedLunar,
      sitStartMs: eveningStart.getTime(),
      sitEndMs: dnrLegalHours.legalStopMs,
    },
    stand: candidate.stand,
  });

  return {
    id: candidate.id,
    name: candidate.name,
    categoryLabel: candidate.categoryLabel,
    isSavedStand: candidate.isSavedStand,
    stand: candidate.isSavedStand ? candidate.stand : undefined,
    countyId: candidate.countyId,
    countyName: candidate.countyName,
    region: candidate.region,
    dnrTimeZone: candidate.dnrTimeZone,
    isCentralTime: candidate.isCentralTime,
    areaId: candidate.areaId,
    lat: candidate.lat,
    lon: candidate.lon,
    morning,
    evening,
    seasonStatus: getMichiganSeason(dateObj, candidate.region),
    dnrLegalHours,
    activeSit: period === 'Morning' ? morning : evening,
  };
}

export async function fetchViewportMapScores(params: {
  bounds: MapViewportBounds;
  savedStands: StandProfile[];
  dayOffset: number;
  period: 'Morning' | 'Evening';
  maxPins?: number;
}): Promise<MapScoredPin[]> {
  const candidates = buildCandidatesInBounds(
    params.bounds,
    params.savedStands,
    params.maxPins ?? 28
  );

  if (candidates.length === 0) return [];

  await fetchMissingBatchWeather(candidates);

  const scoredPins: MapScoredPin[] = [];
  for (const candidate of candidates) {
    const cached = hourlyCache.get(coordKey(candidate.lat, candidate.lon));
    if (!cached) continue;
    scoredPins.push(
      scoreCandidateForDay(candidate, cached.hourly, params.dayOffset, params.period)
    );
  }

  return scoredPins;
}
