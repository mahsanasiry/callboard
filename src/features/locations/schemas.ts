import { z } from 'zod';

export const locationSchema = z.object({
  name: z.string().trim().min(1, 'required').max(160, 'text.tooLong'),
  address: z.string().trim().max(300, 'text.tooLong'),
  parkingInfo: z.string().trim().max(1000, 'text.tooLong'),
  accessInfo: z.string().trim().max(1000, 'text.tooLong'),
  notes: z.string().trim().max(2000, 'text.tooLong'),
});

export type LocationInput = z.infer<typeof locationSchema>;
export const locationIdSchema = z.object({ id: z.uuid() });
