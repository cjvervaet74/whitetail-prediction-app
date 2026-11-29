// src/lib/huntEngine.ts
import * as SunCalc from 'suncalc';
import { DnrTimeZone, formatCountyName, getCountyById, MichiganRegion } from './michiganLands';

export type LandType = 'public' | 'private';

export interface StandProfile {
  id: string;
  name: string;
  countyId: string;
  areaId: string;
  locationLabel: string;
  lat: number;
  lon: number;
  landType: LandType;
  /** Safe wind directions in degrees (e.g., [270, 315] for W and NW) */
  safeWindDirections: number[];
  /** Bad wind directions that blow directly into bedding/trails */
  badWindDirections: number[];
}

export type WeatherConditionCategory =
  | 'clear'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export interface DailyWeatherSummary {
  conditionLabel: string;
  conditionCategory: WeatherConditionCategory;
  highTempF: number;
  lowTempF: number;
  feelsLikeHighF: number;
  feelsLikeLowF: number;
  precipProbMax: number;
  precipInchesSum: number;
  snowfallInchesSum: number;
  maxGustsMph: number;
  snowDepthInches: number;
}

export interface LunarData {
  phaseName: string;
  illuminationPct: number;
  moonrise: string;
  moonset: string;
  overheadTransit: string;
  underfootTransit: string;
}

export interface SitForecast {
  period: 'Morning' | 'Evening';
  startTime: string;
  endTime: string;
  score: number; // 0 - 100
  rating: 'Prime' | 'Good' | 'Fair' | 'Poor' | 'Closed';
  tempF: number;
  feelsLikeF: number;
  tempDelta24h: number;
  pressureInHg: number;
  pressureTrend: 'Rising' | 'Falling' | 'Steady';
  windSpeedMph: number;
  windGustsMph: number;
  windDirDegrees: number;
  windCardinal: string;
  windStatus: 'Ideal' | 'Acceptable' | 'Blown';
  conditionLabel: string;
  conditionCategory: WeatherConditionCategory;
  cloudCoverPct: number;
  humidityPct: number;
  precipProb: number;
  precipInches: number;
  snowfallInches: number;
  snowDepthInches: number;
  lunarHighlights: string[];
  lunarEventBadge?: string;
  reasons: string[];
}

export type RutPhaseName =
  | 'Early Season'
  | 'Pre-Rut'
  | 'Peak Rut'
  | 'Post-Rut & Lockdown'
  | 'Late Season';

export interface RutBiologyDetails {
  phaseName: RutPhaseName;
  basePoints: number;
  dateWindow: string;
  doeEstrusStatus: string;
  buckRutActivity: string;
  primaryBehavior: string;
  bestTimeOfDay: string;
}

export interface DnrLegalHours {
  zone: DnrTimeZone;
  offsetMinutes: number;
  legalStart: string;
  legalStop: string;
  timezoneLabel: 'ET' | 'CT';
  legalStartMs: number;
  legalStopMs: number;
}

export interface DayForecast {
  date: string; // YYYY-MM-DD
  dayOfWeek: string;
  seasonStatus: {
    isOpen: boolean;
    seasonName: string;
    weaponType: string;
  };
  rutPhase: string;
  rutBiology: RutBiologyDetails;
  dailySummary: DailyWeatherSummary;
  lunar: LunarData;
  dnrLegalHours: DnrLegalHours;
  sunrise: string;
  sunset: string;
  morning: SitForecast;
  evening: SitForecast;
}

// Livingston County, MI Coordinates (Howell / Brighton center)
export const LIVINGSTON_COORDS = {
  lat: 42.6073,
  lon: -83.9294,
};

export function degreesToCardinal(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(((deg % 360) / 22.5)) % 16;
  return dirs[idx];
}

