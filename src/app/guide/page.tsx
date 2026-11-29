import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  CloudRain,
  Compass,
  Database,
  ExternalLink,
  Gauge,
  Map as MapIcon,
  MapPin,
  Moon,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Sparkles,
  Sun,
  ThermometerSnowflake,
  Trees,
  Users,
  Wind,
} from 'lucide-react';
import { MICHIGAN_DNR_REGULATIONS_URL } from '@/lib/huntEngine';

export const metadata: Metadata = {
  title: 'How It Works & User Guide | Michigan Whitetail Predictor',
  description:
    'Learn how MI Whitetails calculates 0–100 whitetail movement scores from cold fronts, barometric pressure, stand wind geometry, Michigan rut biology, lunar transits, and DNR shooting hours.',
  alternates: {
    canonical: '/guide',
  },
  openGraph: {
    title: 'How It Works & User Guide | Michigan Whitetail Predictor',
    description:
      'Transparent breakdown of the 0–100 Michigan whitetail sit-scoring algorithm, live weather/solunar data sources, Michigan DNR Time Zones, and quick-start guide.',
    url: 'https://miwhitetails.com/guide',
    siteName: 'MI Whitetails — Whitetail Movement & Stand Predictor',
    type: 'website',
  },
};

const RATING_TIERS = [
  {
    name: 'Prime',
    range: '78 – 100',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    accentClass: 'border-emerald-500/35 bg-emerald-950/20',
    summary:
      'High-odds daylight movement window — prioritize your best stand and consider an all-day sit during the rut.',
  },
  {
    name: 'Good',
    range: '60 – 77',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    accentClass: 'border-amber-500/30 bg-amber-950/15',
    summary:
      'Above-average deer activity and favorable conditions with strong wind or weather tailwinds.',
  },
  {
    name: 'Fair',
    range: '40 – 59',
    badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    accentClass: 'border-yellow-500/25 bg-yellow-950/10',
    summary:
      'Moderate movement expected; terrain funnels, low-impact entry, and food-to-bedding edges matter most.',
  },
  {
    name: 'Poor',
    range: '0 – 39',
    badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40',
    accentClass: 'border-red-500/30 bg-red-950/15',
    summary:
      'Suppressed daylight movement or an unfavorable ("Blown") wind for that stand — consider an alternate stand or glassing.',
  },
] as const;

const DNR_ZONES = [
  {
    zone: 'Zone A',
    offset: '+0 min',
    coverage: 'Eastern Lower Peninsula & Eastern UP (baseline meridian, incl. Livingston, Oakland, Huron, Chippewa)',
  },
  {
    zone: 'Zone B',
    offset: '+6 min',
    coverage: 'Central Lower Peninsula & Central UP (incl. Ingham, Isabella, Roscommon, Alger, Marquette)',
  },
  {
    zone: 'Zone C',
    offset: '+12 min',
    coverage: 'Western Lower Peninsula & West-Central UP (incl. Kent, Muskegon, Grand Traverse, Dickinson*, Menominee*)',
  },
  {
    zone: 'Zone D',
    offset: '+18 min',
    coverage: 'Far Western Upper Peninsula (Baraga, Gogebic*, Houghton, Iron*, Keweenaw, Ontonagon, western Marquette)',
  },
] as const;

