// src/components/Footer.tsx
'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { BookOpen, ExternalLink, Lock, Mail, ShieldCheck } from 'lucide-react';
import { MICHIGAN_DNR_REGULATIONS_URL } from '@/lib/huntEngine';

const STATIC_BUILD_YEAR = 2026;

function subscribeNoop(): () => void {
  return () => {};
}

function getClientYear(): number {
  return new Date().getFullYear();
}

function getServerYear(): number {
  return STATIC_BUILD_YEAR;
}

export function Footer() {
  const year = useSyncExternalStore(subscribeNoop, getClientYear, getServerYear);

  return (
    <footer className="w-full border-t border-stone-800/80 bg-stone-950/95 text-stone-400">
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 md:px-8 pt-6 pb-20 sm:pb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            &copy; {year}{' '}
            <a
              href="https://urbancowboy.us/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:decoration-emerald-300 transition-colors"
            >
              <span>Urban Cowboy Restorations</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
            . All rights reserved.
          </p>
          <p className="text-xs text-stone-500">
            MI Whitetails &bull; Whitetail Movement &amp; Stand Predictor
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium">
          <a
            href="mailto:info@urbancowboy.us"
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-stone-400 hover:text-emerald-400 transition-colors"
          >
            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Contact: info@urbancowboy.us</span>
          </a>
          <Link
            href="/guide"
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-stone-400 hover:text-emerald-300 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>How It Works</span>
          </Link>
          <Link
            href="/privacy"
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-stone-400 hover:text-emerald-300 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Privacy Policy</span>
          </Link>
          <a
            href={MICHIGAN_DNR_REGULATIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-stone-400 hover:text-emerald-300 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Michigan DNR Deer Regs</span>
            <ExternalLink className="w-3 h-3 shrink-0 opacity-80" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
