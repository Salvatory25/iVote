import { describe, expect, it } from 'vitest';
import { slugify } from './utils';

describe('slugify', () => {
  it('converts institutional names into safe lowercase slugs', () => {
    expect(slugify('University of Dar es Salaam!')).toBe('university-of-dar-es-salaam');
    expect(slugify('  East Africa SACCO & Co-op  ')).toBe('east-africa-sacco-co-op');
  });
});