export default function GuidePage() {
  return (
    <main className="min-h-screen bg-stone-950 text-stone-100 pb-16 overflow-x-hidden">
      <div className="max-w-5xl mx-auto w-full px-3.5 sm:px-6 md:px-8 pt-6 sm:pt-8 space-y-10">
        {/* 1. Page Header & Quick App Overview */}
        <section className="rounded-2xl border border-stone-800 bg-gradient-to-br from-stone-900 via-stone-900 to-emerald-950/40 p-5 sm:p-8 shadow-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold tracking-wide uppercase mb-4">
            <BookOpen className="w-3.5 h-3.5" />
            <span>How It Works &amp; User Guide</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
            Transparent Whitetail Movement Scoring for Michigan Hunters
          </h1>

          <p className="mt-3 text-sm sm:text-base text-stone-300 leading-relaxed max-w-3xl">
            <strong className="text-white">MI Whitetails</strong> (
            <span className="text-emerald-400 font-medium">miwhitetails.com</span>) combines live
            hyper-local hourly weather forecasts, stand-specific wind geometry, Michigan regional
            whitetail rut and estrus biology, lunar transits, and official Michigan DNR legal
            shooting hours into an actionable{' '}
            <strong className="text-white">0–100 Movement Score</strong> for every Morning and
            Evening sit over the next 10 days—365 days a year across all 83 Michigan counties.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>View 10-Day Forecast</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
            <Link
              href="/map"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-100 text-sm font-semibold transition-colors"
            >
              <MapIcon className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>Open Hunt Map</span>
            </Link>
          </div>
        </section>

        {/* 2. Score Rating Tiers & 0-100 Engine Breakdown */}
        <section className="space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>How the 0–100 Sit Score Is Calculated</span>
            </h2>
            <p className="text-sm text-stone-400 leading-relaxed">
              Every Morning sit (starting at DNR legal light) and Evening sit (ending at DNR legal
              stop) is scored independently across seven weighted factors, then clamped to{' '}
              <code className="text-emerald-300 bg-stone-900 px-1.5 py-0.5 rounded border border-stone-800 text-xs">
                0 – 100
              </code>
              . No hidden black box—every point below matches the live scoring engine.
            </p>
          </div>

          {/* Score Rating Tiers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {RATING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`rounded-xl border p-4 flex flex-col gap-2 ${tier.accentClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${tier.badgeClass}`}
                  >
                    {tier.name}
                  </span>
                  <span className="text-sm font-mono font-bold text-white">{tier.range}</span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">{tier.summary}</p>
              </div>
            ))}
          </div>

          {/* 7 Scoring Categories */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Factor 1: Rut & Seasonal Biology */}
            <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 inline-flex items-center justify-center shrink-0">
                    <Trees className="w-4 h-4 text-emerald-400" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      1. Biological Rut &amp; Seasonal Phase
                    </h3>
                    <p className="text-xs text-stone-400">Calibrated for SLP, NLP &amp; UP</p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold font-mono">
                  +12 to +30 pts
                </span>
              </div>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Whitetail rut timing shifts north across Michigan: <strong className="text-white">SLP</strong>{' '}
                (Southern Lower Peninsula) runs baseline dates, <strong className="text-white">NLP</strong>{' '}
                shifts ~4–5 days later, and the <strong className="text-white">UP</strong> shifts
                ~7–8 days later. Year-round off-season scouting phases keep movement scores active
                from January 2 through September 30.
              </p>

              <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 divide-y divide-stone-800/70 text-xs">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Peak Rut <span className="text-stone-500">(SLP Nov 5–18 • NLP 10–21 • UP 13–24)</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+30 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Pre-Rut <span className="text-stone-500">(Seeking &amp; scrapes)</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+23 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Post-Rut &amp; Lockdown</span>
                  <span className="font-mono font-bold text-amber-300 shrink-0 ml-2">+16 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Late Season / Early Season</span>
                  <span className="font-mono font-bold text-stone-300 shrink-0 ml-2">+13 / +12 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-300">
                    Off-Season Scouting{' '}
                    <span className="text-stone-500">(Winter / Spring / Velvet / Shed)</span>
                  </span>
                  <span className="font-mono font-semibold text-stone-300 shrink-0 ml-2">
                    +12 to +17 pts
                  </span>
                </div>
              </div>
            </article>

            {/* Factor 2: 24-Hour Temp Delta */}
            <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/30 inline-flex items-center justify-center shrink-0">
                    <ThermometerSnowflake className="w-4 h-4 text-sky-400" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      2. 24-Hour Temperature Delta &amp; Cold Fronts
                    </h3>
                    <p className="text-xs text-stone-400">Same-hour 24h comparison</p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold font-mono">
                  +2 to +25 pts
                </span>
              </div>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Relative temperature drop matters far more than raw temperature alone. The engine
                compares the sit temperature to the exact same hour 24 hours earlier to detect
                movement-triggering autumn cold fronts versus movement-suppressing warm-ups.
              </p>

              <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 divide-y divide-stone-800/70 text-xs">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Major cold front (≤ −14°F drop)</span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+25 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Noticeable drop (−7°F to −13°F)</span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+18 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Steady temperatures (−6°F to +9°F)</span>
                  <span className="font-mono font-bold text-stone-300 shrink-0 ml-2">+10 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Unseasonable warm-up (≥ +10°F jump)</span>
                  <span className="font-mono font-bold text-amber-400 shrink-0 ml-2">+2 pts</span>
                </div>
              </div>
            </article>

            {/* Factor 3: Barometric Pressure */}
            <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 inline-flex items-center justify-center shrink-0">
                    <Gauge className="w-4 h-4 text-indigo-400" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      3. Barometric Pressure &amp; 6-Hour Trend
                    </h3>
                    <p className="text-xs text-stone-400">±0.04 inHg/6h trend threshold</p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold font-mono">
                  +5 to +15 pts
                </span>
              </div>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Rising pressure behind a passing cold front and falling pressure ahead of incoming
                storms are two of the strongest feeding triggers for Michigan whitetails. A 6-hour
                change of <strong className="text-white">≥ +0.04&quot;</strong> is classified as
                Rising; <strong className="text-white">≤ −0.04&quot;</strong> is Falling.
              </p>

              <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 divide-y divide-stone-800/70 text-xs">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Rising trend &amp; high pressure (≥ 30.00&quot; inHg)
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+15 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Falling trend ahead of system (≥ 40% precip)
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+13 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">High steady pressure (≥ 30.10&quot; inHg)</span>
                  <span className="font-mono font-bold text-amber-300 shrink-0 ml-2">+11 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Neutral or low steady pressure</span>
                  <span className="font-mono font-bold text-stone-300 shrink-0 ml-2">+5 pts</span>
                </div>
              </div>
            </article>

            {/* Factor 4: Wind Geometry, Speed & Gusts */}
            <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 inline-flex items-center justify-center shrink-0">
                    <Wind className="w-4 h-4 text-amber-400" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      4. Stand Wind Geometry, Speed &amp; Gusts
                    </h3>
                    <p className="text-xs text-stone-400">#1 make-or-break stand factor</p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold font-mono">
                  −35 to +15 pts
                </span>
              </div>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Even a peak-rut cold front fails if your scent blows into bedding. Wind direction is
                compared against your stand&apos;s configured <strong className="text-white">Safe</strong>{' '}
                and <strong className="text-white">Bad</strong> compass angles, then combined with
                sustained wind speed and peak gusts.
              </p>

              <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 divide-y divide-stone-800/70 text-xs">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-red-300 font-medium">
                    Bad Wind (&ldquo;Blown&rdquo; — within 30° of Bad Wind)
                  </span>
                  <span className="font-mono font-bold text-red-400 shrink-0 ml-2">−30 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-emerald-300 font-medium">
                    Safe Wind (&ldquo;Ideal&rdquo; — within 35° of Safe Wind)
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+5 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Ideal steady breeze (5–14 mph, gusts &lt; 25 mph)
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+10 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Moderate (4 or 15–22 mph) / Calm (&lt; 4 mph swirling)
                  </span>
                  <span className="font-mono font-bold text-stone-300 shrink-0 ml-2">+6 / +4 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-amber-300 font-medium">
                    High wind (&gt; 22 mph sustained or ≥ 25 mph gusts)
                  </span>
                  <span className="font-mono font-bold text-red-400 shrink-0 ml-2">−5 pts</span>
                </div>
              </div>
            </article>

            {/* Factor 5: Hunting Pressure & Land Type */}
            <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/30 inline-flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4 text-orange-400" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      5. Hunting Pressure &amp; Land Type
                    </h3>
                    <p className="text-xs text-stone-400">Public vs. Private &amp; Opening Days</p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-300 text-xs font-bold font-mono">
                  +3 to +15 pts
                </span>
              </div>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Public lands (State Parks, State Recreation Areas, and State Game Areas) experience
                dramatically sharper weekend pressure swings than private parcels. Opening mornings
                (Oct 1, Nov 15, and the 1st Friday of Dec) reward stationary stands as hunter entry
                pushes deer, while opening evenings suffer erratic pressure.
              </p>

              <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 divide-y divide-stone-800/70 text-xs">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Mid-week Tue–Thu (Public / Private)</span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+15 / +14 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Opening Day (Morning / Evening)</span>
                  <span className="font-mono font-bold text-amber-300 shrink-0 ml-2">+13 / +3 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Off-Season Scouting (zero pressure)</span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+12 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Monday / Friday (Public &amp; Private)</span>
                  <span className="font-mono font-bold text-stone-300 shrink-0 ml-2">+10 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">Weekend Sat–Sun (Private / Public)</span>
                  <span className="font-mono font-bold text-amber-400 shrink-0 ml-2">+8 / +3 pts</span>
                </div>
              </div>
            </article>

            {/* Factor 6: Snow Cover & Precipitation */}
            <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/30 inline-flex items-center justify-center shrink-0">
                    <Snowflake className="w-4 h-4 text-cyan-400" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      6. Snow Cover &amp; Precipitation
                    </h3>
                    <p className="text-xs text-stone-400">Food concentration vs. downpours</p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-bold font-mono">
                  −28 to +12 pts
                </span>
              </div>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                December snowpack and active snowfall concentrate deer on high-carbohydrate food
                sources, while pre-front dry windows stay unpenalized. Steady moderate rain and
                heavy soaking downpours apply steep penalties so wet sits realistically drop in
                score instead of being masked by wind or barometer bonuses.
              </p>

              <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 divide-y divide-stone-800/70 text-xs">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    December snow cover (≥ 2.0&quot; ground depth)
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+8 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Active snowfall (&gt; 0&quot; snow during sit)
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 ml-2">+4 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-stone-200 font-medium">
                    Light mist / passing drizzle (&lt; 0.02&quot; &amp; &lt; 65% vs. light showers)
                  </span>
                  <span className="font-mono font-bold text-amber-300 shrink-0 ml-2">+2 / −3 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-amber-300 font-medium">
                    Steady moderate rain (≥ 0.06&quot; &amp; ≥ 65% prob, or WMO 63/81)
                  </span>
                  <span className="font-mono font-bold text-amber-400 shrink-0 ml-2">−16 pts</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-red-300 font-medium">
                    Heavy / soaking rain (≥ 0.15&quot; or WMO 65/82/95–99)
                  </span>
                  <span className="font-mono font-bold text-red-400 shrink-0 ml-2">−28 pts</span>
                </div>
              </div>
            </article>

            {/* Factor 7: Solunar & Moon Phase (Full width on md) */}
            <article className="md:col-span-2 rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-500/30 inline-flex items-center justify-center shrink-0">
                    <Moon className="w-4 h-4 text-violet-400" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      7. Solunar &amp; Moon Phase Modifier
                    </h3>
                    <p className="text-xs text-stone-400">
                      Balanced fine-tuning — never overrides wind or cold fronts
                    </p>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 text-xs font-bold font-mono">
                  −4 to +8 pts
                </span>
              </div>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Lunar transits and overnight illumination fine-tune the sit score within a balanced{' '}
                <strong className="text-white">−4 to +8 point</strong> cap so weather fronts and
                stand wind always remain primary.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-200 font-semibold">Solunar Window Overlap</span>
                    <span className="font-mono font-bold text-emerald-400">+5 pts</span>
                  </div>
                  <p className="text-stone-400 leading-relaxed">
                    Overhead Transit, Underfoot Transit, Moonrise, or Moonset falls within ±30 min
                    of your sit window (adds a lunar badge on the sit card).
                  </p>
                </div>

                <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-200 font-semibold">Dark Night (≤ 20% Illum.)</span>
                    <span className="font-mono font-bold text-emerald-400">+3 pts</span>
                  </div>
                  <p className="text-stone-400 leading-relaxed">
                    New Moon and dark crescent nights limit overnight feeding and push stronger
                    daylight travel at dawn and dusk.
                  </p>
                </div>

                <div className="rounded-lg bg-stone-950/70 border border-stone-800/80 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-200 font-semibold">Bright Moon (≥ 85% Illum.)</span>
                    <span className="font-mono font-bold text-amber-300">−3 / +2 pts</span>
                  </div>
                  <p className="text-stone-400 leading-relaxed">
                    Bright full moons encourage overnight feeding and shift daytime activity toward
                    midday (10 AM–2 PM): −3 pts normally, or +2 pts during Peak Rut cruising.
                  </p>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* 3. Live Data Sources & Michigan DNR Rules */}
        <section className="space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Database className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Live Data Sources &amp; Michigan DNR Rules</span>
            </h2>
            <p className="text-sm text-stone-400">
              Powered by open meteorological, astronomical, and official Michigan DNR hunting zone
              references—zero third-party tracking or API key walls.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-white font-bold text-base">
                <CloudRain className="w-4 h-4 text-sky-400 shrink-0" />
                <h3>Open-Meteo Weather &amp; Geocoding APIs</h3>
              </div>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Every forecast fetches live hyper-local hourly data for your exact stand
                coordinates: air temperature, wind-chill feels-like temperature, 10-meter wind
                direction/speed/gusts, surface barometric pressure (converted to inHg), cloud cover,
                relative humidity, liquid precipitation, snowfall, and ground snow depth—plus
                instant Michigan ZIP code and town geocoding for private land stands.
              </p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-white font-bold text-base">
                <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                <h3>SunCalc Astronomical Engine</h3>
              </div>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Computes exact daily sunrise and sunset times, lunar phase name and illumination
                percentage, local moonrise and moonset, and Overhead / Underfoot lunar meridian
                transits calibrated to your stand&apos;s latitude, longitude, and Michigan time zone.
              </p>
            </div>
          </div>

          {/* Michigan DNR Time Zones & Legal Shooting Hours */}
          <div className="rounded-xl border border-emerald-500/30 bg-stone-900/90 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/35 inline-flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-emerald-400" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Michigan DNR Hunting Time Zones (A–D) &amp; Legal Shooting Hours
                  </h3>
                  <p className="text-xs text-stone-400">
                    Wildlife Conservation Order 2.5 • 30 min before sunrise to 30 min after sunset
                  </p>
                </div>
              </div>

              <a
                href={MICHIGAN_DNR_REGULATIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Official Michigan DNR Deer Regs</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>

            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              Michigan DNR divides all 83 counties into four longitudinal Hunting Time Zones anchored
              to Zone A (<strong className="text-white">30 minutes before sunrise</strong> to{' '}
              <strong className="text-white">30 minutes after sunset</strong>), shifting legal start
              and stop times westward in 6-minute increments. Every daily forecast card automatically
              aligns Morning start and Evening stop times to your county&apos;s official zone—and
              displays <strong className="text-white">Central Time (CT)</strong> for{' '}
              <strong className="text-stone-100">Dickinson, Gogebic, Iron, and Menominee</strong>{' '}
              counties (Eastern Time for the other 79 counties).
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {DNR_ZONES.map((z) => (
                <div
                  key={z.zone}
                  className="rounded-lg bg-stone-950/75 border border-stone-800 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-300">{z.zone}</span>
                    <span className="text-xs font-mono font-semibold text-white bg-stone-800 px-2 py-0.5 rounded">
                      {z.offset}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">{z.coverage}</p>
                </div>
              ))}
            </div>

            <p className="text-xs text-stone-400">
              * Counties using Central Time (<strong className="text-stone-300">CT</strong>):
              Dickinson, Gogebic, Iron, and Menominee. Season badges on every forecast card and map
              pin link directly to the official Michigan DNR Deer Hunting Regulations page—always
              verify current bag limits, antler point restrictions, and local unit rules before
              hunting.
            </p>
          </div>
        </section>

        {/* 4. Quick-Start User Guide (4 Simple Steps) */}
        <section className="space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Quick-Start User Guide</span>
            </h2>
            <p className="text-sm text-stone-400">
              Go from zero to personalized stand forecasts across Michigan in under two minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Set Up Your Stands</span>
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Tap <strong className="text-white">Manage / Add Stand</strong> on the dashboard to
                pick any of Michigan&apos;s 83 counties and 90+ DNR State Parks, Recreation Areas, or
                State Game Areas—or switch to <strong className="text-white">Private Land</strong>{' '}
                and search your ZIP code or town. Tap the 8-point compass buttons to mark your{' '}
                <strong className="text-emerald-300">Safe</strong> and{' '}
                <strong className="text-red-300">Bad</strong> wind directions.
              </p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                  2
                </span>
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Compare Morning vs. Evening Sits</span>
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Scan the 10-day forecast cards on{' '}
                <Link href="/" className="text-emerald-400 hover:underline font-medium">
                  10-Day Forecast
                </Link>{' '}
                for cold-front drops, rising barometer trends, regional rut/estrus phase details,
                lunar transit overlaps, DNR legal shooting hours, and stand wind warnings before you
                pick your sit.
              </p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                  3
                </span>
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <MapIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Scout Regionally on the Hunt Map</span>
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Open the{' '}
                <Link href="/map" className="text-emerald-400 hover:underline font-medium">
                  Hunt Map
                </Link>{' '}
                to pan and zoom across Michigan and compare live scores across public lands and your
                saved stands. Switch to <strong className="text-white">Satellite</strong> or{' '}
                <strong className="text-white">Topo</strong> view and click{' '}
                <strong className="text-white">Drop Pin</strong> to place and fine-tune an exact tree
                stand GPS location—county and DNR Zone auto-detect instantly.
              </p>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                  4
                </span>
                <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Sync Across Devices &amp; Install PWA</span>
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                Create a free, zero-email <strong className="text-white">Username &amp; Password</strong>{' '}
                account to back up and sync your stand profiles across phone and desktop. On mobile,
                use <strong className="text-white">Install App</strong> (Android) or{' '}
                <strong className="text-white">Share → Add to Home Screen</strong> (iOS Safari) for
                full-screen home-screen access and cached forecasts in low-signal deer blinds.
              </p>
            </div>
          </div>

          {/* Bottom CTA */}
          <div className="rounded-xl border border-stone-800 bg-stone-900/60 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white">Ready to plan your next sit?</h3>
              <p className="text-xs sm:text-sm text-stone-400 mt-0.5">
                Jump straight into live 10-day forecasts or drop a pin on your favorite Michigan ridge.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <Link
                href="/"
                className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>10-Day Forecast</span>
              </Link>
              <Link
                href="/map"
                className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 text-sm font-semibold transition-colors"
              >
                <MapIcon className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>Hunt Map</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
