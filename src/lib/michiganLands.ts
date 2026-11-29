// src/lib/michiganLands.ts

export type MichiganRegion = 'UP' | 'NLP' | 'SLP';
export type DnrTimeZone = 'A' | 'B' | 'C' | 'D';

export type AreaCategory =
  | 'State Park'
  | 'State Recreation Area'
  | 'State Game Area'
  | 'State/National Forest';

export interface MichiganCounty {
  id: string;
  name: string;
  region: MichiganRegion;
  dnrTimeZone: DnrTimeZone;
  isCentralTime?: boolean;
  lat: number;
  lon: number;
}

export interface PublicLandArea {
  id: string;
  name: string;
  category: AreaCategory;
  countyIds: string[];
  lat: number;
  lon: number;
}

export const DEFAULT_COUNTY_ID = 'livingston';
export const PRIVATE_CUSTOM_AREA_ID = 'private-custom';

/**
 * Western UP counties observing Central Time (America/Chicago).
 * All other 79 Michigan counties observe Eastern Time (America/Detroit).
 */
const CENTRAL_TIME_COUNTIES = new Set(['dickinson', 'gogebic', 'iron', 'menominee']);

export function getMichiganTimeZone(countyId?: string): string {
  return countyId && CENTRAL_TIME_COUNTIES.has(countyId)
    ? 'America/Chicago'
    : 'America/Detroit';
}

/**
 * All 83 Michigan Counties (alphabetical) with geographic centers, DNR region,
 * and official Michigan DNR Hunting Time Zone (A/B/C/D per WCO 2.5):
 * - UP  (15 counties): Upper Peninsula
 * - NLP (33 counties): Northern Lower Peninsula
 * - SLP (35 counties): Southern Lower Peninsula
 * - Central Time (`isCentralTime: true`): Dickinson, Gogebic, Iron, Menominee
 */
