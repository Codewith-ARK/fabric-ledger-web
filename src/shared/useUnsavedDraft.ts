import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

const DISCARD = 'Discard your unsaved changes?';

/** Data-router navigation, browser reload and explicit sheet dismissal. */
export function useUnsavedDraft(dirty: boolean, saving = false, onDiscardNavigation?: () => void) {
  const current = useRef({ dirty, saving });
  const onDiscard = useRef(onDiscardNavigation); onDiscard.current = onDiscardNavigation;
  current.current = { dirty, saving };
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    const changed = currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search;
    return changed && (current.current.dirty || current.current.saving);
  });
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (current.current.saving || (current.current.dirty && !window.confirm(DISCARD))) blocker.reset();
    else { current.current.dirty = false; onDiscard.current?.(); blocker.proceed(); }
  }, [blocker]);
  useEffect(() => {
    if (!dirty && !saving) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!current.current.dirty && !current.current.saving) return;
      event.preventDefault(); event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, saving]);
  return {
    release() { current.current = { dirty: false, saving: false }; },
    allowDiscard() {
      if (current.current.saving) return false;
      if (current.current.dirty && !window.confirm(DISCARD)) return false;
      current.current.dirty = false;
      return true;
    },
  };
}
