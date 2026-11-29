// src/lib/huntEngine.ts
import { formatCountyName, getCountyById, MichiganRegion } from './michiganLands';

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

export interface SitForecast {
  period: 'Morning' | 'Evening';
  startTime: string;
  endTime: string;
  score: number; // 0 - 100
  rating: 'Prime' | 'Good' | 'Fair' | 'Poor' | 'Closed';
  tempF: number;
  tempDelta24h: number;
  pressureInHg: number;
  pressureTrend: 'Rising' | 'Falling' | 'Steady';
  windSpeedMph: number;
  windDirDegrees: number;
  windCardinal: string;
  windStatus: 'Ideal' | 'Acceptable' | 'Blown';
  precipProb: number;
  snowDepthInches: number;
  reasons: string[];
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

export function getRutPhase(date: Date): { name: string; basePoints: number } {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (month === 10 && day <= 20) {
    return { name: 'Early Season (Bed-to-Feed)', basePoints: 12 };
  }
  if ((month === 10 && day >= 21) || (month === 11 && day <= 4)) {
    return { name: 'Pre-Rut (Seeking & Scrapes)', basePoints: 23 };
  }
  if (month === 11 && day >= 5 && day <= 18) {
    return { name: 'Peak Rut (Chasing & All-Day Cruising)', basePoints: 30 };
  }
  if ((month === 11 && day >= 19) || (month === 12 && day <= 5)) {
    return { name: 'Post-Rut / Lockdown', basePoints: 16 };
  }
  return { name: 'Late Season (Thermal & Calorie Focus)', basePoints: 13 };
}

export function calculateSitScore(params: {
  date: Date;
  period: 'Morning' | 'Evening';
  startTime: string;
  endTime: string;
  tempF: number;
  tempDelta24h: number;
  pressureInHg: number;
  pressureChange6h: number;
  windSpeedMph: number;
  windDirDegrees: number;
  precipProb: number;
  precipMm: number;
  snowDepthInches: number;
  stand: StandProfile;
}): SitForecast {
  const county = getCountyById(params.stand.countyId);
  const region: MichiganRegion = county?.region ?? 'SLP';
  const season = getMichiganSeason(params.date, region);
  const windCardinal = degreesToCardinal(params.windDirDegrees);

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
      tempDelta24h: Math.round(params.tempDelta24h),
      pressureInHg: Number(params.pressureInHg.toFixed(2)),
      pressureTrend,
      windSpeedMph: Math.round(params.windSpeedMph),
      windDirDegrees: Math.round(params.windDirDegrees),
      windCardinal,
      windStatus: 'Acceptable',
      precipProb: Math.round(params.precipProb),
      snowDepthInches: Number(params.snowDepthInches.toFixed(1)),
      reasons: ['Michigan DNR deer season is closed on this date.'],
    };
  }

  let score = 0;
  const reasons: string[] = [];

  // 1. Rut Phase (Max 30 pts)
  const rut = getRutPhase(params.date);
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

  if (params.windSpeedMph >= 5 && params.windSpeedMph <= 14) {
    score += 10;
  } else if (params.windSpeedMph > 22) {
    score -= 5;
    reasons.push(`High gusts (${Math.round(params.windSpeedMph)} mph) will pin deer in thick swamp/timber cover.`);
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
    tempDelta24h: Math.round(params.tempDelta24h),
    pressureInHg: Number(params.pressureInHg.toFixed(2)),
    pressureTrend,
    windSpeedMph: Math.round(params.windSpeedMph),
    windDirDegrees: Math.round(params.windDirDegrees),
    windCardinal,
    windStatus,
    precipProb: Math.round(params.precipProb),
    snowDepthInches: Number(params.snowDepthInches.toFixed(1)),
    reasons: reasons.slice(0, 3),
  };
}
