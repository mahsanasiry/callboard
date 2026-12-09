import { z } from 'zod';
import { escapeSearch } from '@/features/equipment/queries';
import { rangeFor, type ListState } from '@/lib/list/state';
import { createClient } from '@/lib/supabase/server';
import { PRODUCTION_SORT_COLUMN, PRODUCTION_STATUSES } from './config';

const rowSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  status: z.enum(PRODUCTION_STATUSES),
  starts_on: z.string().nullable(),
  ends_on: z.string().nullable(),
  updated_at: z.string(),
  deleted_at: z.string().nullable(),
});

export type ProductionRow = z.infer<typeof rowSchema>;

const COLUMNS = 'id, name, description, status, starts_on, ends_on, updated_at, deleted_at';

export async function listProductions(
  state: ListState,
): Promise<{ rows: ProductionRow[]; total: number }> {
  const supabase = await createClient();
  let query = supabase.from('productions').select(COLUMNS, { count: 'exact' });

  query = state.filters.archive?.includes('only')
    ? query.not('deleted_at', 'is', null)
    : query.is('deleted_at', null);

  const search = escapeSearch(state.query);
  if (search) query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  if (state.filters.status) query = query.in('status', state.filters.status);

  const column = PRODUCTION_SORT_COLUMN[state.sort.field] ?? 'starts_on';
  const { from, to } = rangeFor(state);
  const { data, count } = await query
    .order(column, { ascending: state.sort.direction === 'asc', nullsFirst: false })
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to);

  return { rows: z.array(rowSchema).catch([]).parse(data), total: count ?? 0 };
}

export async function getProduction(id: string): Promise<ProductionRow | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('productions').select(COLUMNS).eq('id', id).maybeSingle();
  const parsed = rowSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export interface LinkedItem {
  readonly id: string;
  readonly label: string;
}

const linkRows = z.array(z.record(z.string(), z.string()));

async function names(
  table: 'locations' | 'crew_members' | 'equipment_items',
  nameColumn: 'name' | 'full_name',
  ids: string[],
): Promise<LinkedItem[]> {
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from(table)
    .select(`id, ${nameColumn}`)
    .in('id', ids)
    .order(nameColumn);
  return linkRows
    .catch([])
    .parse(data)
    .map((row) => ({ id: row.id ?? '', label: row[nameColumn] ?? '' }));
}

function column(rows: unknown, name: string): string[] {
  return linkRows
    .catch([])
    .parse(rows)
    .flatMap((row) => (typeof row[name] === 'string' ? [row[name]] : []));
}

export interface ProductionLinks {
  readonly locations: LinkedItem[];
  readonly crew: LinkedItem[];
  readonly equipment: LinkedItem[];
}

/** The people, places and gear a production uses, as the person looking at it is allowed to see them. */
export async function getProductionLinks(productionId: string): Promise<ProductionLinks> {
  const supabase = await createClient();
  const [locationLinks, crewLinks, equipmentLinks] = await Promise.all([
    supabase.from('production_locations').select('location_id').eq('production_id', productionId),
    supabase.from('production_crew').select('crew_member_id').eq('production_id', productionId),
    supabase
      .from('production_equipment')
      .select('equipment_item_id')
      .eq('production_id', productionId),
  ]);

  const [locations, crew, equipment] = await Promise.all([
    names('locations', 'name', column(locationLinks.data, 'location_id')),
    names('crew_members', 'full_name', column(crewLinks.data, 'crew_member_id')),
    names('equipment_items', 'name', column(equipmentLinks.data, 'equipment_item_id')),
  ]);
  return { locations, crew, equipment };
}

export interface PickOption {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
}

const optionRows = z.array(z.record(z.string(), z.string().nullable()));

function shape(rows: unknown, label: string, hint: string): PickOption[] {
  return optionRows
    .catch([])
    .parse(rows)
    .map((row) => ({ id: row.id ?? '', label: row[label] ?? '', hint: row[hint] ?? '' }));
}

/** Everything the wizard offers for choosing, loaded once for the whole wizard. */
export async function listPickOptions(): Promise<{
  locations: PickOption[];
  crew: PickOption[];
  equipment: PickOption[];
}> {
  const supabase = await createClient();
  const [locations, crew, equipment] = await Promise.all([
    supabase
      .from('locations')
      .select('id, name, address')
      .is('deleted_at', null)
      .order('name')
      .limit(500),
    supabase
      .from('crew_members')
      .select('id, full_name, role_title')
      .is('deleted_at', null)
      .order('full_name')
      .limit(500),
    supabase
      .from('equipment_items')
      .select('id, name, category')
      .is('deleted_at', null)
      .order('name')
      .limit(500),
  ]);

  return {
    locations: shape(locations.data, 'name', 'address'),
    crew: shape(crew.data, 'full_name', 'role_title'),
    equipment: shape(equipment.data, 'name', 'category'),
  };
}

export async function isProductionNameFree(
  name: string,
  exceptId: string | null,
): Promise<boolean> {
  const supabase = await createClient();
  let query = supabase
    .from('productions')
    .select('id', { count: 'exact', head: true })
    .is('deleted_at', null)
    .ilike(
      'name',
      name.replace(/[\\%_]/g, (character) => `\\${character}`),
    );
  if (exceptId) query = query.neq('id', exceptId);
  const { count } = await query;
  return (count ?? 0) === 0;
}