export const MICHIGAN_COUNTIES: MichiganCounty[] = [
  { id: 'alcona', name: 'Alcona', region: 'NLP', dnrTimeZone: 'A', lat: 44.685, lon: -83.5914 },
  { id: 'alger', name: 'Alger', region: 'UP', dnrTimeZone: 'B', lat: 46.4125, lon: -86.6025 },
  { id: 'allegan', name: 'Allegan', region: 'SLP', dnrTimeZone: 'C', lat: 42.5914, lon: -85.8911 },
  { id: 'alpena', name: 'Alpena', region: 'NLP', dnrTimeZone: 'A', lat: 45.0342, lon: -83.6281 },
  { id: 'antrim', name: 'Antrim', region: 'NLP', dnrTimeZone: 'B', lat: 44.9614, lon: -85.1464 },
  { id: 'arenac', name: 'Arenac', region: 'NLP', dnrTimeZone: 'A', lat: 44.0419, lon: -83.8736 },
  { id: 'baraga', name: 'Baraga', region: 'UP', dnrTimeZone: 'D', lat: 46.6625, lon: -88.3669 },
  { id: 'barry', name: 'Barry', region: 'SLP', dnrTimeZone: 'C', lat: 42.5964, lon: -85.3086 },
  { id: 'bay', name: 'Bay', region: 'SLP', dnrTimeZone: 'A', lat: 43.7192, lon: -83.9889 },
  { id: 'benzie', name: 'Benzie', region: 'NLP', dnrTimeZone: 'C', lat: 44.6378, lon: -86.0172 },
  { id: 'berrien', name: 'Berrien', region: 'SLP', dnrTimeZone: 'C', lat: 41.9197, lon: -86.4103 },
  { id: 'branch', name: 'Branch', region: 'SLP', dnrTimeZone: 'B', lat: 41.9164, lon: -85.0586 },
  { id: 'calhoun', name: 'Calhoun', region: 'SLP', dnrTimeZone: 'B', lat: 42.2458, lon: -85.0069 },
  { id: 'cass', name: 'Cass', region: 'SLP', dnrTimeZone: 'C', lat: 41.9136, lon: -85.9936 },
  { id: 'charlevoix', name: 'Charlevoix', region: 'NLP', dnrTimeZone: 'B', lat: 45.2219, lon: -85.0686 },
  { id: 'cheboygan', name: 'Cheboygan', region: 'NLP', dnrTimeZone: 'B', lat: 45.4519, lon: -84.4964 },
  { id: 'chippewa', name: 'Chippewa', region: 'UP', dnrTimeZone: 'A', lat: 46.3164, lon: -84.5386 },
  { id: 'clare', name: 'Clare', region: 'NLP', dnrTimeZone: 'B', lat: 43.9889, lon: -84.8481 },
  { id: 'clinton', name: 'Clinton', region: 'SLP', dnrTimeZone: 'B', lat: 42.9436, lon: -84.6019 },
  { id: 'crawford', name: 'Crawford', region: 'NLP', dnrTimeZone: 'B', lat: 44.6836, lon: -84.6114 },
  { id: 'delta', name: 'Delta', region: 'UP', dnrTimeZone: 'C', lat: 45.9019, lon: -86.8719 },
  { id: 'dickinson', name: 'Dickinson', region: 'UP', dnrTimeZone: 'D', isCentralTime: true, lat: 46.0119, lon: -87.8686 },
  { id: 'eaton', name: 'Eaton', region: 'SLP', dnrTimeZone: 'B', lat: 42.5964, lon: -84.8386 },
  { id: 'emmet', name: 'Emmet', region: 'NLP', dnrTimeZone: 'B', lat: 45.5886, lon: -84.8964 },
  { id: 'genesee', name: 'Genesee', region: 'SLP', dnrTimeZone: 'A', lat: 43.0219, lon: -83.7069 },
  { id: 'gladwin', name: 'Gladwin', region: 'NLP', dnrTimeZone: 'B', lat: 43.9889, lon: -84.3886 },
  { id: 'gogebic', name: 'Gogebic', region: 'UP', dnrTimeZone: 'D', isCentralTime: true, lat: 46.4086, lon: -89.6819 },
  { id: 'grand-traverse', name: 'Grand Traverse', region: 'NLP', dnrTimeZone: 'C', lat: 44.6519, lon: -85.5619 },
  { id: 'gratiot', name: 'Gratiot', region: 'SLP', dnrTimeZone: 'B', lat: 43.2919, lon: -84.6053 },
  { id: 'hillsdale', name: 'Hillsdale', region: 'SLP', dnrTimeZone: 'B', lat: 41.8869, lon: -84.5936 },
  { id: 'houghton', name: 'Houghton', region: 'UP', dnrTimeZone: 'D', lat: 46.8319, lon: -88.6686 },
  { id: 'huron', name: 'Huron', region: 'SLP', dnrTimeZone: 'A', lat: 43.8386, lon: -83.0286 },
  { id: 'ingham', name: 'Ingham', region: 'SLP', dnrTimeZone: 'B', lat: 42.5978, lon: -84.3733 },
  { id: 'ionia', name: 'Ionia', region: 'SLP', dnrTimeZone: 'C', lat: 42.9442, lon: -85.0736 },
  { id: 'iosco', name: 'Iosco', region: 'NLP', dnrTimeZone: 'A', lat: 44.3519, lon: -83.6419 },
  { id: 'iron', name: 'Iron', region: 'UP', dnrTimeZone: 'D', isCentralTime: true, lat: 46.2119, lon: -88.5186 },
  { id: 'isabella', name: 'Isabella', region: 'NLP', dnrTimeZone: 'B', lat: 43.6419, lon: -84.8481 },
  { id: 'jackson', name: 'Jackson', region: 'SLP', dnrTimeZone: 'B', lat: 42.2459, lon: -84.4013 },
  { id: 'kalamazoo', name: 'Kalamazoo', region: 'SLP', dnrTimeZone: 'C', lat: 42.2458, lon: -85.5319 },
  { id: 'kalkaska', name: 'Kalkaska', region: 'NLP', dnrTimeZone: 'B', lat: 44.6853, lon: -85.0886 },
  { id: 'kent', name: 'Kent', region: 'SLP', dnrTimeZone: 'C', lat: 43.0319, lon: -85.5486 },
  { id: 'keweenaw', name: 'Keweenaw', region: 'UP', dnrTimeZone: 'D', lat: 47.4086, lon: -88.1486 },
  { id: 'lake', name: 'Lake', region: 'NLP', dnrTimeZone: 'C', lat: 43.9889, lon: -85.8019 },
  { id: 'lapeer', name: 'Lapeer', region: 'SLP', dnrTimeZone: 'A', lat: 43.0919, lon: -83.2219 },
  { id: 'leelanau', name: 'Leelanau', region: 'NLP', dnrTimeZone: 'C', lat: 44.9519, lon: -85.8019 },
  { id: 'lenawee', name: 'Lenawee', region: 'SLP', dnrTimeZone: 'A', lat: 41.8942, lon: -84.0664 },
  { id: 'livingston', name: 'Livingston', region: 'SLP', dnrTimeZone: 'A', lat: 42.6073, lon: -83.9294 },
  { id: 'luce', name: 'Luce', region: 'UP', dnrTimeZone: 'B', lat: 46.4719, lon: -85.5453 },
  { id: 'mackinac', name: 'Mackinac', region: 'UP', dnrTimeZone: 'A', lat: 46.0686, lon: -85.0919 },
  { id: 'macomb', name: 'Macomb', region: 'SLP', dnrTimeZone: 'A', lat: 42.6953, lon: -82.9119 },
  { id: 'manistee', name: 'Manistee', region: 'NLP', dnrTimeZone: 'C', lat: 44.3319, lon: -86.0586 },
  { id: 'marquette', name: 'Marquette', region: 'UP', dnrTimeZone: 'C', lat: 46.4481, lon: -87.6014 },
  { id: 'mason', name: 'Mason', region: 'NLP', dnrTimeZone: 'C', lat: 43.9889, lon: -86.2519 },
  { id: 'mecosta', name: 'Mecosta', region: 'NLP', dnrTimeZone: 'C', lat: 43.6419, lon: -85.3253 },
  { id: 'menominee', name: 'Menominee', region: 'UP', dnrTimeZone: 'C', isCentralTime: true, lat: 45.5253, lon: -87.5253 },
  { id: 'midland', name: 'Midland', region: 'NLP', dnrTimeZone: 'B', lat: 43.6464, lon: -84.3886 },
  { id: 'missaukee', name: 'Missaukee', region: 'NLP', dnrTimeZone: 'B', lat: 44.3386, lon: -85.0953 },
  { id: 'monroe', name: 'Monroe', region: 'SLP', dnrTimeZone: 'A', lat: 41.9219, lon: -83.5286 },
  { id: 'montcalm', name: 'Montcalm', region: 'SLP', dnrTimeZone: 'C', lat: 43.3119, lon: -85.1519 },
  { id: 'montmorency', name: 'Montmorency', region: 'NLP', dnrTimeZone: 'B', lat: 45.0286, lon: -84.1286 },
  { id: 'muskegon', name: 'Muskegon', region: 'SLP', dnrTimeZone: 'C', lat: 43.2953, lon: -86.1486 },
  { id: 'newaygo', name: 'Newaygo', region: 'NLP', dnrTimeZone: 'C', lat: 43.5519, lon: -85.8019 },
  { id: 'oakland', name: 'Oakland', region: 'SLP', dnrTimeZone: 'A', lat: 42.66, lon: -83.385 },
  { id: 'oceana', name: 'Oceana', region: 'NLP', dnrTimeZone: 'C', lat: 43.6419, lon: -86.2653 },
  { id: 'ogemaw', name: 'Ogemaw', region: 'NLP', dnrTimeZone: 'A', lat: 44.3353, lon: -84.1286 },
  { id: 'ontonagon', name: 'Ontonagon', region: 'UP', dnrTimeZone: 'D', lat: 46.6653, lon: -89.3119 },
  { id: 'osceola', name: 'Osceola', region: 'NLP', dnrTimeZone: 'C', lat: 43.9889, lon: -85.3253 },
  { id: 'oscoda', name: 'Oscoda', region: 'NLP', dnrTimeZone: 'A', lat: 44.6819, lon: -84.1286 },
  { id: 'otsego', name: 'Otsego', region: 'NLP', dnrTimeZone: 'B', lat: 45.0219, lon: -84.5986 },
  { id: 'ottawa', name: 'Ottawa', region: 'SLP', dnrTimeZone: 'C', lat: 42.9619, lon: -86.0019 },
  { id: 'presque-isle', name: 'Presque Isle', region: 'NLP', dnrTimeZone: 'A', lat: 45.3419, lon: -83.8819 },
  { id: 'roscommon', name: 'Roscommon', region: 'NLP', dnrTimeZone: 'B', lat: 44.3314, lon: -84.6086 },
  { id: 'saginaw', name: 'Saginaw', region: 'SLP', dnrTimeZone: 'B', lat: 43.3319, lon: -84.0553 },
  { id: 'sanilac', name: 'Sanilac', region: 'SLP', dnrTimeZone: 'A', lat: 43.4553, lon: -82.8219 },
  { id: 'schoolcraft', name: 'Schoolcraft', region: 'UP', dnrTimeZone: 'B', lat: 46.1853, lon: -86.2053 },
  { id: 'shiawassee', name: 'Shiawassee', region: 'SLP', dnrTimeZone: 'B', lat: 42.9564, lon: -84.1472 },
  { id: 'st-clair', name: 'St. Clair', region: 'SLP', dnrTimeZone: 'A', lat: 42.9286, lon: -82.6786 },
  { id: 'st-joseph', name: 'St. Joseph', region: 'SLP', dnrTimeZone: 'C', lat: 41.9153, lon: -85.5286 },
  { id: 'tuscola', name: 'Tuscola', region: 'SLP', dnrTimeZone: 'A', lat: 43.4714, lon: -83.4183 },
  { id: 'van-buren', name: 'Van Buren', region: 'SLP', dnrTimeZone: 'C', lat: 42.2553, lon: -86.0186 },
  { id: 'washtenaw', name: 'Washtenaw', region: 'SLP', dnrTimeZone: 'A', lat: 42.2808, lon: -83.743 },
  { id: 'wayne', name: 'Wayne', region: 'SLP', dnrTimeZone: 'A', lat: 42.2819, lon: -83.2819 },
  { id: 'wexford', name: 'Wexford', region: 'NLP', dnrTimeZone: 'C', lat: 44.3386, lon: -85.5786 },
];