export function getLunarPhaseName(phaseValue: number): string {
  if (phaseValue < 0.03 || phaseValue >= 0.97) return 'New Moon';
  if (phaseValue < 0.22) return 'Waxing Crescent';
  if (phaseValue < 0.28) return 'First Quarter';
  if (phaseValue < 0.47) return 'Waxing Gibbous';
  if (phaseValue < 0.53) return 'Full Moon';
  if (phaseValue < 0.72) return 'Waning Gibbous';
  if (phaseValue < 0.78) return 'Last Quarter';
  return 'Waning Crescent';
}

const DNR_ZONE_OFFSETS: Record<DnrTimeZone, number> = {
  A: 0,
  B: 6,
  C: 12,
  D: 18,
};

/**
 * Official Michigan DNR Legal Shooting Hours (Wildlife Conservation Order 2.5):
 * Baseline Zone A meridian (42.65, -83.85) with sunrise - 30 min start and
 * sunset + 30 min stop, shifted by +0 / +6 / +12 / +18 min for Zones A-D,
 * and displayed in CT for Dickinson, Gogebic, Iron, and Menominee counties.
 */
export function getDnrLegalShootingHours(
  date: Date,
  dnrTimeZone: DnrTimeZone,
  isCentralTime = false
): DnrLegalHours {
  const offsetMinutes = DNR_ZONE_OFFSETS[dnrTimeZone];
  const timeZone = isCentralTime ? 'America/Chicago' : 'America/Detroit';
  const timezoneLabel: 'ET' | 'CT' = isCentralTime ? 'CT' : 'ET';

  const zoneATimes = SunCalc.getTimes(date, 42.65, -83.85);
  const fallbackDateStr = date.toISOString().split('T')[0];
  const baseSunrise = zoneATimes.sunrise ?? new Date(`${fallbackDateStr}T12:30:00Z`);
  const baseSunset = zoneATimes.sunset ?? new Date(`${fallbackDateStr}T22:15:00Z`);

  const legalStartDate = new Date(baseSunrise.getTime() + (-30 + offsetMinutes) * 60000);
  const legalStopDate = new Date(baseSunset.getTime() + (30 + offsetMinutes) * 60000);

  const fmt = (d: Date) =>
    d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    });

  return {
    zone: dnrTimeZone,
    offsetMinutes,
    legalStart: `${fmt(legalStartDate)} ${timezoneLabel}`,
    legalStop: `${fmt(legalStopDate)} ${timezoneLabel}`,
    timezoneLabel,
    legalStartMs: legalStartDate.getTime(),
    legalStopMs: legalStopDate.getTime(),
  };
}

export function decodeWmoWeatherCode(code: number): {
  label: string;
  category: WeatherConditionCategory;
} {
  switch (code) {
    case 0:
      return { label: 'Clear Sky', category: 'clear' };
    case 1:
    case 2:
      return { label: 'Mainly Clear / Partly Cloudy', category: 'clear' };
    case 3:
      return { label: 'Overcast', category: 'cloudy' };
    case 45:
    case 48:
      return { label: 'Fog / Freezing Fog', category: 'fog' };
    case 51:
    case 53:
    case 55:
      return { label: 'Light to Moderate Drizzle', category: 'rain' };
    case 56:
    case 57:
      return { label: 'Freezing Drizzle', category: 'rain' };
    case 61:
    case 63:
    case 65:
      return { label: 'Rain (Light / Moderate / Heavy)', category: 'rain' };
    case 66:
    case 67:
      return { label: 'Freezing Rain', category: 'rain' };
    case 71:
    case 73:
    case 75:
    case 77:
      return { label: 'Snowfall / Snow Grains', category: 'snow' };
    case 80:
    case 81:
    case 82:
      return { label: 'Rain Showers', category: 'rain' };
    case 85:
    case 86:
      return { label: 'Snow Showers', category: 'snow' };
    case 95:
    case 96:
    case 99:
      return { label: 'Thunderstorm / Hail', category: 'storm' };
    default:
      return { label: 'Partly Cloudy', category: 'cloudy' };
  }
}

