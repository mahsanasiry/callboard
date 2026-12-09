'use server';

import { revalidatePath } from 'next/cache';
import { fieldErrorsFrom, type ActionResult } from '@/features/auth/result';
import { getCurrentMembership } from '@/features/organizations/queries';
import { defaultLocale, isLocale } from '@/i18n/locales';
import { redirect } from '@/i18n/navigation';
import { authorize } from '@/lib/permissions/server';
import { createClient } from '@/lib/supabase/server';
import { locationIdSchema, locationSchema, type LocationInput } from './schemas';

function target(locale: string) {
  return isLocale(locale) ? locale : defaultLocale;
}

function columns(input: LocationInput) {
  return {
    name: input.name,
    address: input.address,
    parking_info: input.parkingInfo,
    access_info: input.accessInfo,
    notes: input.notes,
  };
}

function databaseFailure(error: { code?: string | undefined }): ActionResult {
  return { status: 'error', formError: error.code === '42501' ? 'forbidden' : 'generic' };
}

export async function createLocationAction(input: unknown, locale: string): Promise<ActionResult> {
  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error) };

  const membership = await getCurrentMembership();
  if (!membership) return { status: 'error', formError: 'sessionExpired' };
  if (!(await authorize('location:create')).allowed)
    return { status: 'error', formError: 'forbidden' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('locations')
    .insert({ organization_id: membership.organization.id, ...columns(parsed.data) });
  if (error) return databaseFailure(error);

  revalidatePath('/', 'layout');
  redirect({ href: '/locations', locale: target(locale) });
  return { status: 'ok' };
}

export async function updateLocationAction(
  id: string,
  input: unknown,
  locale: string,
): Promise<ActionResult> {
  const parsedId = locationIdSchema.safeParse({ id });
  const parsed = locationSchema.safeParse(input);
  if (!parsedId.success) return { status: 'error', formError: 'generic' };
  if (!parsed.success) return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error) };
  if (!(await authorize('location:update')).allowed)
    return { status: 'error', formError: 'forbidden' };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('locations')
    .update(columns(parsed.data))
    .eq('id', parsedId.data.id)
    .select('id');
  if (error) return databaseFailure(error);
  if (!Array.isArray(data) || data.length === 0) return { status: 'error', formError: 'forbidden' };

  revalidatePath('/', 'layout');
  redirect({ href: '/locations', locale: target(locale) });
  return { status: 'ok' };
}

async function setArchived(id: string, archived: boolean, locale: string): Promise<ActionResult> {
  const parsedId = locationIdSchema.safeParse({ id });
  if (!parsedId.success) return { status: 'error', formError: 'generic' };
  const permission = archived ? 'location:delete' : 'location:update';
  if (!(await authorize(permission)).allowed) return { status: 'error', formError: 'forbidden' };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('locations')
    .update({ deleted_at: archived ? new Date().toISOString() : null })
    .eq('id', parsedId.data.id)
    .select('id');
  if (error) return databaseFailure(error);
  if (!Array.isArray(data) || data.length === 0) return { status: 'error', formError: 'forbidden' };

  revalidatePath('/', 'layout');
  redirect({ href: '/locations', locale: target(locale) });
  return { status: 'ok' };
}

export async function archiveLocationAction(id: string, locale: string): Promise<ActionResult> {
  return setArchived(id, true, locale);
}

export async function restoreLocationAction(id: string, locale: string): Promise<ActionResult> {
  return setArchived(id, false, locale);
}
