'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Dumbbell, History, Home } from 'lucide-react';
import {
  getLastMonitorExerciseId,
  LAST_EXERCISE_EVENT,
} from '@/lib/storage/sessionStore';

export function Navbar() {
  const pathname = usePathname();
  const [lastExerciseId, setLastExerciseId] = useState<string>('squat');

  useEffect(() => {
    setLastExerciseId(getLastMonitorExerciseId('squat'));

    const onExerciseChange = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail) {
        setLastExerciseId(custom.detail);
      }
    };
    window.addEventListener(LAST_EXERCISE_EVENT, onExerciseChange);
    return () => {
      window.removeEventListener(LAST_EXERCISE_EVENT, onExerciseChange);
    };
  }, [pathname]);

  const navItems = [
    { href: '/', label: 'Beranda', icon: Home },
    { href: '/muscles/chest', label: 'Otot & Edukasi', icon: Dumbbell },
    { href: `/monitor/${lastExerciseId}`, label: 'AI Monitor', icon: Activity },
    { href: '/history', label: 'Riwayat', icon: History },
  ];

  return (
    <>
      {/* Desktop / Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/40">
              <Activity className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-white">
                Gym<span className="text-emerald-400">Vision</span>
              </span>
              <p className="text-[10px] leading-none text-slate-400">
                AI Form & Anatomy Coach
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(`/${item.href.split('/')[1]}`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800 bg-slate-950/95 px-2 py-2 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(`/${item.href.split('/')[1]}`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-medium transition ${
                  isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
