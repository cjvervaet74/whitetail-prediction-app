// src/lib/weatherService.ts
import * as SunCalc from 'suncalc';
import {
  LIVINGSTON_COORDS,
  StandProfile,
  DayForecast,
  DailyWeatherSummary,
  decodeWmoWeatherCode,
  getMichiganSeason,
  getRutBiologyDetails,
  getRutPhase,
  calculateSitScore,
} from './huntEngine';
import { getCountyById, getMichiganTimeZone, MichiganRegion } from './michiganLands';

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

export async function fetch10DayHuntForecast(stand: StandProfile): Promise<DayForecast[]> {
  const lat = Number.isFinite(stand.lat) ? stand.lat : LIVINGSTON_COORDS.lat;
  const lon = Number.isFinite(stand.lon) ? stand.lon : LIVINGSTON_COORDS.lon;
  const county = getCountyById(stand.countyId);
  const region: MichiganRegion = county?.region ?? 'SLP';
  const timeZone = getMichiganTimeZone(stand.countyId);
  const fallbackOffset = timeZone === 'America/Chicago' ? '-06:00' : '-05:00';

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
    const dateObj = new Date(`${dateStr}T12:00:00${fallbackOffset}`);

    const sunTimes = SunCalc.getTimes(dateObj, lat, lon);
    const sunrise = sunTimes.sunrise ?? new Date(`${dateStr}T07:30:00${fallbackOffset}`);
    const sunset = sunTimes.sunset ?? new Date(`${dateStr}T17:30:00${fallbackOffset}`);

    const morningStart = new Date(sunrise.getTime() - 30 * 60000);
    const morningEnd = new Date(sunrise.getTime() + 180 * 60000);
    const eveningStart = new Date(sunset.getTime() - 150 * 60000);
    const eveningEnd = new Date(sunset.getTime() + 30 * 60000);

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

    const morning = calculateSitScore({
      date: dateObj,
      period: 'Morning',
      startTime: formatTime(morningStart, timeZone),
      endTime: formatTime(morningEnd, timeZone),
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
      stand,
    });

    const evening = calculateSitScore({
      date: dateObj,
      period: 'Evening',
      startTime: formatTime(eveningStart, timeZone),
      endTime: formatTime(eveningEnd, timeZone),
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
      sunrise: formatTime(sunrise, timeZone),
      sunset: formatTime(sunset, timeZone),
      morning,
      evening,
    });
  }

  return forecasts;
}
