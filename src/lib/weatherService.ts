// src/lib/weatherService.ts
import * as SunCalc from 'suncalc';
import {
  LIVINGSTON_COORDS,
  StandProfile,
  DayForecast,
  DailyWeatherSummary,
  LunarData,
  decodeWmoWeatherCode,
  getDnrLegalShootingHours,
  getLunarPhaseName,
  getMichiganSeason,
  getRutBiologyDetails,
  getRutPhase,
  calculateSitScore,
} from './huntEngine';
import {
  DnrTimeZone,
  MICHIGAN_COUNTIES,
  getMichiganTimeZone,
  MichiganRegion,
} from './michiganLands';

interface OpenMeteoHourly {
  time: string[];
  temperature_2m: number[];
  apparent_temperature: number[];
  relative_humidity_2m: number[];
  precipitation_probability: number[];
  precipitation: number[]; // mm
  snowfall: number[]; // cm
  snow_depth: number[]; // meters
  weather_code: number[];
  cloud_cover: number[]; // %
  surface_pressure: number[]; // hPa
  wind_speed_10m: number[];
  wind_direction_10m: number[];
  wind_gusts_10m: number[];
}

interface OpenMeteoDaily {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  apparent_temperature_max: number[];
  apparent_temperature_min: number[];
  precipitation_probability_max: number[];
  precipitation_sum: number[]; // mm
  snowfall_sum: number[]; // cm
  wind_gusts_10m_max: number[];
}

function formatTime(date: Date, timeZone: string): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
}

/**
 * Returns the UTC offset in minutes (positive east of UTC, e.g. -300 for EST, -240 for EDT)
 * for a given date and IANA time zone.
 */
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

/**
 * Scans SunCalc.getMoonPosition in 10-minute increments across the local civil day
 * to pinpoint exact peak altitude (Overhead Transit) and trough altitude (Underfoot Transit)
 * as a rock-solid fallback whenever meridian transits wrap past midnight.
 */
function scanMoonTransitsFallback(
  localMidnight: Date,
  lat: number,
  lon: number
): { overhead: Date; underfoot: Date } {
  let maxAlt = -Infinity;
  let minAlt = Infinity;
  let overhead = localMidnight;
  let underfoot = localMidnight;

  const startMs = localMidnight.getTime();
  for (let mins = 0; mins < 24 * 60; mins += 10) {
    const sample = new Date(startMs + mins * 60000);
    const pos = SunCalc.getMoonPosition(sample, lat, lon);
    if (pos.altitude > maxAlt) {
      maxAlt = pos.altitude;
      overhead = sample;
    }
    if (pos.altitude < minAlt) {
      minAlt = pos.altitude;
      underfoot = sample;
    }
  }

  return { overhead, underfoot };
}

function computeDailyLunar(
  dateStr: string,
  dateObj: Date,
  lat: number,
  lon: number,
  timeZone: string,
  utcOffsetMinutes: number
): {
  lunarData: LunarData;
  overheadDate: Date;
  underfootDate: Date;
  moonriseDate?: Date;
  moonsetDate?: Date;
} {
  const illum = SunCalc.getMoonIllumination(dateObj);
  const illuminationPct = Math.round(illum.fraction * 100);
  const phaseName = getLunarPhaseName(illum.phase);

  const moonTimes = SunCalc.getMoonTimes(dateObj, lat, lon, utcOffsetMinutes);
  const moonriseDate = moonTimes.rise;
  const moonsetDate = moonTimes.set;

  let overheadDate = moonTimes.transit;
  let underfootDate = moonTimes.lowerTransit;

  if (!overheadDate || !underfootDate) {
    const offsetStr = formatOffsetString(utcOffsetMinutes);
    const localMidnight = new Date(`${dateStr}T00:00:00${offsetStr}`);
    const scanned = scanMoonTransitsFallback(localMidnight, lat, lon);
    overheadDate = overheadDate ?? scanned.overhead;
    underfootDate = underfootDate ?? scanned.underfoot;
  }

  const lunarData: LunarData = {
    phaseName,
    illuminationPct,
    moonrise: moonriseDate ? formatTime(moonriseDate, timeZone) : 'None today',
    moonset: moonsetDate ? formatTime(moonsetDate, timeZone) : 'None today',
    overheadTransit: formatTime(overheadDate, timeZone),
    underfootTransit: formatTime(underfootDate, timeZone),
  };

  return {
    lunarData,
    overheadDate,
    underfootDate,
    moonriseDate,
    moonsetDate,
  };
}

