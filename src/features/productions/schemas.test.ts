import { describe, expect, it } from 'vitest';
import type { ZodError } from 'zod';
import { fieldErrorsFrom } from '@/features/auth/result';
import {
  EMPTY_PRODUCTION,
  basicsSchema,
  datesSchema,
  draftSchema,
  productionSchema,
  schemaForStep,
} from './schemas';

const id = '11111111-1111-4111-8111-111111111111';
const valid = {
  ...EMPTY_PRODUCTION,
  name: 'Harbour Lights',
  startsOn: '2027-03-01',
  endsOn: '2027-03-10',
};

function errors(
  schema: {
    safeParse: (value: unknown) => { success: true } | { success: false; error: ZodError };
  },
  value: unknown,
) {
  const result = schema.safeParse(value);
  return result.success ? {} : fieldErrorsFrom(result.error);
}

describe('basicsSchema', () => {
  it('needs a name and a known status', () => {
    expect(errors(basicsSchema, { name: ' ', description: '', status: 'planning' })).toEqual({
      name: 'required',
    });
    expect(errors(basicsSchema, { name: 'A', description: '', status: 'finished' })).toEqual({
      status: 'required',
    });
  });

  it('limits the description', () => {
    expect(
      errors(basicsSchema, { name: 'A', description: 'x'.repeat(4001), status: 'planning' }),
    ).toEqual({
      description: 'text.tooLong',
    });
  });
});

describe('datesSchema', () => {
  it('accepts no dates, one date or an ordered pair', () => {
    expect(datesSchema.safeParse({ startsOn: '', endsOn: '' }).success).toBe(true);
    expect(datesSchema.safeParse({ startsOn: '2027-03-01', endsOn: '' }).success).toBe(true);
    expect(datesSchema.safeParse({ startsOn: '2027-03-01', endsOn: '2027-03-01' }).success).toBe(
      true,
    );
  });

  it('rejects an end before the start, on the end field', () => {
    expect(errors(datesSchema, { startsOn: '2027-03-10', endsOn: '2027-03-01' })).toEqual({
      endsOn: 'dates.endBeforeStart',
    });
  });

  it.each(['2027-13-01', '2027-02-30', 'tomorrow', '01/03/2027'])(
    'rejects the date %s',
    (value) => {
      expect(errors(datesSchema, { startsOn: value, endsOn: '' })).toEqual({
        startsOn: 'date.invalid',
      });
    },
  );
});

describe('productionSchema', () => {
  it('accepts a complete production', () => {
    expect(productionSchema.safeParse(valid).success).toBe(true);
    expect(
      productionSchema.safeParse({ ...valid, locationIds: [id], crewIds: [id], equipmentIds: [id] })
        .success,
    ).toBe(true);
  });

  it('checks the cross-field date rule even when everything else is fine', () => {
    expect(
      errors(productionSchema, { ...valid, startsOn: '2027-04-01', endsOn: '2027-03-01' }),
    ).toEqual({
      endsOn: 'dates.endBeforeStart',
    });
  });

  it('only takes real identifiers for links', () => {
    expect(productionSchema.safeParse({ ...valid, crewIds: ['everyone'] }).success).toBe(false);
  });
});

describe('schemaForStep', () => {
  it('validates only what the step collected', () => {
    expect(
      schemaForStep('basics').safeParse({ name: 'A', description: '', status: 'planning' }).success,
    ).toBe(true);
    expect(schemaForStep('dates').safeParse({ startsOn: '', endsOn: '' }).success).toBe(true);
    expect(
      schemaForStep('crew').safeParse({ locationIds: [], crewIds: [], equipmentIds: [] }).success,
    ).toBe(true);
    expect(schemaForStep('review').safeParse({ ...valid, name: '' }).success).toBe(false);
  });
});

describe('draftSchema', () => {
  it('restores a saved draft', () => {
    const draft = draftSchema.parse({ step: 'crew', values: { ...valid, crewIds: [id] } });
    expect(draft.step).toBe('crew');
    expect(draft.values.crewIds).toEqual([id]);
  });

  it('repairs a damaged draft instead of failing', () => {
    const draft = draftSchema.parse({
      step: 'launch',
      values: { name: 5, status: 'finished', startsOn: 'soon', crewIds: ['x'] },
    });
    expect(draft.step).toBe('basics');
    expect(draft.values).toMatchObject({ name: '', status: 'planning', startsOn: '', crewIds: [] });
  });

  it('refuses something that is not a draft at all', () => {
    expect(draftSchema.safeParse(null).success).toBe(false);
    expect(draftSchema.safeParse('draft').success).toBe(false);
  });
});
