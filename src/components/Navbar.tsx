// src/components/Navbar.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Calendar, Map as MapIcon, Trees } from 'lucide-react';

export function Navbar() {
  const pathname = usePathname();
  const isMap = pathname === '/map';
  const isGuide = pathname === '/guide';
  const isForecast = !isMap && !isGuide;

  const linkClass = (active: boolean) =>
    `min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
      active
        ? 'bg-emerald-600 text-white shadow-sm'
        : 'bg-stone-900 text-stone-300 border border-stone-800 hover:bg-stone-800 hover:text-white'
    }`;

  return (
    <nav
      aria-label="Primary Navigation"
      className="sticky top-0 z-30 w-full border-b border-stone-800/90 bg-stone-950/90 backdrop-blur-md"
    >
      <div className="max-w-5xl mx-auto w-full px-3.5 sm:px-6 md:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 min-w-0 group focus:outline-none"
        >
          <span className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/50 inline-flex items-center justify-center shrink-0 group-hover:bg-emerald-600/30 transition-colors">
            <Trees className="w-4 h-4 text-emerald-400" />
          </span>
          <span className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
            Whitetail Predictor
          </span>
        </Link>

        <div className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto shrink-0">
          <Link href="/" className={linkClass(isForecast)}>
            <Calendar className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Forecast</span>
            <span className="hidden sm:inline">10-Day Forecast</span>
          </Link>

          <Link href="/map" className={linkClass(isMap)}>
            <MapIcon className="w-4 h-4 shrink-0" />
            <span>Hunt Map</span>
          </Link>

          <Link href="/guide" className={linkClass(isGuide)}>
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Guide</span>
            <span className="hidden sm:inline">How It Works</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
