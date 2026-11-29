// src/lib/geocodingService.ts
import {
  findCountyByAdmin2,
  findNearestMichiganCounty,
  formatCountyName,
} from './michiganLands';

interface OpenMeteoGeocodeItem {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  postcodes?: string[];
}

interface OpenMeteoGeocodeResponse {
  results?: OpenMeteoGeocodeItem[];
}

export interface MichiganGeocodeResult {
  id: number;
  name: string;
  postcode?: string;
  countyId: string;
  countyName: string;
  lat: number;
  lon: number;
  displayLabel: string;
  locationLabel: string;
}

export async function searchMichiganLocations(query: string): Promise<MichiganGeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', trimmed);
  url.searchParams.set('count', '10');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Geocoding search failed (${res.status})`);
  }

  const data: OpenMeteoGeocodeResponse = await res.json();
  const rawResults = data.results ?? [];
  const isZipQuery = /^\d{5}$/.test(trimmed);

  const michiganOnly = rawResults.filter(
    (item) => item.country_code === 'US' && item.admin1 === 'Michigan'
  );

  return michiganOnly.map((item) => {
    const matchedCounty =
      findCountyByAdmin2(item.admin2) ?? findNearestMichiganCounty(item.latitude, item.longitude);
    const countyName = formatCountyName(matchedCounty);

    const matchedZip =
      isZipQuery && item.postcodes?.includes(trimmed)
        ? trimmed
        : item.postcodes?.[0];

    const townPart = matchedZip ? `${item.name}, MI (${matchedZip})` : `${item.name}, MI`;

    return {
      id: item.id,
      name: item.name,
      postcode: matchedZip,
      countyId: matchedCounty.id,
      countyName,
      lat: Number(item.latitude.toFixed(4)),
      lon: Number(item.longitude.toFixed(4)),
      displayLabel: `${townPart} • ${countyName}`,
      locationLabel: `Private Land • ${townPart}`,
    };
  });
}
