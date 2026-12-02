import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  CloudRain,
  Database,
  ExternalLink,
  HardDrive,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy | Michigan Whitetail Predictor',
  description:
    'Privacy Policy for MI Whitetails (miwhitetails.com & Android app) operated by Urban Cowboy Restorations: minimal data collection, stand storage, third-party weather/map tiles, and self-service account deletion.',
  alternates: {
    canonical: '/privacy',
  },
  openGraph: {
    title: 'Privacy Policy | Michigan Whitetail Predictor',
    description:
      'How MI Whitetails handles optional accounts, hunting stand coordinates, local storage, third-party weather/map tiles, and self-service account deletion.',
    url: 'https://miwhitetails.com/privacy',
    siteName: 'MI Whitetails — Whitetail Movement & Stand Predictor',
    type: 'website',
  },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-stone-950 text-stone-100 pb-16 overflow-x-hidden">
      <div className="max-w-4xl mx-auto w-full px-3.5 sm:px-6 md:px-8 pt-6 sm:pt-8 space-y-8">
        {/* Header */}
        <section className="rounded-2xl border border-stone-800 bg-gradient-to-br from-stone-900 via-stone-900 to-emerald-950/35 p-5 sm:p-8 shadow-xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold tracking-wide uppercase">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Privacy Policy</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            MI Whitetails Privacy Policy
          </h1>

          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            This Privacy Policy describes how{' '}
            <a
              href="https://urbancowboy.us/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4 font-semibold inline-flex items-center gap-1"
            >
              <span>Urban Cowboy Restorations</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>{' '}
            (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) collects, uses, and protects
            information when you use <strong className="text-white">MI Whitetails</strong> (
            <span className="text-emerald-300 font-medium">https://miwhitetails.com</span> and the
            MI Whitetails Android app, package{' '}
            <code className="text-xs bg-stone-950 px-1.5 py-0.5 rounded border border-stone-800 text-stone-200">
              com.miwhitetails.twa
            </code>
            ).
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-800/80 text-xs text-stone-400">
            <span>Last Updated: December 2, 2026</span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to 10-Day Forecast</span>
            </Link>
          </div>
        </section>

        {/* Core Commitments */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-stone-800 bg-stone-900/75 p-4 space-y-1.5">
            <h2 className="text-sm font-bold text-emerald-300">Zero Email or PII Required</h2>
            <p className="text-xs text-stone-300 leading-relaxed">
              Use the full app as a guest without creating an account, or register with just a
              username and password.
            </p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-900/75 p-4 space-y-1.5">
            <h2 className="text-sm font-bold text-emerald-300">No Ads &amp; No Data Selling</h2>
            <p className="text-xs text-stone-300 leading-relaxed">
              We never sell your data, run third-party ad networks, or share your stand locations
              with other hunters or brokers.
            </p>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-900/75 p-4 space-y-1.5">
            <h2 className="text-sm font-bold text-emerald-300">Instant Account Deletion</h2>
            <p className="text-xs text-stone-300 leading-relaxed">
              Signed-in users can permanently delete their account and all saved stands directly
              inside the app at any time.
            </p>
          </div>
        </section>

        {/* Detailed Sections */}
        <section className="space-y-4">
          <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>1. Account Credentials (Optional)</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              Creating an account is completely optional. If you choose to create an account to sync
              your stands across devices, we store only:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-stone-300">
              <li>
                Your chosen <strong className="text-white">username</strong> (we do not require an
                email address, phone number, or legal name).
              </li>
              <li>
                A one-way cryptographic <strong className="text-white">bcrypt password hash</strong>{' '}
                — we never store or have access to your plaintext password.
              </li>
              <li>
                Account timestamps (creation date and last sign-in time) and account status flags
                for security administration.
              </li>
            </ul>
            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
              Signed-in sessions are maintained using a signed, HTTP-only,{' '}
              <code className="text-stone-200">Secure</code>,{' '}
              <code className="text-stone-200">SameSite=Lax</code> cookie (
              <code className="text-stone-200">wt_session</code>) used strictly for authentication.
            </p>
          </article>

          <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>2. Cloud-Synced Hunting Stand Coordinates</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              When signed in, your saved hunting stand profiles (stand name, Michigan county/public
              land selection, custom GPS latitude and longitude, and Safe/Bad wind directions) are
              stored in our encrypted PostgreSQL database strictly scoped to your authenticated user
              account. Your private stand locations are never shared publicly or visible to other
              users.
            </p>
          </article>

          <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>3. Browser Local Storage &amp; Offline Caching</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              If you browse in guest mode without signing in, your stand profiles and active stand
              selection are stored solely on your device in browser{' '}
              <code className="text-stone-200">localStorage</code>. Our Progressive Web App service
              worker also caches static app files and recent Open-Meteo weather responses locally so
              you can view forecasts in low-signal or offline hunting blinds. Authenticated API
              routes (<code className="text-stone-200">/api/*</code>) are never cached by the
              service worker.
            </p>
          </article>

          <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>4. Optional Location &amp; Map Coordinates</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              MI Whitetails does not collect background GPS location or track your movements.
              Coordinates you enter manually, search by Michigan ZIP/town, or place via{' '}
              <strong className="text-white">Drop Pin</strong> on the interactive Hunt Map (plus any
              optional browser geolocation used to center the map) are used solely to fetch local
              weather, lunar transits, and Michigan DNR legal shooting hours.
            </p>
          </article>

          <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <CloudRain className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>5. Third-Party Weather, Radar &amp; Map Tile Services</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              To deliver live forecasts, interactive maps, and optional weather overlays, your
              device makes direct requests to the following external services (passing only
              geographic coordinates, map tile indices, or ZIP/town search queries—never your
              username or account credentials):
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-stone-300">
              <li>
                <strong className="text-white">Open-Meteo</strong> (
                <code className="text-stone-200">api.open-meteo.com</code> &amp;{' '}
                <code className="text-stone-200">geocoding-api.open-meteo.com</code>): Live 10-day
                hourly weather forecasts, viewport wind vectors, and Michigan ZIP/town geocoding.
              </li>
              <li>
                <strong className="text-white">RainViewer</strong> &amp;{' '}
                <strong className="text-white">Iowa Environmental Mesonet (NEXRAD)</strong>: Live
                precipitation radar overlay tiles when you toggle Radar on the Hunt Map.
              </li>
              <li>
                <strong className="text-white">OpenStreetMap</strong>,{' '}
                <strong className="text-white">OpenTopoMap</strong>, and{' '}
                <strong className="text-white">Esri ArcGIS World Imagery</strong>: Basemap street,
                topographic, and satellite map tiles on the Hunt Map.
              </li>
            </ul>
          </article>

          <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>6. Security &amp; Abuse Protection</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              All traffic is encrypted in transit over HTTPS/TLS. To protect the service from
              automated spam registrations and credential-stuffing attacks, we temporarily store
              short-lived IP-based rate-limit counters (which expire automatically within minutes)
              and apply server-side input validation and strict per-account storage quotas.
            </p>
          </article>

          <article
            id="delete-account"
            className="rounded-xl border border-rose-900/60 bg-rose-950/15 p-5 sm:p-6 space-y-3"
          >
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-rose-400 shrink-0" />
              <span>7. Account &amp; Data Deletion</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              You have complete control over your data and may delete your account at any time:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-stone-300">
              <li>
                <strong className="text-white">In-App Self-Service Deletion:</strong> While signed
                in on the{' '}
                <Link href="/" className="text-emerald-400 hover:underline font-medium">
                  10-Day Forecast dashboard
                </Link>
                , click <strong className="text-white">Account</strong> in the top account bar,
                choose <strong className="text-rose-300">Delete Account</strong>, and confirm with
                your current password. This immediately and permanently deletes your account row,
                password hash, and all cloud-synced hunting stands from our database and clears your
                session cookie.
              </li>
              <li>
                <strong className="text-white">Email Deletion Request:</strong> You may also request
                permanent deletion of your account and data by emailing{' '}
                <a
                  href="mailto:info@urbancowboy.us?subject=MI%20Whitetails%20Account%20Deletion%20Request"
                  className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4 font-semibold"
                >
                  info@urbancowboy.us
                </a>{' '}
                with your username. Verified deletion requests are processed within 7 days.
              </li>
              <li>
                <strong className="text-white">Guest Local Data:</strong> Clear your browser site
                data or uninstall the app to remove guest stands saved in{' '}
                <code className="text-stone-200">localStorage</code>.
              </li>
            </ul>
          </article>

          <article className="rounded-xl border border-stone-800 bg-stone-900/80 p-5 sm:p-6 space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Mail className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>8. Children&apos;s Privacy &amp; Contact Information</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              MI Whitetails is intended for general audiences and does not knowingly collect
              personal information from children under 13. If you have questions about this Privacy
              Policy or your data, contact us at:
            </p>
            <div className="rounded-lg bg-stone-950/75 border border-stone-800 p-4 text-xs sm:text-sm space-y-1 text-stone-300">
              <p className="font-bold text-white">Urban Cowboy Restorations</p>
              <p>
                Website:{' '}
                <a
                  href="https://urbancowboy.us/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4 inline-flex items-center gap-1"
                >
                  <span>https://urbancowboy.us/</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              </p>
              <p>
                Email:{' '}
                <a
                  href="mailto:info@urbancowboy.us"
                  className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4"
                >
                  info@urbancowboy.us
                </a>
              </p>
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
