"use client";
import React, { useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';
import { useThemeMode } from '@/stores/useThemeMode';

export default function ThemeToggle() {
  const { mode, setMode, toggle } = useThemeMode();

  // Re-apply on mount so the <html> class matches the persisted preference
  // after hydration (the store reads localStorage at creation time, but the
  // server-rendered markup has no way to know that ahead of time).
  useEffect(() => {
    setMode(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      onClick={toggle}
      aria-label="Toggle light/dark theme"
      title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 border border-zinc-300 dark:border-white/10 text-zinc-600 dark:text-gray-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
    >
      {mode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}
