import { describe, expect, it } from 'vitest';
import { fieldErrorsFrom } from '@/features/auth/result';
import { locationSchema } from './schemas';

const valid = {
  name: 'Old Dock',
  address: '12 Quay Road, Harbour Town',
  parkingInfo: 'Lot behind the net store.',
  accessInfo: 'Gate code is on the call sheet.',
  notes: '',
};

describe('locationSchema', () => {
  it('accepts a complete location and trims it', () => {
    expect(locationSchema.parse({ ...valid, name: '  Old Dock ' }).name).toBe('Old Dock');
  });

  it('needs a name but nothing else', () => {
    expect(
      locationSchema.safeParse({ ...valid, address: '', parkingInfo: '', accessInfo: '' }).success,
    ).toBe(true);
    const result = locationSchema.safeParse({ ...valid, name: ' ' });
    expect(result.success ? {} : fieldErrorsFrom(result.error)).toEqual({ name: 'required' });
  });

  it('limits every text field', () => {
    for (const [field, max] of [
      ['name', 160],
      ['address', 300],
      ['parkingInfo', 1000],
      ['accessInfo', 1000],
      ['notes', 2000],
    ] as const) {
      expect(locationSchema.safeParse({ ...valid, [field]: 'x'.repeat(max) }).success).toBe(true);
      expect(locationSchema.safeParse({ ...valid, [field]: 'x'.repeat(max + 1) }).success).toBe(
        false,
      );
    }
  });
});
