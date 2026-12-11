import { describe, expect, it } from 'vitest';
import { slugify } from '../src/lib/slugify.js';

describe('slugify', () => {
  it.each([
    ['Checkout API', 'checkout-api'],
    ['Checkout API (v2)', 'checkout-api-v2'],
    ['  --Hello,   World!--  ', 'hello-world'],
    ['Café Crème', 'cafe-creme'],
  ])('%j becomes %j', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('falls back when nothing usable is left', () => {
    expect(slugify('🚀')).toBe('project');
    expect(slugify('x')).toBe('project');
  });

  it('never ends with a hyphen after cutting to the maximum length', () => {
    const slug = slugify(`${'a'.repeat(49)} b`);
    expect(slug).toBe('a'.repeat(49));
  });
});
