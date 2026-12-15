import { useEffect } from 'react';
import { beginActivity } from '../core/activity';
export function useUpdateGuard(active: boolean) {
  useEffect(() => { if (active) return beginActivity(); }, [active]);
}