export async function fetch10DayHuntForecast(stand: StandProfile): Promise<DayForecast[]> {
  const lat = Number.isFinite(stand.lat) ? stand.lat : LIVINGSTON_COORDS.lat;
  const lon = Number.isFinite(stand.lon) ? stand.lon : LIVINGSTON_COORDS.lon;
  const county = MICHIGAN_COUNTIES.find((c) => c.id === stand.countyId);
  const region: MichiganRegion = county?.region ?? 'SLP';
  const dnrTimeZone: DnrTimeZone = county?.dnrTimeZone ?? 'A';
  const isCentralTime = Boolean(county?.isCentralTime);
  const timeZone = getMichiganTimeZone(stand.countyId);
  const fallbackOffsetMinutes = timeZone === 'America/Chicago' ? -360 : -300;

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lat.toString());
  url.searchParams.set('longitude', lon.toString());
  url.searchParams.set(
    'hourly',
    'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,snowfall,snow_depth,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m'
  );
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_gusts_10m_max'
  );
  url.searchParams.set('temperature_unit', 'fahrenheit');
  url.searchParams.set('wind_speed_unit', 'mph');
  url.searchParams.set('timezone', timeZone);
  url.searchParams.set('past_days', '1');
  url.searchParams.set('forecast_days', '10');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch Open-Meteo weather data (${res.status})`);
  }

  const data = await res.json();
  const hourly: OpenMeteoHourly = data.hourly;
  const daily: OpenMeteoDaily = data.daily;

  const forecasts: DayForecast[] = [];

  const hpaToInHg = (hpa: number) => hpa * 0.02953;
  const metersToInches = (m: number) => (m || 0) * 39.3701;
  const mmToInches = (mm: number) => Number(((mm || 0) / 25.4).toFixed(2));
  const cmToInches = (cm: number) => Number(((cm || 0) / 2.54).toFixed(1));

  // Loop through the 10 forecast days (index 1..10; index 0 is yesterday for 24h deltas)
  for (let dayIdx = 1; dayIdx <= 10; dayIdx++) {
    const baseHourIdx = dayIdx * 24;
    const dateStr = hourly.time[baseHourIdx].split('T')[0];
    const probeDate = new Date(`${dateStr}T12:00:00Z`);
    const utcOffsetMinutes = getUtcOffsetMinutes(probeDate, timeZone, fallbackOffsetMinutes);
    const offsetStr = formatOffsetString(utcOffsetMinutes);
    const dateObj = new Date(`${dateStr}T12:00:00${offsetStr}`);

    const sunTimes = SunCalc.getTimes(dateObj, lat, lon, 0, utcOffsetMinutes);
    const sunrise = sunTimes.sunrise ?? new Date(`${dateStr}T07:30:00${offsetStr}`);
    const sunset = sunTimes.sunset ?? new Date(`${dateStr}T17:30:00${offsetStr}`);

    const dnrLegalHours = getDnrLegalShootingHours(dateObj, dnrTimeZone, isCentralTime);
    const morningStart = new Date(dnrLegalHours.legalStartMs);
    const morningEnd = new Date(dnrLegalHours.legalStartMs + 210 * 60000);
    const eveningStart = new Date(dnrLegalHours.legalStopMs - 180 * 60000);
    const eveningEnd = new Date(dnrLegalHours.legalStopMs);

    const { lunarData, overheadDate, underfootDate, moonriseDate, moonsetDate } =
      computeDailyLunar(dateStr, dateObj, lat, lon, timeZone, utcOffsetMinutes);

    // Sample Morning Sit (~8:00 AM local -> offset +8)
    const amIdx = baseHourIdx + 8;
    const amPrevDayIdx = amIdx - 24;
    const amSixHoursAgoIdx = amIdx - 6;

    // Sample Evening Sit (~5:00 PM local -> offset +17)
    const pmIdx = baseHourIdx + 17;
    const pmPrevDayIdx = pmIdx - 24;
    const pmSixHoursAgoIdx = pmIdx - 6;

    const amSnowDepth = metersToInches(hourly.snow_depth[amIdx]);
    const pmSnowDepth = metersToInches(hourly.snow_depth[pmIdx]);

    const sharedLunarEvents = {
      phaseName: lunarData.phaseName,
      illuminationPct: lunarData.illuminationPct,
      overheadTransitMs: overheadDate.getTime(),
      overheadTransitLabel: lunarData.overheadTransit,
      underfootTransitMs: underfootDate.getTime(),
      underfootTransitLabel: lunarData.underfootTransit,
      moonriseMs: moonriseDate?.getTime(),
      moonriseLabel: moonriseDate ? lunarData.moonrise : undefined,
      moonsetMs: moonsetDate?.getTime(),
      moonsetLabel: moonsetDate ? lunarData.moonset : undefined,
    };

    const morning = calculateSitScore({
      date: dateObj,
      period: 'Morning',
      startTime: dnrLegalHours.legalStart,
      endTime: `${formatTime(morningEnd, timeZone)} ${dnrLegalHours.timezoneLabel}`,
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
      snowDepthInches: amSnowDepth,
      lunar: {
        ...sharedLunarEvents,
        sitStartMs: morningStart.getTime(),
        sitEndMs: morningEnd.getTime(),
      },
      stand,
    });

    const evening = calculateSitScore({
      date: dateObj,
      period: 'Evening',
      startTime: `${formatTime(eveningStart, timeZone)} ${dnrLegalHours.timezoneLabel}`,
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
      snowDepthInches: pmSnowDepth,
      lunar: {
        ...sharedLunarEvents,
        sitStartMs: eveningStart.getTime(),
        sitEndMs: eveningEnd.getTime(),
      },
      stand,
    });

    const dailyDecoded = decodeWmoWeatherCode(daily?.weather_code?.[dayIdx] ?? hourly.weather_code[amIdx] ?? 0);
    const dailySummary: DailyWeatherSummary = {
      conditionLabel: dailyDecoded.label,
      conditionCategory: dailyDecoded.category,
      highTempF: Math.round(daily?.temperature_2m_max?.[dayIdx] ?? Math.max(morning.tempF, evening.tempF)),
      lowTempF: Math.round(daily?.temperature_2m_min?.[dayIdx] ?? Math.min(morning.tempF, evening.tempF)),
      feelsLikeHighF: Math.round(
        daily?.apparent_temperature_max?.[dayIdx] ?? Math.max(morning.feelsLikeF, evening.feelsLikeF)
      ),
      feelsLikeLowF: Math.round(
        daily?.apparent_temperature_min?.[dayIdx] ?? Math.min(morning.feelsLikeF, evening.feelsLikeF)
      ),
      precipProbMax: Math.round(
        daily?.precipitation_probability_max?.[dayIdx] ?? Math.max(morning.precipProb, evening.precipProb)
      ),
      precipInchesSum: mmToInches(daily?.precipitation_sum?.[dayIdx] ?? 0),
      snowfallInchesSum: cmToInches(daily?.snowfall_sum?.[dayIdx] ?? 0),
      maxGustsMph: Math.round(
        daily?.wind_gusts_10m_max?.[dayIdx] ?? Math.max(morning.windGustsMph, evening.windGustsMph)
      ),
      snowDepthInches: Number(Math.max(amSnowDepth, pmSnowDepth).toFixed(1)),
    };

    forecasts.push({
      date: dateStr,
      dayOfWeek: dateObj.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone,
      }),
      seasonStatus: getMichiganSeason(dateObj, region),
      rutPhase: getRutPhase(dateObj, region).name,
      rutBiology: getRutBiologyDetails(dateObj, region),
      dailySummary,
      lunar: lunarData,
      dnrLegalHours,
      sunrise: formatTime(sunrise, timeZone),
      sunset: formatTime(sunset, timeZone),
      morning,
      evening,
    });
  }

  return forecasts;
}
