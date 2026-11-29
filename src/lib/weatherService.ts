// src/lib/weatherService.ts
import * as SunCalc from 'suncalc';
import {
  LIVINGSTON_COORDS,
  StandProfile,
  DayForecast,
  getMichiganSeason,
  getRutBiologyDetails,
  getRutPhase,
  calculateSitScore,
} from './huntEngine';
import { getCountyById, getMichiganTimeZone, MichiganRegion } from './michiganLands';

interface OpenMeteoHourly {
  time: string[];
  temperature_2m: number[];
  precipitation_probability: number[];
  precipitation: number[];
  snow_depth: number[];
  surface_pressure: number[]; // hPa
  wind_speed_10m: number[];
  wind_direction_10m: number[];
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
    'temperature_2m,precipitation_probability,precipitation,snow_depth,surface_pressure,wind_speed_10m,wind_direction_10m'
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

  const forecasts: DayForecast[] = [];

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

    const hpaToInHg = (hpa: number) => hpa * 0.02953;
    const metersToInches = (m: number) => (m || 0) * 39.3701;

    const morning = calculateSitScore({
      date: dateObj,
      period: 'Morning',
      startTime: formatTime(morningStart, timeZone),
      endTime: formatTime(morningEnd, timeZone),
      tempF: hourly.temperature_2m[amIdx],
      tempDelta24h: hourly.temperature_2m[amIdx] - hourly.temperature_2m[amPrevDayIdx],
      pressureInHg: hpaToInHg(hourly.surface_pressure[amIdx]),
      pressureChange6h:
        hpaToInHg(hourly.surface_pressure[amIdx]) - hpaToInHg(hourly.surface_pressure[amSixHoursAgoIdx]),
      windSpeedMph: hourly.wind_speed_10m[amIdx],
      windDirDegrees: hourly.wind_direction_10m[amIdx],
      precipProb: hourly.precipitation_probability[amIdx],
      precipMm: hourly.precipitation[amIdx],
      snowDepthInches: metersToInches(hourly.snow_depth[amIdx]),
      stand,
    });

    const evening = calculateSitScore({
      date: dateObj,
      period: 'Evening',
      startTime: formatTime(eveningStart, timeZone),
      endTime: formatTime(eveningEnd, timeZone),
      tempF: hourly.temperature_2m[pmIdx],
      tempDelta24h: hourly.temperature_2m[pmIdx] - hourly.temperature_2m[pmPrevDayIdx],
      pressureInHg: hpaToInHg(hourly.surface_pressure[pmIdx]),
      pressureChange6h:
        hpaToInHg(hourly.surface_pressure[pmIdx]) - hpaToInHg(hourly.surface_pressure[pmSixHoursAgoIdx]),
      windSpeedMph: hourly.wind_speed_10m[pmIdx],
      windDirDegrees: hourly.wind_direction_10m[pmIdx],
      precipProb: hourly.precipitation_probability[pmIdx],
      precipMm: hourly.precipitation[pmIdx],
      snowDepthInches: metersToInches(hourly.snow_depth[pmIdx]),
      stand,
    });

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
      sunrise: formatTime(sunrise, timeZone),
      sunset: formatTime(sunset, timeZone),
      morning,
      evening,
    });
  }

  return forecasts;
}
