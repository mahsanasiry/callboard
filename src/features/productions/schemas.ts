import { z } from 'zod';
import { PRODUCTION_STATUSES, type WizardStep } from './config';

const isoDate = z.union([z.literal(''), z.iso.date('date.invalid')]);
const idList = z.array(z.uuid()).max(500);

export const basicsSchema = z.object({
  name: z.string().trim().min(1, 'required').max(160, 'text.tooLong'),
  description: z.string().trim().max(4000, 'text.tooLong'),
  status: z.enum(PRODUCTION_STATUSES, 'required'),
});

const dateFields = { startsOn: isoDate, endsOn: isoDate };

function endsAfterStart(value: { startsOn: string; endsOn: string }): boolean {
  return value.startsOn === '' || value.endsOn === '' || value.endsOn >= value.startsOn;
}

const endsAfterStartRule = { path: ['endsOn'], message: 'dates.endBeforeStart' };

export const datesSchema = z.object(dateFields).refine(endsAfterStart, endsAfterStartRule);

export const linksSchema = z.object({
  locationIds: idList,
  crewIds: idList,
  equipmentIds: idList,
});

/** What the wizard collects, and what the server checks again before creating anything. */
export const productionSchema = z
  .object({ ...basicsSchema.shape, ...dateFields, ...linksSchema.shape })
  .refine(endsAfterStart, endsAfterStartRule);

/** Editing an existing production changes its basics and dates; links are kept. */
export const productionDetailsSchema = z
  .object({ ...basicsSchema.shape, ...dateFields })
  .refine(endsAfterStart, endsAfterStartRule);

export type ProductionInput = z.infer<typeof productionSchema>;
export type ProductionDetailsInput = z.infer<typeof productionDetailsSchema>;

/** The schema that applies while the person is on a given step. */
export function schemaForStep(step: WizardStep) {
  switch (step) {
    case 'basics':
      return basicsSchema;
    case 'dates':
      return datesSchema;
    case 'locations':
    case 'crew':
    case 'equipment':
      return linksSchema;
    case 'review':
      return productionSchema;
  }
}

export const EMPTY_PRODUCTION: ProductionInput = {
  name: '',
  description: '',
  status: 'planning',
  startsOn: '',
  endsOn: '',
  locationIds: [],
  crewIds: [],
  equipmentIds: [],
};

/** What may be restored from the browser: anything wrong or missing falls back to empty. */
export const draftSchema = z.object({
  step: z.enum(['basics', 'dates', 'locations', 'crew', 'equipment', 'review']).catch('basics'),
  values: z.object({
    name: z.string().max(160).catch(''),
    description: z.string().max(4000).catch(''),
    status: z.enum(PRODUCTION_STATUSES).catch('planning'),
    startsOn: isoDate.catch(''),
    endsOn: isoDate.catch(''),
    locationIds: idList.catch([]),
    crewIds: idList.catch([]),
    equipmentIds: idList.catch([]),
  }),
});

export type ProductionDraft = z.infer<typeof draftSchema>;

export const productionIdSchema = z.object({ id: z.uuid() });
export const productionNameCheckSchema = z.object({
  name: z.string().trim().min(1).max(160),
  exceptId: z.uuid().nullable(),
});
