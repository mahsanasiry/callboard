import { z } from 'zod';
import { escapeSearch } from '@/features/equipment/queries';
import { rangeFor, type ListState } from '@/lib/list/state';
import { createClient } from '@/lib/supabase/server';
import { LOCATION_SORT_COLUMN } from './config';

const rowSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  parking_info: z.string(),
  access_info: z.string(),
  notes: z.string(),
  updated_at: z.string(),
  deleted_at: z.string().nullable(),
});

export type LocationRow = z.infer<typeof rowSchema>;

const COLUMNS = 'id, name, address, parking_info, access_info, notes, updated_at, deleted_at';

export async function listLocations(
  state: ListState,
): Promise<{ rows: LocationRow[]; total: number }> {
  const supabase = await createClient();
  let query = supabase.from('locations').select(COLUMNS, { count: 'exact' });

  query = state.filters.archive?.includes('only')
    ? query.not('deleted_at', 'is', null)
    : query.is('deleted_at', null);

  const search = escapeSearch(state.query);
  if (search) query = query.or(`name.ilike.%${search}%,address.ilike.%${search}%`);

  const column = LOCATION_SORT_COLUMN[state.sort.field] ?? 'name';
  const { from, to } = rangeFor(state);
  const { data, count } = await query
    .order(column, { ascending: state.sort.direction === 'asc' })
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to);

  return { rows: z.array(rowSchema).catch([]).parse(data), total: count ?? 0 };
}

export async function getLocation(id: string): Promise<LocationRow | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('locations').select(COLUMNS).eq('id', id).maybeSingle();
  const parsed = rowSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