/**
 * Comprehensive Statewide Michigan DNR Public Hunting Lands:
 * State Parks, State Recreation Areas, State Game/Wildlife Areas, and State/National Forests.
 * Multi-county tracts list every county they span in `countyIds`.
 */
export const MICHIGAN_PUBLIC_LANDS: PublicLandArea[] = [
  // ======================== LIVINGSTON & SOUTHEAST LP ========================
  {
    id: 'pinckney-sra',
    name: 'Pinckney State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['livingston', 'washtenaw'],
    lat: 42.4167,
    lon: -83.9633,
  },
  {
    id: 'brighton-sra',
    name: 'Brighton State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['livingston'],
    lat: 42.5117,
    lon: -83.8614,
  },
  {
    id: 'island-lake-sra',
    name: 'Island Lake State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['livingston', 'oakland'],
    lat: 42.5019,
    lon: -83.7197,
  },
  {
    id: 'gregory-sga',
    name: 'Gregory State Game Area',
    category: 'State Game Area',
    countyIds: ['livingston'],
    lat: 42.4581,
    lon: -84.0844,
  },
  {
    id: 'oak-grove-sga',
    name: 'Oak Grove State Game Area',
    category: 'State Game Area',
    countyIds: ['livingston'],
    lat: 42.6953,
    lon: -83.9219,
  },
  {
    id: 'hillcrest-sga',
    name: 'Hillcrest State Game Area / Highland Rec Border',
    category: 'State Game Area',
    countyIds: ['livingston', 'oakland'],
    lat: 42.6486,
    lon: -83.7381,
  },
  {
    id: 'waterloo-sra',
    name: 'Waterloo State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['washtenaw', 'jackson'],
    lat: 42.3331,
    lon: -84.1136,
  },
  {
    id: 'chelsea-sga',
    name: 'Chelsea State Game Area',
    category: 'State Game Area',
    countyIds: ['washtenaw'],
    lat: 42.315,
    lon: -84.0203,
  },
  {
    id: 'sharonville-sga',
    name: 'Sharonville State Game Area',
    category: 'State Game Area',
    countyIds: ['washtenaw', 'jackson'],
    lat: 42.1869,
    lon: -84.1014,
  },
  {
    id: 'watkins-lake-sp',
    name: 'Watkins Lake State Park',
    category: 'State Park',
    countyIds: ['jackson', 'washtenaw'],
    lat: 42.1336,
    lon: -84.1458,
  },
  {
    id: 'highland-sra',
    name: 'Highland State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['oakland'],
    lat: 42.6464,
    lon: -83.6064,
  },
  {
    id: 'holly-sra',
    name: 'Holly State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['oakland'],
    lat: 42.8114,
    lon: -83.5364,
  },
  {
    id: 'proud-lake-sra',
    name: 'Proud Lake State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['oakland'],
    lat: 42.5792,
    lon: -83.5322,
  },
  {
    id: 'bald-mountain-sra',
    name: 'Bald Mountain State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['oakland'],
    lat: 42.785,
    lon: -83.2414,
  },
  {
    id: 'ortonville-sra',
    name: 'Ortonville State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['oakland', 'lapeer'],
    lat: 42.8789,
    lon: -83.4281,
  },
  {
    id: 'pontiac-lake-sra',
    name: 'Pontiac Lake State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['oakland'],
    lat: 42.6681,
    lon: -83.4436,
  },
  {
    id: 'seven-lakes-sp',
    name: 'Seven Lakes State Park',
    category: 'State Park',
    countyIds: ['oakland'],
    lat: 42.8219,
    lon: -83.6436,
  },
  {
    id: 'wetzel-sra',
    name: 'Wetzel State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['macomb'],
    lat: 42.7653,
    lon: -82.8253,
  },
  {
    id: 'algonac-sp',
    name: 'Algonac State Park',
    category: 'State Park',
    countyIds: ['st-clair'],
    lat: 42.6519,
    lon: -82.5186,
  },
  {
    id: 'lakeport-sp',
    name: 'Lakeport State Park',
    category: 'State Park',
    countyIds: ['st-clair'],
    lat: 43.1286,
    lon: -82.4953,
  },
  {
    id: 'st-clair-flats-swa',
    name: 'St. Clair Flats State Wildlife Area',
    category: 'State Game Area',
    countyIds: ['st-clair'],
    lat: 42.5786,
    lon: -82.6519,
  },
  {
    id: 'port-huron-sga',
    name: 'Port Huron State Game Area',
    category: 'State Game Area',
    countyIds: ['st-clair'],
    lat: 43.0253,
    lon: -82.5819,
  },
  {
    id: 'pointe-mouillee-sga',
    name: 'Pointe Mouillee State Game Area',
    category: 'State Game Area',
    countyIds: ['monroe', 'wayne'],
    lat: 42.0219,
    lon: -83.1953,
  },
  {
    id: 'erie-sga',
    name: 'Erie State Game Area',
    category: 'State Game Area',
    countyIds: ['monroe'],
    lat: 41.7686,
    lon: -83.4553,
  },
  {
    id: 'petersburg-sga',
    name: 'Petersburg State Game Area',
    category: 'State Game Area',
    countyIds: ['monroe'],
    lat: 41.8686,
    lon: -83.6886,
  },
  {
    id: 'sterling-sp',
    name: 'William C. Sterling State Park',
    category: 'State Park',
    countyIds: ['monroe'],
    lat: 41.9253,
    lon: -83.3419,
  },
  {
    id: 'lake-hudson-sra',
    name: 'Lake Hudson State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['lenawee'],
    lat: 41.8486,
    lon: -84.2819,
  },
  {
    id: 'onsted-sga',
    name: 'Onsted State Game Area',
    category: 'State Game Area',
    countyIds: ['lenawee'],
    lat: 42.0353,
    lon: -84.1853,
  },
  {
    id: 'lost-nation-sga',
    name: 'Lost Nation State Game Area',
    category: 'State Game Area',
    countyIds: ['hillsdale'],
    lat: 41.8419,
    lon: -84.5353,
  },
  {
    id: 'somerset-sga',
    name: 'Somerset State Game Area',
    category: 'State Game Area',
    countyIds: ['hillsdale'],
    lat: 42.0419,
    lon: -84.4219,
  },
  {
    id: 'adams-sga',
    name: 'Adams Township State Game Area',
    category: 'State Game Area',
    countyIds: ['hillsdale'],
    lat: 41.9353,
    lon: -84.5053,
  },

  // ======================== SOUTH-CENTRAL & THUMB LP ========================
  {
    id: 'dansville-sga',
    name: 'Dansville State Game Area',
    category: 'State Game Area',
    countyIds: ['ingham'],
    lat: 42.5489,
    lon: -84.3039,
  },
  {
    id: 'rose-lake-swra',
    name: 'Rose Lake State Wildlife Research Area',
    category: 'State Game Area',
    countyIds: ['shiawassee', 'clinton'],
    lat: 42.8014,
    lon: -84.3786,
  },
  {
    id: 'sleepy-hollow-sp',
    name: 'Sleepy Hollow State Park',
    category: 'State Park',
    countyIds: ['clinton'],
    lat: 42.9319,
    lon: -84.4119,
  },
  {
    id: 'maple-river-sga',
    name: 'Maple River State Game Area',
    category: 'State Game Area',
    countyIds: ['gratiot', 'clinton', 'ionia'],
    lat: 43.1186,
    lon: -84.6219,
  },
  {
    id: 'gratiot-saginaw-sga',
    name: 'Gratiot-Saginaw State Game Area',
    category: 'State Game Area',
    countyIds: ['gratiot', 'saginaw'],
    lat: 43.2586,
    lon: -84.3653,
  },
  {
    id: 'shiawassee-river-sga',
    name: 'Shiawassee River State Game Area',
    category: 'State Game Area',
    countyIds: ['saginaw', 'shiawassee'],
    lat: 43.2519,
    lon: -84.0847,
  },
  {
    id: 'crow-island-sga',
    name: 'Crow Island State Game Area',
    category: 'State Game Area',
    countyIds: ['saginaw', 'bay'],
    lat: 43.4886,
    lon: -83.9186,
  },
  {
    id: 'lapeer-sga',
    name: 'Lapeer State Game Area',
    category: 'State Game Area',
    countyIds: ['lapeer'],
    lat: 43.1353,
    lon: -83.2719,
  },
  {
    id: 'metamora-hadley-sra',
    name: 'Metamora-Hadley State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['lapeer'],
    lat: 42.9386,
    lon: -83.3319,
  },
  {
    id: 'genesee-mini-sga',
    name: 'Genesee / Holloway Reservoir Public Hunting Area',
    category: 'State Game Area',
    countyIds: ['genesee', 'lapeer'],
    lat: 43.1186,
    lon: -83.4819,
  },
  {
    id: 'tuscola-sga',
    name: 'Tuscola State Game Area',
    category: 'State Game Area',
    countyIds: ['tuscola'],
    lat: 43.465,
    lon: -83.4561,
  },
  {
    id: 'deford-sga',
    name: 'Deford State Game Area',
    category: 'State Game Area',
    countyIds: ['tuscola'],
    lat: 43.5419,
    lon: -83.2414,
  },
  {
    id: 'cass-city-sga',
    name: 'Cass City State Game Area',
    category: 'State Game Area',
    countyIds: ['tuscola', 'sanilac'],
    lat: 43.5931,
    lon: -83.1753,
  },
  {
    id: 'murphy-lake-sga',
    name: 'Murphy Lake State Game Area',
    category: 'State Game Area',
    countyIds: ['tuscola'],
    lat: 43.2853,
    lon: -83.4953,
  },
  {
    id: 'vassar-sga',
    name: 'Vassar State Game Area',
    category: 'State Game Area',
    countyIds: ['tuscola'],
    lat: 43.3953,
    lon: -83.5253,
  },
  {
    id: 'fish-point-swa',
    name: 'Fish Point State Wildlife Area',
    category: 'State Game Area',
    countyIds: ['tuscola'],
    lat: 43.6986,
    lon: -83.5119,
  },
  {
    id: 'minden-city-sga',
    name: 'Minden City State Game Area',
    category: 'State Game Area',
    countyIds: ['sanilac'],
    lat: 43.6353,
    lon: -82.8286,
  },
  {
    id: 'sanilac-sga',
    name: 'Sanilac State Game Area',
    category: 'State Game Area',
    countyIds: ['sanilac'],
    lat: 43.5219,
    lon: -82.9786,
  },
  {
    id: 'port-crescent-sp',
    name: 'Port Crescent State Park',
    category: 'State Park',
    countyIds: ['huron'],
    lat: 44.0019,
    lon: -83.0686,
  },
  {
    id: 'sleeper-sp',
    name: 'Albert E. Sleeper State Park',
    category: 'State Park',
    countyIds: ['huron'],
    lat: 43.9619,
    lon: -83.2186,
  },
  {
    id: 'verona-sga',
    name: 'Verona State Game Area',
    category: 'State Game Area',
    countyIds: ['huron'],
    lat: 43.8286,
    lon: -82.8786,
  },
  {
    id: 'rush-lake-sga',
    name: 'Rush Lake State Game Area',
    category: 'State Game Area',
    countyIds: ['huron'],
    lat: 43.9619,
    lon: -83.2553,
  },
  {
    id: 'bay-city-sp',
    name: 'Bay City State Park',
    category: 'State Park',
    countyIds: ['bay'],
    lat: 43.6686,
    lon: -83.9053,
  },
  {
    id: 'nayanquing-point-swa',
    name: 'Nayanquing Point State Wildlife Area',
    category: 'State Game Area',
    countyIds: ['bay'],
    lat: 43.7886,
    lon: -83.9486,
  },
  {
    id: 'quanicassee-swa',
    name: 'Quanicassee State Wildlife Area',
    category: 'State Game Area',
    countyIds: ['bay', 'tuscola'],
    lat: 43.5886,
    lon: -83.6719,
  },

  // ======================== SOUTHWEST & WEST-CENTRAL LP ========================
  {
    id: 'yankee-springs-sra',
    name: 'Yankee Springs State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['barry'],
    lat: 42.6258,
    lon: -85.4922,
  },
  {
    id: 'barry-sga',
    name: 'Barry State Game Area',
    category: 'State Game Area',
    countyIds: ['barry'],
    lat: 42.6019,
    lon: -85.4481,
  },
  {
    id: 'middleville-sga',
    name: 'Middleville State Game Area',
    category: 'State Game Area',
    countyIds: ['barry'],
    lat: 42.7353,
    lon: -85.4253,
  },
  {
    id: 'fort-custer-sra',
    name: 'Fort Custer State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['kalamazoo', 'calhoun'],
    lat: 42.3119,
    lon: -85.3453,
  },
  {
    id: 'gourdneck-sga',
    name: 'Gourdneck State Game Area',
    category: 'State Game Area',
    countyIds: ['kalamazoo'],
    lat: 42.1786,
    lon: -85.6219,
  },
  {
    id: 'fulton-sga',
    name: 'Fulton State Game Area',
    category: 'State Game Area',
    countyIds: ['kalamazoo'],
    lat: 42.0853,
    lon: -85.3253,
  },
  {
    id: 'allegan-sga',
    name: 'Allegan State Game Area',
    category: 'State Game Area',
    countyIds: ['allegan'],
    lat: 42.5561,
    lon: -86.0083,
  },
  {
    id: 'kal-haven-van-buren-sp',
    name: 'Van Buren State Park',
    category: 'State Park',
    countyIds: ['van-buren'],
    lat: 42.3319,
    lon: -86.2986,
  },
  {
    id: 'keeler-sga',
    name: 'Keeler State Game Area',
    category: 'State Game Area',
    countyIds: ['van-buren'],
    lat: 42.1086,
    lon: -86.1486,
  },
  {
    id: 'warren-dunes-sp',
    name: 'Warren Dunes State Park',
    category: 'State Park',
    countyIds: ['berrien'],
    lat: 41.9086,
    lon: -86.5953,
  },
  {
    id: 'grand-mere-sp',
    name: 'Grand Mere State Park',
    category: 'State Park',
    countyIds: ['berrien'],
    lat: 42.0086,
    lon: -86.5419,
  },
  {
    id: 'crane-pond-sga',
    name: 'Crane Pond State Game Area',
    category: 'State Game Area',
    countyIds: ['cass'],
    lat: 41.9453,
    lon: -85.8386,
  },
  {
    id: 'three-rivers-sga',
    name: 'Three Rivers State Game Area',
    category: 'State Game Area',
    countyIds: ['st-joseph', 'cass'],
    lat: 41.8853,
    lon: -85.7286,
  },
  {
    id: 'fabius-sga',
    name: 'Fabius State Game Area',
    category: 'State Game Area',
    countyIds: ['st-joseph'],
    lat: 41.9586,
    lon: -85.7153,
  },
  {
    id: 'coldwater-lake-sp',
    name: 'Coldwater Lake State Park',
    category: 'State Park',
    countyIds: ['branch'],
    lat: 41.8286,
    lon: -84.9919,
  },
  {
    id: 'marshall-sga',
    name: 'Calhoun / Kalamazoo River Valley Public Hunting',
    category: 'State Game Area',
    countyIds: ['calhoun'],
    lat: 42.2653,
    lon: -84.9619,
  },
  {
    id: 'eaton-thornapple-sga',
    name: 'Eaton County DNR Public Hunting / Thornapple Area',
    category: 'State Game Area',
    countyIds: ['eaton'],
    lat: 42.6353,
    lon: -84.9853,
  },
  {
    id: 'ionia-sra',
    name: 'Ionia State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['ionia'],
    lat: 42.9319,
    lon: -85.1253,
  },
  {
    id: 'portland-sga',
    name: 'Portland State Game Area',
    category: 'State Game Area',
    countyIds: ['ionia'],
    lat: 42.8419,
    lon: -84.9253,
  },
  {
    id: 'flat-river-sga',
    name: 'Flat River State Game Area',
    category: 'State Game Area',
    countyIds: ['montcalm', 'ionia'],
    lat: 43.1353,
    lon: -85.1619,
  },
  {
    id: 'stanton-sga',
    name: 'Stanton State Game Area',
    category: 'State Game Area',
    countyIds: ['montcalm'],
    lat: 43.2553,
    lon: -85.0886,
  },
  {
    id: 'edmore-sga',
    name: 'Edmore State Game Area',
    category: 'State Game Area',
    countyIds: ['montcalm'],
    lat: 43.4186,
    lon: -85.0419,
  },
  {
    id: 'langston-sga',
    name: 'Langston State Game Area',
    category: 'State Game Area',
    countyIds: ['montcalm'],
    lat: 43.2919,
    lon: -85.2653,
  },
  {
    id: 'rogue-river-sga',
    name: 'Rogue River State Game Area',
    category: 'State Game Area',
    countyIds: ['kent'],
    lat: 43.2353,
    lon: -85.6453,
  },
  {
    id: 'lowell-sga',
    name: 'Lowell State Game Area',
    category: 'State Game Area',
    countyIds: ['kent', 'ionia'],
    lat: 42.9686,
    lon: -85.2786,
  },
  {
    id: 'cannonsburg-sga',
    name: 'Cannonsburg State Game Area',
    category: 'State Game Area',
    countyIds: ['kent'],
    lat: 43.0586,
    lon: -85.4653,
  },
  {
    id: 'bass-river-sra',
    name: 'Bass River State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['ottawa'],
    lat: 43.0153,
    lon: -86.0086,
  },
  {
    id: 'hoffmaster-sp',
    name: 'P.J. Hoffmaster State Park',
    category: 'State Park',
    countyIds: ['muskegon', 'ottawa'],
    lat: 43.1286,
    lon: -86.2653,
  },
  {
    id: 'muskegon-sga',
    name: 'Muskegon State Game Area',
    category: 'State Game Area',
    countyIds: ['muskegon', 'newaygo'],
    lat: 43.2719,
    lon: -86.0486,
  },

  // ======================== NORTHERN LOWER PENINSULA (NLP) ========================
  {
    id: 'huron-manistee-nf-harrisville',
    name: 'Huron-Manistee National Forest - Harrisville',
    category: 'State/National Forest',
    countyIds: ['alcona', 'iosco', 'oscoda', 'ogemaw'],
    lat: 44.6564,
    lon: -83.4281,
  },
  {
    id: 'negwegon-sp',
    name: 'Negwegon State Park',
    category: 'State Park',
    countyIds: ['alcona', 'alpena'],
    lat: 44.8619,
    lon: -83.3186,
  },
  {
    id: 'huron-manistee-nf-grayling',
    name: 'Huron-Manistee National Forest - Grayling / Manistee',
    category: 'State/National Forest',
    countyIds: ['crawford', 'lake', 'manistee', 'mason', 'mecosta', 'montcalm', 'newaygo', 'oceana', 'wexford'],
    lat: 44.6614,
    lon: -84.7147,
  },
  {
    id: 'au-sable-sf',
    name: 'Au Sable State Forest',
    category: 'State/National Forest',
    countyIds: ['crawford', 'roscommon', 'oscoda', 'ogemaw', 'arenac', 'clare', 'gladwin', 'iosco', 'midland', 'isabella'],
    lat: 44.725,
    lon: -84.5122,
  },
  {
    id: 'houghton-lake-sf',
    name: 'Houghton Lake State Forest Area',
    category: 'State/National Forest',
    countyIds: ['roscommon', 'missaukee'],
    lat: 44.3147,
    lon: -84.7647,
  },
  {
    id: 'roscommon-sf',
    name: 'Roscommon State Forest Area',
    category: 'State/National Forest',
    countyIds: ['roscommon'],
    lat: 44.4983,
    lon: -84.5919,
  },
  {
    id: 'hartwick-pines-sp',
    name: 'Hartwick Pines State Park',
    category: 'State Park',
    countyIds: ['crawford'],
    lat: 44.7453,
    lon: -84.6619,
  },
  {
    id: 'rifle-river-sra',
    name: 'Rifle River State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['ogemaw'],
    lat: 44.4053,
    lon: -83.9753,
  },
  {
    id: 'wigwam-bay-swa',
    name: 'Wigwam Bay State Wildlife Area',
    category: 'State Game Area',
    countyIds: ['arenac'],
    lat: 44.0119,
    lon: -83.7586,
  },
  {
    id: 'gladwin-sga',
    name: 'Gladwin State Game Area',
    category: 'State Game Area',
    countyIds: ['gladwin'],
    lat: 44.1153,
    lon: -84.5353,
  },
  {
    id: 'kawkawlin-midland-sga',
    name: 'Midland / Kawkawlin Creek State Game Area',
    category: 'State Game Area',
    countyIds: ['midland'],
    lat: 43.6919,
    lon: -84.2286,
  },
  {
    id: 'haymarsh-lake-sga',
    name: 'Haymarsh Lake State Game Area',
    category: 'State Game Area',
    countyIds: ['mecosta'],
    lat: 43.7586,
    lon: -85.3419,
  },
  {
    id: 'martiny-lake-sga',
    name: 'Martiny Lake State Game Area',
    category: 'State Game Area',
    countyIds: ['mecosta'],
    lat: 43.7253,
    lon: -85.2086,
  },
  {
    id: 'ludington-sp',
    name: 'Ludington State Park',
    category: 'State Park',
    countyIds: ['mason'],
    lat: 44.0353,
    lon: -86.5053,
  },
  {
    id: 'pere-marquette-sf',
    name: 'Pere Marquette State Forest',
    category: 'State/National Forest',
    countyIds: ['lake', 'osceola', 'wexford', 'missaukee', 'kalkaska', 'grand-traverse', 'benzie', 'leelanau', 'manistee', 'mason', 'mecosta', 'newaygo', 'oceana'],
    lat: 44.1653,
    lon: -85.6419,
  },
  {
    id: 'manistee-river-sga',
    name: 'Manistee River State Game Area',
    category: 'State Game Area',
    countyIds: ['manistee'],
    lat: 44.2653,
    lon: -86.2453,
  },
  {
    id: 'betsie-river-sga',
    name: 'Betsie River State Game Area',
    category: 'State Game Area',
    countyIds: ['benzie'],
    lat: 44.6186,
    lon: -86.1853,
  },
  {
    id: 'pentwater-river-sga',
    name: 'Pentwater River State Game Area',
    category: 'State Game Area',
    countyIds: ['oceana'],
    lat: 43.7486,
    lon: -86.4053,
  },
  {
    id: 'leelanau-sp',
    name: 'Leelanau State Park',
    category: 'State Park',
    countyIds: ['leelanau'],
    lat: 45.1886,
    lon: -85.5686,
  },
  {
    id: 'mackinaw-sf',
    name: 'Mackinaw State Forest',
    category: 'State/National Forest',
    countyIds: ['cheboygan', 'emmet', 'charlevoix', 'antrim', 'otsego', 'montmorency', 'alpena', 'presque-isle', 'kalkaska'],
    lat: 45.2886,
    lon: -84.4219,
  },
  {
    id: 'pigeon-river-sf',
    name: 'Pigeon River Country State Forest',
    category: 'State/National Forest',
    countyIds: ['otsego', 'cheboygan', 'montmorency'],
    lat: 45.1619,
    lon: -84.4553,
  },
  {
    id: 'wilderness-sp',
    name: 'Wilderness State Park',
    category: 'State Park',
    countyIds: ['emmet'],
    lat: 45.7353,
    lon: -84.9386,
  },
  {
    id: 'cheboygan-sp',
    name: 'Cheboygan State Park',
    category: 'State Park',
    countyIds: ['cheboygan'],
    lat: 45.6586,
    lon: -84.4053,
  },
  {
    id: 'onaway-sp',
    name: 'Onaway State Park',
    category: 'State Park',
    countyIds: ['presque-isle'],
    lat: 45.4353,
    lon: -84.2286,
  },
  {
    id: 'thompsons-harbor-sp',
    name: "Thompson's Harbor State Park",
    category: 'State Park',
    countyIds: ['presque-isle'],
    lat: 45.3486,
    lon: -83.5753,
  },
  {
    id: 'rockport-sra',
    name: 'Rockport State Recreation Area',
    category: 'State Recreation Area',
    countyIds: ['alpena', 'presque-isle'],
    lat: 45.2053,
    lon: -83.3919,
  },
  {
    id: 'clear-lake-sp',
    name: 'Clear Lake State Park',
    category: 'State Park',
    countyIds: ['montmorency'],
    lat: 45.1186,
    lon: -84.1653,
  },
  {
    id: 'fishermans-island-sp',
    name: "Fisherman's Island State Park",
    category: 'State Park',
    countyIds: ['charlevoix'],
    lat: 45.2753,
    lon: -85.3419,
  },
  {
    id: 'jordan-valley-sf',
    name: 'Jordan Valley Management Area (Mackinaw SF)',
    category: 'State/National Forest',
    countyIds: ['antrim', 'charlevoix'],
    lat: 45.0586,
    lon: -85.0153,
  },

  // ======================== UPPER PENINSULA (UP) ========================
  {
    id: 'escanaba-river-sf',
    name: 'Escanaba River State Forest',
    category: 'State/National Forest',
    countyIds: ['marquette', 'delta', 'dickinson', 'menominee', 'alger'],
    lat: 46.285,
    lon: -87.4519,
  },
  {
    id: 'craig-lake-sp',
    name: 'Craig Lake State Park',
    category: 'State Park',
    countyIds: ['baraga', 'marquette'],
    lat: 46.5919,
    lon: -88.1753,
  },
  {
    id: 'van-riper-sp',
    name: 'Van Riper State Park',
    category: 'State Park',
    countyIds: ['marquette'],
    lat: 46.5186,
    lon: -87.9819,
  },
  {
    id: 'wells-sp',
    name: 'J.W. Wells State Park',
    category: 'State Park',
    countyIds: ['menominee'],
    lat: 45.3886,
    lon: -87.3653,
  },
  {
    id: 'lake-superior-sf',
    name: 'Lake Superior State Forest',
    category: 'State/National Forest',
    countyIds: ['luce', 'chippewa', 'mackinac', 'schoolcraft', 'alger'],
    lat: 46.5653,
    lon: -85.4686,
  },
  {
    id: 'tahquamenon-falls-sp',
    name: 'Tahquamenon Falls State Park',
    category: 'State Park',
    countyIds: ['chippewa', 'luce'],
    lat: 46.5786,
    lon: -85.2553,
  },
  {
    id: 'muskallonge-lake-sp',
    name: 'Muskallonge Lake State Park',
    category: 'State Park',
    countyIds: ['luce'],
    lat: 46.6786,
    lon: -85.6053,
  },
  {
    id: 'indian-lake-sp',
    name: 'Indian Lake State Park',
    category: 'State Park',
    countyIds: ['schoolcraft'],
    lat: 45.9786,
    lon: -86.3319,
  },
  {
    id: 'fayette-historic-sp',
    name: 'Fayette Historic State Park',
    category: 'State Park',
    countyIds: ['delta'],
    lat: 45.7186,
    lon: -86.6586,
  },
  {
    id: 'hiawatha-nf',
    name: 'Hiawatha National Forest',
    category: 'State/National Forest',
    countyIds: ['alger', 'chippewa', 'delta', 'mackinac', 'marquette', 'schoolcraft'],
    lat: 46.2386,
    lon: -86.5286,
  },
  {
    id: 'copper-country-sf',
    name: 'Copper Country State Forest',
    category: 'State/National Forest',
    countyIds: ['baraga', 'gogebic', 'houghton', 'iron', 'keweenaw', 'ontonagon'],
    lat: 46.6953,
    lon: -88.6286,
  },
  {
    id: 'ottawa-nf',
    name: 'Ottawa National Forest',
    category: 'State/National Forest',
    countyIds: ['baraga', 'gogebic', 'houghton', 'iron', 'marquette', 'ontonagon'],
    lat: 46.3953,
    lon: -89.1153,
  },
  {
    id: 'porcupine-mountains-sp',
    name: 'Porcupine Mountains Wilderness State Park',
    category: 'State Park',
    countyIds: ['ontonagon', 'gogebic'],
    lat: 46.7853,
    lon: -89.7619,
  },
  {
    id: 'bewabic-sp',
    name: 'Bewabic State Park',
    category: 'State Park',
    countyIds: ['iron'],
    lat: 46.1053,
    lon: -88.4153,
  },
  {
    id: 'fort-wilkins-sp',
    name: 'Fort Wilkins Historic State Park / Copper Harbor Area',
    category: 'State Park',
    countyIds: ['keweenaw'],
    lat: 47.4686,
    lon: -87.8686,
  },
];

