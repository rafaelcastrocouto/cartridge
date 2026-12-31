import { useLayoutEffect, useRef } from 'react';

interface ScrollCoords {
  top: number;
  left: number;
}

const STORAGE_PREFIX = 'cartridge:editor-scroll:';
const memoryScrollCache = new Map<string, ScrollCoords>();

function readFromStorage(key: string): ScrollCoords | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ScrollCoords>;
    if (typeof parsed.top === 'number' && typeof parsed.left === 'number') {
      return {
        top: Math.max(0, parsed.top),
        left: Math.max(0, parsed.left),
      };
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

function writeToStorage(key: string, coords: ScrollCoords): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(coords));
  } catch {
    // ignore quota / access errors
  }
}

export function getSavedScroll(key: string): ScrollCoords {
  const mem = memoryScrollCache.get(key);
  if (mem) return mem;
  const stored = readFromStorage(key);
  if (stored) {
    memoryScrollCache.set(key, stored);
    return stored;
  }
  return { top: 0, left: 0 };
}

export function setSavedScroll(key: string, top: number, left = 0): void {
  const coords: ScrollCoords = {
    top: Math.max(0, Number.isFinite(top) ? top : 0),
    left: Math.max(0, Number.isFinite(left) ? left : 0),
  };
  memoryScrollCache.set(key, coords);
  writeToStorage(key, coords);
}

/**
 * Restores saved scrollTop/scrollLeft on an element across two animation frames
 * (plus a brief guard callback) so async layout settling does not clobber the
 * saved position with 0.
 */
export function restoreElementScroll(
  el: HTMLElement,
  key: string,
  setRestoring: (flag: boolean) => void
): () => void {
  const saved = getSavedScroll(key);
  setRestoring(true);
  let cancelled = false;
  let raf1 = 0;
  let raf2 = 0;

  const apply = () => {
    if (cancelled || !el.isConnected) return;
    el.scrollTop = saved.top;
    el.scrollLeft = saved.left;
  };

  apply();
  raf1 = requestAnimationFrame(() => {
    apply();
    raf2 = requestAnimationFrame(() => {
      apply();
      if (!cancelled) {
        setRestoring(false);
      }
    });
  });

  return () => {
    cancelled = true;
    cancelAnimationFrame(raf1);
    cancelAnimationFrame(raf2);
    setRestoring(false);
  };
}

/**
 * Persists and restores scrollTop/scrollLeft for any scrollable editor container
 * across editor mode switches, tab changes, and unmounts.
 *
 * Important: Never reads el.scrollTop in React cleanup because React 19 runs
 * passive/layout cleanups after the DOM may already be detached or clamped to 0.
 */
export function usePersistedScroll<T extends HTMLElement>(key: string) {
  const ref = useRef<T | null>(null);
  const keyRef = useRef(key);
  const restoringRef = useRef(false);
  keyRef.current = key;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const activeKey = key;

    const cancelRestore = restoreElementScroll(el, activeKey, (flag) => {
      restoringRef.current = flag;
    });

    const handleScroll = () => {
      if (restoringRef.current) return;
      if (!el.isConnected) return;
      if (keyRef.current !== activeKey) return;
      setSavedScroll(activeKey, el.scrollTop, el.scrollLeft);
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      cancelRestore();
      el.removeEventListener('scroll', handleScroll);
    };
  }, [key]);

  return ref;
}
