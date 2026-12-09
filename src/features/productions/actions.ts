'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { fieldErrorsFrom, type ActionResult } from '@/features/auth/result';
import { getCurrentMembership } from '@/features/organizations/queries';
import { defaultLocale, isLocale } from '@/i18n/locales';
import { redirect } from '@/i18n/navigation';
import { authorize } from '@/lib/permissions/server';
import { createClient } from '@/lib/supabase/server';
import { isProductionNameFree } from './queries';
import {
  productionDetailsSchema,
  productionIdSchema,
  productionNameCheckSchema,
  productionSchema,
} from './schemas';

export type CreateProductionResult =
  ActionResult | { readonly status: 'created'; readonly id: string };

function target(locale: string) {
  return isLocale(locale) ? locale : defaultLocale;
}

interface DatabaseError {
  readonly code?: string | undefined;
}

function failure(error: DatabaseError): ActionResult {
  switch (error.code) {
    case '23505':
      return { status: 'error', fieldErrors: { name: 'name.taken' } };
    case '23514':
      return { status: 'error', fieldErrors: { endsOn: 'dates.endBeforeStart' } };
    case '42501':
      return { status: 'error', formError: 'forbidden' };
    default:
      return { status: 'error', formError: 'generic' };
  }
}

function dateOrNull(value: string): string | null {
  return value === '' ? null : value;
}

export async function createProductionAction(input: unknown): Promise<CreateProductionResult> {
  const parsed = productionSchema.safeParse(input);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error) };

  const membership = await getCurrentMembership();
  if (!membership) return { status: 'error', formError: 'sessionExpired' };
  if (!(await authorize('production:create')).allowed)
    return { status: 'error', formError: 'forbidden' };

  const supabase = await createClient();
  const response = await supabase.rpc('create_production', {
    p_organization: membership.organization.id,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_status: parsed.data.status,
    p_starts_on: dateOrNull(parsed.data.startsOn),
    p_ends_on: dateOrNull(parsed.data.endsOn),
    p_location_ids: parsed.data.locationIds,
    p_crew_ids: parsed.data.crewIds,
    p_equipment_ids: parsed.data.equipmentIds,
  });
  if (response.error) return failure(response.error);
  const created = z.uuid().safeParse(response.data);
  if (!created.success) return { status: 'error', formError: 'generic' };

  revalidatePath('/', 'layout');
  return { status: 'created', id: created.data };
}

export async function updateProductionAction(
  id: string,
  input: unknown,
  locale: string,
): Promise<ActionResult> {
  const parsedId = productionIdSchema.safeParse({ id });
  const parsed = productionDetailsSchema.safeParse(input);
  if (!parsedId.success) return { status: 'error', formError: 'generic' };
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error) };
  if (!(await authorize('production:update')).allowed)
    return { status: 'error', formError: 'forbidden' };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('productions')
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      status: parsed.data.status,
      starts_on: dateOrNull(parsed.data.startsOn),
      ends_on: dateOrNull(parsed.data.endsOn),
    })
    .eq('id', parsedId.data.id)
    .select('id');
  if (error) return failure(error);
  if (!Array.isArray(data) || data.length === 0) return { status: 'error', formError: 'forbidden' };

  revalidatePath('/', 'layout');
  redirect({
    href: `/productions?saved=${encodeURIComponent(parsed.data.name)}`,
    locale: target(locale),
  });
  return { status: 'ok' };
}

async function setArchived(id: string, archived: boolean, locale: string): Promise<ActionResult> {
  const parsedId = productionIdSchema.safeParse({ id });
  if (!parsedId.success) return { status: 'error', formError: 'generic' };
  const permission = archived ? 'production:delete' : 'production:update';
  if (!(await authorize(permission)).allowed) return { status: 'error', formError: 'forbidden' };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('productions')
    .update({ deleted_at: archived ? new Date().toISOString() : null })
    .eq('id', parsedId.data.id)
    .select('id');
  if (error) return failure(error);
  if (!Array.isArray(data) || data.length === 0) return { status: 'error', formError: 'forbidden' };

  revalidatePath('/', 'layout');
  redirect({ href: '/productions', locale: target(locale) });
  return { status: 'ok' };
}

export async function archiveProductionAction(id: string, locale: string): Promise<ActionResult> {
  return setArchived(id, true, locale);
}

export async function restoreProductionAction(id: string, locale: string): Promise<ActionResult> {
  return setArchived(id, false, locale);
}

export async function checkProductionNameAction(
  name: string,
  exceptId: string | null,
): Promise<boolean> {
  const parsed = productionNameCheckSchema.safeParse({ name, exceptId });
  if (!parsed.success) return true;
  return isProductionNameFree(parsed.data.name, parsed.data.exceptId);
}