export function formatCountyName(county: MichiganCounty): string {
  return `${county.name} County`;
}

export function getCountyById(countyId: string): MichiganCounty | undefined {
  return MICHIGAN_COUNTIES.find((c) => c.id === countyId);
}

/**
 * Computes great-circle distance in statute miles between two GPS points.
 */
export function haversineDistanceMiles(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 3958.8; // Earth radius in miles
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Returns the closest Michigan county center to any (lat, lon) coordinate
 * for instant, offline-safe county, region (SLP/NLP/UP), and DNR Zone (A-D) lookup.
 */
export function findNearestMichiganCounty(lat: number, lon: number): MichiganCounty {
  let best = getCountyById(DEFAULT_COUNTY_ID) ?? MICHIGAN_COUNTIES[0];
  let bestDist = Number.POSITIVE_INFINITY;

  for (const county of MICHIGAN_COUNTIES) {
    const dist = haversineDistanceMiles(lat, lon, county.lat, county.lon);
    if (dist < bestDist) {
      bestDist = dist;
      best = county;
    }
  }

  return best;
}

/**
 * Checks whether a dropped pin falls inside or within `maxMiles` (default 1.5 mi)
 * of a known Michigan DNR public hunting property.
 */
export function findNearbyPublicLand(
  lat: number,
  lon: number,
  maxMiles = 1.5
): { area: PublicLandArea; distanceMiles: number } | null {
  let closest: { area: PublicLandArea; distanceMiles: number } | null = null;

  for (const area of MICHIGAN_PUBLIC_LANDS) {
    const distanceMiles = haversineDistanceMiles(lat, lon, area.lat, area.lon);
    if (distanceMiles <= maxMiles && (!closest || distanceMiles < closest.distanceMiles)) {
      closest = { area, distanceMiles };
    }
  }

  return closest;
}

/**
 * Matches an Open-Meteo `admin2` string (e.g., "Livingston County", "Saint Clair County")
 * to its corresponding `MichiganCounty` entry.
 */
export function findCountyByAdmin2(admin2?: string): MichiganCounty | undefined {
  if (!admin2) return undefined;
  const normalized = admin2
    .toLowerCase()
    .replace(/\bcounty\b/g, '')
    .replace(/\bsaint\b/g, 'st')
    .replace(/[^a-z0-9]+/g, '')
    .trim();

  if (!normalized) return undefined;

  return MICHIGAN_COUNTIES.find((c) => {
    const countyNorm = c.name
      .toLowerCase()
      .replace(/\bsaint\b/g, 'st')
      .replace(/[^a-z0-9]+/g, '');
    return countyNorm === normalized;
  });
}

export function getPublicLandById(areaId: string): PublicLandArea | undefined {
  return MICHIGAN_PUBLIC_LANDS.find((a) => a.id === areaId);
}

/**
 * Returns all Michigan DNR public hunting lands mapped to a county.
 * Ensures every county always has at least a county-wide DNR public land fallback.
 */
export function getPublicLandsForCounty(countyId: string): PublicLandArea[] {
  const matches = MICHIGAN_PUBLIC_LANDS.filter((area) => area.countyIds.includes(countyId));
  if (matches.length > 0) return matches;

  const county = getCountyById(countyId);
  if (!county) return [];

  return [
    {
      id: `public-general-${county.id}`,
      name: `${county.name} County Public Land / DNR Access`,
      category: 'State/National Forest',
      countyIds: [county.id],
      lat: county.lat,
      lon: county.lon,
    },
  ];
}

export function resolveStandLocation(
  countyId?: string,
  areaId?: string
): { county: MichiganCounty; area: PublicLandArea | null } {
  const fallbackCounty = getCountyById(DEFAULT_COUNTY_ID) ?? MICHIGAN_COUNTIES[0];
  const county = (countyId ? getCountyById(countyId) : undefined) ?? fallbackCounty;

  if (!areaId || areaId === PRIVATE_CUSTOM_AREA_ID || areaId.startsWith('private-')) {
    return { county, area: null };
  }

  const exact = getPublicLandById(areaId);
  if (exact) {
    return { county, area: exact };
  }

  const countyAreas = getPublicLandsForCounty(county.id);
  const generalMatch = countyAreas.find((a) => a.id === areaId);
  return { county, area: generalMatch ?? countyAreas[0] ?? null };
}
