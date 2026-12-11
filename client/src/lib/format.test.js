import { describe, expect, it } from 'vitest';
import { formatDuration, localInputToIso, shortSha } from './format.js';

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
