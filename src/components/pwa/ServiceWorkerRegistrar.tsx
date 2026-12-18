'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';

function isInsideCapacitorWebView(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    // Fallback to global window check
  }
  const winCap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  return Boolean(winCap?.isNativePlatform?.());
}

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    // Skip in next dev and inside Capacitor native WebView
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    if (isInsideCapacitorWebView()) return;

    const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');
    const swUrl = `${basePath}/sw.js`;
    const scope = `${basePath}/`;

    navigator.serviceWorker
      .register(swUrl, { scope })
      .catch(() => {
        // Ignore registration errors on unsupported origins/contexts
      });
  }, []);

  return null;
}
