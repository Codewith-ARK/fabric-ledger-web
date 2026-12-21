import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useEffect, useState } from 'react';
dayjs.extend(relativeTime);
export function saleTime(timestamp: string, now: number, timezone: string): string {
  const value = dayjs(timestamp);
  if (!value.isValid()) return 'Unknown date';
  const age = dayjs(now).diff(value, 'hour', true);
  if (age >= 0 && age < 24 * 7) return value.from(dayjs(now));
  return new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(value.toDate());
}
export function useRelativeClock(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(id); }, []);
  return now;
}
