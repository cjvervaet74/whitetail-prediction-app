// src/components/PwaManager.tsx
'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'whitetail-app:pwa-banner-dismissed:v1';

function subscribeNoop(): () => void {
  return () => {};
}

function getIosHintSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.sessionStorage.getItem(DISMISS_KEY) === '1') return false;
  } catch {
    // Ignore restricted storage
  }
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && isSafari && !isStandalone;
}

function getIosHintServerSnapshot(): boolean {
  return false;
}

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(false);
  const showIosHint = useSyncExternalStore(
    subscribeNoop,
    getIosHintSnapshot,
    getIosHintServerSnapshot
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Service worker registration may fail on insecure origins; ignore gracefully
      });
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  return (
    <div className="fixed bottom-3 inset-x-3 z-40 pointer-events-none flex justify-center">
      <div className="pointer-events-auto w-full max-w-md rounded-xl border border-emerald-700/70 bg-stone-900/95 backdrop-blur-md shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
        {deferredPrompt ? (
          <>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white leading-tight">
                Install Whitetail Predictor
              </p>
              <p className="text-[11px] text-stone-400 leading-snug mt-0.5">
                Add to your home screen for quick access &amp; offline blind caching.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleInstallClick()}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss install prompt"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <Share className="w-4 h-4 text-emerald-400 shrink-0" />
              <p className="text-xs text-stone-200 leading-snug">
                Install on iPhone: tap <strong className="text-white">Share</strong> then{' '}
                <strong className="text-emerald-300">&ldquo;Add to Home Screen&rdquo;</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss iOS install hint"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
