import { useEffect } from 'react';

/** Keep bottom sheets inside the visible viewport when the soft keyboard opens. */
export function useVisualViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const sync = () => {
      root.style.setProperty('--app-visible-height', `${viewport.height}px`);
      root.style.setProperty('--app-visible-top', `${viewport.offsetTop}px`);
      root.style.setProperty('--app-keyboard-inset', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
    };
    sync();
    viewport.addEventListener('resize', sync); viewport.addEventListener('scroll', sync); window.addEventListener('resize', sync);
    return () => {
      viewport.removeEventListener('resize', sync); viewport.removeEventListener('scroll', sync); window.removeEventListener('resize', sync);
      for (const property of ['--app-visible-height', '--app-visible-top', '--app-keyboard-inset']) root.style.removeProperty(property);
    };
  }, []);
}