function angularDifference(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * 2026-2027 Michigan DNR Season Rules (statewide: UP, NLP, and SLP)
 * Note: All deer seasons close Jan 1 under 2026-2027 rules.
 */
export function getMichiganSeason(
  date: Date,
  region: MichiganRegion = 'SLP'
): { isOpen: boolean; seasonName: string; weaponType: string } {
  const month = date.getMonth() + 1; // 1-12
  const day = date.getDate();

  // Closed Jan 2 through Sept 30
  if (month === 1 && day > 1) {
    return { isOpen: false, seasonName: 'Season Closed', weaponType: 'None' };
  }
  if (month >= 2 && month <= 9) {
    return { isOpen: false, seasonName: 'Off-Season', weaponType: 'None' };
  }

  // October 1 - November 14: Early Archery
  if (month === 10 || (month === 11 && day <= 14)) {
    return { isOpen: true, seasonName: 'Early Archery', weaponType: 'Bow / Crossbow' };
  }

  // November 15 - November 30: Regular Firearm
  if (month === 11 && day >= 15 && day <= 30) {
    return { isOpen: true, seasonName: 'Regular Firearm', weaponType: 'All Legal Firearms' };
  }

  // Upper Peninsula December 1 - January 1 rules (Muzzleloading Dec 4-13 + Late Archery, no UP Late Antlerless Firearm)
  if (region === 'UP') {
    if (month === 12) {
      if (day >= 4 && day <= 13) {
        return {
          isOpen: true,
          seasonName: 'UP Muzzleloading & Late Archery',
          weaponType: 'Muzzleloader / Bow (No Crossbow)',
        };
      }
      return {
        isOpen: true,
        seasonName: 'UP Late Archery',
        weaponType: 'Bow (No Crossbow)',
      };
    }
    if (month === 1 && day === 1) {
      return {
        isOpen: true,
        seasonName: 'Closing Day (UP Late Archery)',
        weaponType: 'Bow (No Crossbow)',
      };
    }
  }

  // Lower Peninsula (NLP & SLP) December 1 - January 1 (Overlapping Late Archery + Dec Firearm + Late Antlerless)
  if (month === 12) {
    if (day >= 4 && day <= 6) {
      return {
        isOpen: true,
        seasonName: 'December Firearm & Late Archery',
        weaponType: 'Firearm / Bow / Crossbow',
      };
    }
    if (day >= 7) {
      return {
        isOpen: true,
        seasonName: 'Late Antlerless Firearm & Late Archery',
        weaponType: 'Firearm (Antlerless) / Bow (Any)',
      };
    }
    return { isOpen: true, seasonName: 'Late Archery', weaponType: 'Bow / Crossbow' };
  }

  if (month === 1 && day === 1) {
    return {
      isOpen: true,
      seasonName: 'Closing Day (Late Archery & Antlerless)',
      weaponType: 'Firearm (Antlerless) / Bow (Any)',
    };
  }

  return { isOpen: false, seasonName: 'Closed', weaponType: 'None' };
}

const REGIONAL_DATE_WINDOWS: Record<
  MichiganRegion,
  Record<RutPhaseName, string>
> = {
  SLP: {
    'Early Season': 'Oct 1 – Oct 20',
    'Pre-Rut': 'Oct 21 – Nov 4',
    'Peak Rut': 'Nov 5 – Nov 18',
    'Post-Rut & Lockdown': 'Nov 19 – Dec 5',
    'Late Season': 'Dec 6 – Jan 1',
  },
  NLP: {
    'Early Season': 'Oct 1 – Oct 24',
    'Pre-Rut': 'Oct 25 – Nov 9',
    'Peak Rut': 'Nov 10 – Nov 21',
    'Post-Rut & Lockdown': 'Nov 22 – Dec 8',
    'Late Season': 'Dec 9 – Jan 1',
  },
  UP: {
    'Early Season': 'Oct 1 – Oct 28',
    'Pre-Rut': 'Oct 29 – Nov 12',
    'Peak Rut': 'Nov 13 – Nov 24',
    'Post-Rut & Lockdown': 'Nov 25 – Dec 10',
    'Late Season': 'Dec 11 – Jan 1',
  },
};

const RUT_PHASE_CATALOG: Record<
  RutPhaseName,
  Omit<RutBiologyDetails, 'dateWindow'>
> = {
  'Early Season': {
    phaseName: 'Early Season',
    basePoints: 12,
    doeEstrusStatus:
      'Not Receptive (Pre-Rut Prep) — Does remain in family groups focused on nutrition.',
    buckRutActivity:
      'Early Rubs & Scrape Establishment — Bachelor groups dissolve; sparring and boundary rubs appear near bedding.',
    primaryBehavior:
      'Strictly crepuscular, predictable bed-to-feed patterns on soft/hard mast and green ag fields.',
    bestTimeOfDay:
      'Last 90 minutes of daylight near oak flats, alfalfa, or standing crops.',
  },
  'Pre-Rut': {
    phaseName: 'Pre-Rut',
    basePoints: 23,
    doeEstrusStatus:
      'Early Pre-Estrus (First Isolated Hot Does Nov 1–4) — Scent trails begin triggering buck pursuit.',
    buckRutActivity:
      'Seeking & Scrape Checking — Testosterone surges; bucks cruise downwind of doe bedding and work primary scrape lines.',
    primaryBehavior:
      'Widening travel loops, frequent scrape servicing, and sparring along timber edges and funnels.',
    bestTimeOfDay:
      'First light to 10:30 AM downwind of doe bedding areas and pinch points.',
  },
  'Peak Rut': {
    phaseName: 'Peak Rut',
    basePoints: 30,
    doeEstrusStatus:
      'PEAK DOE ESTRUS (24–48 Hr Receptive Windows) — Maximum breeding conception window across Michigan herds.',
    buckRutActivity:
      'Peak Chasing & All-Day Cruising — Mature bucks abandon nocturnal caution to pursue estrous does across open terrain.',
    primaryBehavior:
      'Relentless daylight cruising, vocal grunting/tending, and high-speed chasing through travel corridors.',
    bestTimeOfDay:
      'All day, especially 10:00 AM – 2:00 PM in travel funnels, saddles, and creek crossings.',
  },
  'Post-Rut & Lockdown': {
    phaseName: 'Post-Rut & Lockdown',
    basePoints: 16,
    doeEstrusStatus:
      'Lockdown Tending → Early Second Estrus — Most adult does bred; unbred does begin cycling again ~28 days later.',
    buckRutActivity:
      'Lockdown & Recovery Seeking — Bucks pair tightly with individual does in thick cover for 24–48 hours, then roam hard for remaining receptive does.',
    primaryBehavior:
      'Sudden lulls during lockdown followed by heavy caloric recovery feeding and secondary rut bursts.',
    bestTimeOfDay:
      'Dawn and dusk tight to thick security cover, swamps, and transition edges.',
  },
  'Late Season': {
    phaseName: 'Late Season',
    basePoints: 13,
    doeEstrusStatus:
      'Second Estrus Tail (Mid-Dec) → Anestrus — Brief secondary flurry around Dec 8–15 for unbred adult does and doe fawns.',
    buckRutActivity:
      'Post-Rut Depletion & Winter Herd Grouping — Exhausted bucks prioritize calorie intake and thermal shelter over breeding.',
    primaryBehavior:
      'Strict calorie conservation; deer herd up in dense thermal cover (tamarack/cedar swamps) and stage on high-carb food.',
    bestTimeOfDay:
      'Late afternoon (last 2 hours before dark), especially during cold snaps, near cut corn, soybeans, or winter wheat.',
  },
};

const RUT_PHASE_ORDER: RutPhaseName[] = [
  'Early Season',
  'Pre-Rut',
  'Peak Rut',
  'Post-Rut & Lockdown',
  'Late Season',
];

export function getAllRutBiologyPhases(
  region: MichiganRegion = 'SLP'
): RutBiologyDetails[] {
  return RUT_PHASE_ORDER.map((phase) => ({
    ...RUT_PHASE_CATALOG[phase],
    dateWindow: `${REGIONAL_DATE_WINDOWS[region][phase]} (${region})`,
  }));
}

export function getRutBiologyDetails(
  date: Date,
  region: MichiganRegion = 'SLP'
): RutBiologyDetails {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const md = month * 100 + day;

  const cutoffs =
    region === 'UP'
      ? { earlyEnd: 1028, preRutEnd: 1112, peakEnd: 1124, postRutEnd: 1210 }
      : region === 'NLP'
      ? { earlyEnd: 1024, preRutEnd: 1109, peakEnd: 1121, postRutEnd: 1208 }
      : { earlyEnd: 1020, preRutEnd: 1104, peakEnd: 1118, postRutEnd: 1205 };

  let phase: RutPhaseName;
  if (md >= 801 && md <= cutoffs.earlyEnd) {
    phase = 'Early Season';
  } else if (md > cutoffs.earlyEnd && md <= cutoffs.preRutEnd) {
    phase = 'Pre-Rut';
  } else if (md > cutoffs.preRutEnd && md <= cutoffs.peakEnd) {
    phase = 'Peak Rut';
  } else if (md > cutoffs.peakEnd && md <= cutoffs.postRutEnd) {
    phase = 'Post-Rut & Lockdown';
  } else {
    phase = 'Late Season';
  }

  return {
    ...RUT_PHASE_CATALOG[phase],
    dateWindow: `${REGIONAL_DATE_WINDOWS[region][phase]} (${region})`,
  };
}

export function getRutPhase(
  date: Date,
  region: MichiganRegion = 'SLP'
): { name: string; basePoints: number } {
  const details = getRutBiologyDetails(date, region);
  const subtitleMap: Record<RutPhaseName, string> = {
    'Early Season': 'Early Season (Bed-to-Feed)',
    'Pre-Rut': 'Pre-Rut (Seeking & Scrapes)',
    'Peak Rut': 'Peak Rut (Chasing & All-Day Cruising)',
    'Post-Rut & Lockdown': 'Post-Rut / Lockdown',
    'Late Season': 'Late Season (Thermal & Calorie Focus)',
  };
  return {
    name: subtitleMap[details.phaseName],
    basePoints: details.basePoints,
  };
}

export interface SitLunarContext {
  phaseName: string;
  illuminationPct: number;
  sitStartMs: number;
  sitEndMs: number;
  overheadTransitMs?: number;
  overheadTransitLabel?: string;
  underfootTransitMs?: number;
  underfootTransitLabel?: string;
  moonriseMs?: number;
  moonriseLabel?: string;
  moonsetMs?: number;
  moonsetLabel?: string;
}

export function calculateSitScore(params: {
  date: Date;
  period: 'Morning' | 'Evening';
  startTime: string;
  endTime: string;
  tempF: number;
  feelsLikeF: number;
  tempDelta24h: number;
  pressureInHg: number;
  pressureChange6h: number;
  windSpeedMph: number;
  windGustsMph: number;
  windDirDegrees: number;
  weatherCode: number;
  cloudCoverPct: number;
  humidityPct: number;
  precipProb: number;
  precipMm: number;
  snowfallCm: number;
  snowDepthInches: number;
  lunar?: SitLunarContext;
  stand: StandProfile;
}): SitForecast {
  const county = getCountyById(params.stand.countyId);
  const region: MichiganRegion = county?.region ?? 'SLP';
  const season = getMichiganSeason(params.date, region);
  const windCardinal = degreesToCardinal(params.windDirDegrees);
  const decodedWeather = decodeWmoWeatherCode(params.weatherCode);
  const precipInches = Number(((params.precipMm || 0) / 25.4).toFixed(2));
  const snowfallInches = Number(((params.snowfallCm || 0) / 2.54).toFixed(1));
  const roundedGusts = Math.round(params.windGustsMph);

  let pressureTrend: 'Rising' | 'Falling' | 'Steady' = 'Steady';
  if (params.pressureChange6h >= 0.04) pressureTrend = 'Rising';
  else if (params.pressureChange6h <= -0.04) pressureTrend = 'Falling';

  if (!season.isOpen) {
    return {
      period: params.period,
      startTime: params.startTime,
      endTime: params.endTime,
      score: 0,
      rating: 'Closed',
      tempF: Math.round(params.tempF),
      feelsLikeF: Math.round(params.feelsLikeF),
      tempDelta24h: Math.round(params.tempDelta24h),
      pressureInHg: Number(params.pressureInHg.toFixed(2)),
      pressureTrend,
      windSpeedMph: Math.round(params.windSpeedMph),
      windGustsMph: roundedGusts,
      windDirDegrees: Math.round(params.windDirDegrees),
      windCardinal,
      windStatus: 'Acceptable',
      conditionLabel: decodedWeather.label,
      conditionCategory: decodedWeather.category,
      cloudCoverPct: Math.round(params.cloudCoverPct),
      humidityPct: Math.round(params.humidityPct),
      precipProb: Math.round(params.precipProb),
      precipInches,
      snowfallInches,
      snowDepthInches: Number(params.snowDepthInches.toFixed(1)),
      lunarHighlights: [],
      reasons: ['Michigan DNR deer season is closed on this date.'],
    };
  }

  let score = 0;
  const reasons: string[] = [];

  // 1. Rut Phase (Max 30 pts)
  const rut = getRutPhase(params.date, region);
  score += rut.basePoints;
  if (rut.basePoints >= 23) {
    reasons.push(`${rut.name} drives strong natural daytime buck movement.`);
  }

  // 2. Temperature Delta - Cold Front Detection (Max 25 pts)
  if (params.tempDelta24h <= -14) {
    score += 25;
    reasons.push(`Major cold front (${Math.round(params.tempDelta24h)}°F drop in 24h) triggers heavy feeding.`);
  } else if (params.tempDelta24h <= -7) {
    score += 18;
    reasons.push(`Noticeable temperature drop (${Math.round(params.tempDelta24h)}°F) boosts movement.`);
  } else if (params.tempDelta24h >= 10) {
    score += 2;
    reasons.push(`Unseasonable warm-up (+${Math.round(params.tempDelta24h)}°F) suppresses daylight activity.`);
  } else {
    score += 10;
  }

  // 3. Barometric Pressure & Trend (Max 15 pts)
  if (pressureTrend === 'Rising' && params.pressureInHg >= 30.0) {
    score += 15;
    reasons.push(`High, rising barometer (${params.pressureInHg.toFixed(2)} inHg) signals prime post-front movement.`);
  } else if (pressureTrend === 'Falling' && params.precipProb >= 40) {
    score += 13;
    reasons.push(`Falling pressure ahead of weather system sparks pre-storm feeding.`);
  } else if (params.pressureInHg >= 30.1) {
    score += 11;
  } else {
    score += 5;
  }

  // 4. Wind Speed & Stand Direction Alignment (Max 15 pts, -30 penalty if blown)
  let windStatus: 'Ideal' | 'Acceptable' | 'Blown' = 'Acceptable';
  const isBadWind = params.stand.badWindDirections.some(
    (badDir) => angularDifference(params.windDirDegrees, badDir) <= 30
  );
  const isSafeWind = params.stand.safeWindDirections.some(
    (safeDir) => angularDifference(params.windDirDegrees, safeDir) <= 35
  );

  if (isBadWind) {
    windStatus = 'Blown';
    score -= 30;
    reasons.push(`WARNING: ${windCardinal} wind blows scent directly into bedding/trails for ${params.stand.name}.`);
  } else if (isSafeWind) {
    windStatus = 'Ideal';
    score += 5;
    reasons.push(`${windCardinal} wind is ideal for ${params.stand.name}.`);
  }

  if (params.windSpeedMph > 22 || params.windGustsMph >= 25) {
    score -= 5;
    const peakWind = Math.round(Math.max(params.windSpeedMph, params.windGustsMph));
    reasons.push(`High wind gusts (${peakWind} mph) will pin deer in thick swamp/timber cover.`);
  } else if (params.windSpeedMph >= 5 && params.windSpeedMph <= 14) {
    score += 10;
  } else if (params.windSpeedMph < 4) {
    score += 4;
    reasons.push(`Very light wind (<4 mph) risks thermal swirling.`);
  } else {
    score += 6;
  }

  // 5. Hunting Pressure & Day of Week (Max 15 pts)
  const dayOfWeek = params.date.getDay(); // 0=Sun, 6=Sat
  const month = params.date.getMonth() + 1;
  const dayOfMonth = params.date.getDate();
  const isOpeningDay =
    (month === 10 && dayOfMonth === 1) ||
    (month === 11 && dayOfMonth === 15) ||
    (month === 12 && dayOfMonth === 4);

  if (isOpeningDay) {
    if (params.period === 'Morning') {
      score += 13;
      reasons.push(`Opening morning hunter movement often pushes deer past stationary stands.`);
    } else {
      score += 3;
      reasons.push(`Heavy opening-day pressure typically makes evening movement erratic.`);
    }
  } else if (dayOfWeek >= 2 && dayOfWeek <= 4) {
    score += params.stand.landType === 'public' ? 15 : 14;
    reasons.push(`Low mid-week pressure allows natural deer travel.`);
  } else if (dayOfWeek === 0 || dayOfWeek === 6) {
    score += params.stand.landType === 'public' ? 3 : 8;
    if (params.stand.landType === 'public') {
      const locationLabel = county ? `${formatCountyName(county)} public land` : 'public land';
      reasons.push(`Weekend pressure on ${locationLabel} pushes mature bucks nocturnal.`);
    }
  } else {
    score += 10;
  }

  // 6. Precipitation & Snow Cover Modifiers
  if (params.snowDepthInches >= 2 && month === 12) {
    score += 8;
    reasons.push(`Snow cover (${params.snowDepthInches.toFixed(1)}") concentrates deer on food sources.`);
  }
  if (params.precipMm > 2.5) {
    score -= 18;
    reasons.push(`Heavy precipitation suppresses movement and visibility.`);
  } else if (params.precipMm > 0 && params.precipMm <= 1.0) {
    score += 4;
    reasons.push(`Light mist/flurries encourage daytime browsing.`);
  }

  // 7. Lunar & Solunar Transit Modifiers (balanced -4 to +8 pts)
  const lunarHighlights: string[] = [];
  let lunarEventBadge: string | undefined;

  if (params.lunar) {
    let lunarDelta = 0;
    const windowStart = params.lunar.sitStartMs - 30 * 60000;
    const windowEnd = params.lunar.sitEndMs + 30 * 60000;
    const isInWindow = (ts?: number) =>
      typeof ts === 'number' && ts >= windowStart && ts <= windowEnd;
    const periodLower = params.period.toLowerCase();

    const transitChecks: Array<{
      ms?: number;
      timeLabel?: string;
      badgePrefix: string;
      reasonText: (time: string) => string;
    }> = [
      {
        ms: params.lunar.overheadTransitMs,
        timeLabel: params.lunar.overheadTransitLabel,
        badgePrefix: 'Overhead Transit',
        reasonText: (t) => `Overhead lunar transit at ${t} aligns with ${periodLower} sit movement.`,
      },
      {
        ms: params.lunar.underfootTransitMs,
        timeLabel: params.lunar.underfootTransitLabel,
        badgePrefix: 'Underfoot Transit',
        reasonText: (t) => `Underfoot lunar transit at ${t} aligns with ${periodLower} sit movement.`,
      },
      {
        ms: params.lunar.moonriseMs,
        timeLabel: params.lunar.moonriseLabel,
        badgePrefix: 'Moonrise',
        reasonText: (t) => `Moonrise at ${t} sparks ${periodLower} solunar feeding activity.`,
      },
      {
        ms: params.lunar.moonsetMs,
        timeLabel: params.lunar.moonsetLabel,
        badgePrefix: 'Moonset',
        reasonText: (t) => `Moonset at ${t} aligns with ${periodLower} sit movement.`,
      },
    ];

    const matchedEvent = transitChecks.find((ev) => isInWindow(ev.ms) && ev.timeLabel);
    if (matchedEvent && matchedEvent.timeLabel) {
      lunarDelta += 5;
      lunarEventBadge = `${matchedEvent.badgePrefix} ${matchedEvent.timeLabel} • +5 pts`;
      const msg = matchedEvent.reasonText(matchedEvent.timeLabel);
      lunarHighlights.push(msg);
      reasons.push(msg);
    }

    const rutBiology = getRutBiologyDetails(params.date, region);
    if (params.lunar.illuminationPct <= 20) {
      lunarDelta += 3;
      const msg = `Dark night (${params.lunar.illuminationPct}% moon illum.) limits nocturnal feeding, boosting daylight movement.`;
      lunarHighlights.push(msg);
      reasons.push(msg);
    } else if (params.lunar.illuminationPct >= 85) {
      if (rutBiology.phaseName === 'Peak Rut') {
        lunarDelta += 2;
        const msg = `Bright moon (${params.lunar.illuminationPct}% illum.) favors overnight feeding and midday rut cruising.`;
        lunarHighlights.push(msg);
        reasons.push(msg);
      } else {
        lunarDelta -= 3;
        const msg = `Bright moon (${params.lunar.illuminationPct}% illum.) favors overnight feeding, shifting peak activity toward midday (10 AM–2 PM).`;
        lunarHighlights.push(msg);
        reasons.push(msg);
      }
    }

    score += Math.max(-4, Math.min(8, lunarDelta));
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));

  let rating: SitForecast['rating'] = 'Fair';
  if (finalScore >= 78) rating = 'Prime';
  else if (finalScore >= 60) rating = 'Good';
  else if (finalScore >= 40) rating = 'Fair';
  else rating = 'Poor';

  return {
    period: params.period,
    startTime: params.startTime,
    endTime: params.endTime,
    score: finalScore,
    rating,
    tempF: Math.round(params.tempF),
    feelsLikeF: Math.round(params.feelsLikeF),
    tempDelta24h: Math.round(params.tempDelta24h),
    pressureInHg: Number(params.pressureInHg.toFixed(2)),
    pressureTrend,
    windSpeedMph: Math.round(params.windSpeedMph),
    windGustsMph: roundedGusts,
    windDirDegrees: Math.round(params.windDirDegrees),
    windCardinal,
    windStatus,
    conditionLabel: decodedWeather.label,
    conditionCategory: decodedWeather.category,
    cloudCoverPct: Math.round(params.cloudCoverPct),
    humidityPct: Math.round(params.humidityPct),
    precipProb: Math.round(params.precipProb),
    precipInches,
    snowfallInches,
    snowDepthInches: Number(params.snowDepthInches.toFixed(1)),
    lunarHighlights,
    lunarEventBadge,
    reasons: reasons.slice(0, 4),
  };
}
