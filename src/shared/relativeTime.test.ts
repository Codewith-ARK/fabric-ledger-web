import { describe, expect, it } from 'vitest';
import { saleTime } from './relativeTime';
const now = Date.parse('2026-12-21T12:00:00Z');
describe('sale time display', () => {
  it('shows recent sales in plain relative time', () => {
    expect(saleTime('2026-12-21T11:55:00Z', now, 'Asia/Karachi')).toBe('5 minutes ago');
    expect(saleTime('2026-12-21T09:00:00Z', now, 'Asia/Karachi')).toBe('3 hours ago');
  });
  it('uses a full local date for older records', () => {
    const timestamp = '2026-12-01T20:00:00Z';
    expect(saleTime(timestamp, now, 'Asia/Karachi')).toBe(new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(new Date(timestamp)));
  });
  it('handles an invalid timestamp', () => expect(saleTime('bad', now, 'Asia/Karachi')).toBe('Unknown date'));
});
