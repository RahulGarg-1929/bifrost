import { describe, expect, it } from 'vitest';
import {
  formatDateTime,
  formatDuration,
  formatRelative,
  formatShortDay,
  formatTime,
  localDay,
  localInputToIso,
  localMonth,
  shortSha,
} from './format.js';

describe('formatDuration', () => {
  it.each([
    [null, '—'],
    [0, '0s'],
    [45, '45s'],
    [60, '1m'],
    [12 * 60 + 30, '12m'],
    [3 * 3600, '3h'],
    [3 * 3600 + 20 * 60, '3h 20m'],
    [2 * 86400, '2d'],
    [2 * 86400 + 4 * 3600 + 59 * 60, '2d 4h'],
  ])('%s seconds -> %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('formatRelative', () => {
  const now = Date.UTC(2026, 11, 12, 12, 0, 0);

  it('says how long ago, in the largest whole unit', () => {
    expect(formatRelative(new Date(now - 30 * 1000), now)).toBe('just now');
    expect(formatRelative(new Date(now - 5 * 60 * 1000), now)).toBe('5 minutes ago');
    expect(formatRelative(new Date(now - 3 * 3600 * 1000), now)).toBe('3 hours ago');
    expect(formatRelative(new Date(now - 26 * 3600 * 1000), now)).toBe('yesterday');
  });

  it('never rounds up into a unit that has not passed yet', () => {
    expect(formatRelative(new Date(now - 59.6 * 60 * 1000), now)).toBe('59 minutes ago');
    expect(formatRelative(new Date(now - 47 * 3600 * 1000), now)).toBe('yesterday');
  });

  it('handles a time slightly ahead of this clock', () => {
    expect(formatRelative(new Date(now + 2 * 60 * 1000), now)).toBe('in 2 minutes');
  });

  it('gives an empty string for no date', () => {
    expect(formatRelative(null, now)).toBe('');
  });
});

describe('shortSha', () => {
  it('keeps the first 7 characters', () => {
    expect(shortSha('a1b2c3d4e5f6')).toBe('a1b2c3d');
    expect(shortSha(null)).toBe('');
  });
});

describe('localInputToIso', () => {
  it('turns a local datetime-local value into a UTC ISO string', () => {
    const iso = localInputToIso('2026-12-12T10:30');
    expect(iso).toBe(new Date('2026-12-12T10:30').toISOString());
    expect(iso.endsWith('Z')).toBe(true);
    expect(localInputToIso('')).toBeUndefined();
  });
});

describe('formatTime, formatDateTime and localDay', () => {
  it('give an empty string for no date', () => {
    expect(formatTime(null)).toBe('');
    expect(formatDateTime(undefined)).toBe('');
  });

  it("format a date in the reader's locale", () => {
    const value = '2026-12-11T09:05:00.000Z';
    expect(formatTime(value)).toMatch(/\d{1,2}:\d{2}/);
    expect(formatDateTime(value)).toMatch(/2026/);
  });

  it('puts two times on the same local day under one key', () => {
    const morning = new Date(2026, 11, 11, 0, 5);
    const night = new Date(2026, 11, 11, 23, 55);
    expect(localDay(morning)).toBe(localDay(night));
    expect(localDay(morning)).not.toBe(localDay(new Date(2026, 11, 12, 0, 5)));
  });
});

describe('formatShortDay and localMonth', () => {
  it('give the day without the year or time', () => {
    const value = new Date(2026, 11, 11, 17, 34);
    expect(formatShortDay(value)).toMatch(/11/);
    expect(formatShortDay(value)).not.toMatch(/2026|34/);
    expect(formatShortDay(null)).toBe('');
  });

  it('puts the first and last moment of a local month under one key', () => {
    const first = new Date(2026, 10, 1, 0, 5);
    const last = new Date(2026, 10, 30, 23, 55);
    expect(localMonth(first)).toBe(localMonth(last));
    expect(localMonth(last)).not.toBe(localMonth(new Date(2026, 11, 1, 0, 5)));
  });
});
