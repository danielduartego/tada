import { describe, expect, it } from 'vitest';
import { formatTime, formatTimeAt, formatTimeOfDay } from './time';

describe('formatTime', () => {
  it.each([
    [0, 5, '12:05', '12:05 am'],
    [8, 15, '8:15', '8:15 am'],
    [12, 0, '12:00', '12:00 pm'],
    [13, 30, '1:30', '1:30 pm'],
    [23, 59, '11:59', '11:59 pm'],
  ])('%i:%i → %s / %s', (h, m, bare, withAmpm) => {
    expect(formatTime(h, m)).toBe(bare);
    expect(formatTime(h, m, { ampm: true })).toBe(withAmpm);
  });
});

describe('formatTimeOfDay', () => {
  it('formats stored HH:mm leave times', () => {
    expect(formatTimeOfDay('00:05')).toBe('12:05');
    expect(formatTimeOfDay('08:15')).toBe('8:15');
    expect(formatTimeOfDay('12:00', { ampm: true })).toBe('12:00 pm');
    expect(formatTimeOfDay('13:30')).toBe('1:30');
    expect(formatTimeOfDay('19:38', { ampm: true })).toBe('7:38 pm');
    expect(formatTimeOfDay('23:59', { ampm: true })).toBe('11:59 pm');
    expect(formatTimeOfDay('8:15')).toBe('8:15');
  });

  it('leaves anything that is not HH:mm alone', () => {
    expect(formatTimeOfDay('')).toBe('');
    expect(formatTimeOfDay('24:00')).toBe('24:00');
  });
});

describe('formatTimeAt', () => {
  // 2026-11-27 in UTC; Toronto is UTC-5 in November.
  const at = (iso: string) => Date.parse(iso);
  it.each([
    ['2026-11-27T05:05:00Z', '12:05', '12:05 am'],
    ['2026-11-27T13:15:00Z', '8:15', '8:15 am'],
    ['2026-11-27T17:00:00Z', '12:00', '12:00 pm'],
    ['2026-11-27T18:30:00Z', '1:30', '1:30 pm'],
    ['2026-11-28T04:59:00Z', '11:59', '11:59 pm'],
  ])('%s in Toronto → %s / %s', (iso, bare, withAmpm) => {
    expect(formatTimeAt(at(iso), 'America/Toronto')).toBe(bare);
    expect(formatTimeAt(at(iso), 'America/Toronto', { ampm: true })).toBe(withAmpm);
  });

  it('never prints hour 24 at midnight', () => {
    expect(formatTimeAt(at('2026-11-27T00:00:00Z'), 'UTC', { ampm: true })).toBe('12:00 am');
  });
});
