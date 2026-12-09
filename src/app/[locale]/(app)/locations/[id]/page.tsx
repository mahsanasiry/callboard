import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArchiveControls } from '@/components/ui/archive-controls';
import { archiveLocationAction, restoreLocationAction } from '@/features/locations/actions';
import { LocationForm } from '@/features/locations/components/location-form';
import { getLocation } from '@/features/locations/queries';
import { locationIdSchema } from '@/features/locations/schemas';
import { Link } from '@/i18n/navigation';
import { resolveLocale } from '@/i18n/resolve-locale';
import { DeniedNotice } from '@/lib/permissions/notice';
import { can } from '@/lib/permissions/policy';
import { getSubject } from '@/lib/permissions/server';

interface PageProps {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata(props: PageProps) {
  const locale = await resolveLocale(props);
  const t = await getTranslations({ locale, namespace: 'Locations.form' });
  return { title: t('editTitle') };
}

export default async function EditLocationPage(props: PageProps) {
  const locale = await resolveLocale(props);
  const { id } = await props.params;
  if (!locationIdSchema.safeParse({ id }).success) notFound();

  const [t, subject, location] = await Promise.all([
    getTranslations('Locations'),
    getSubject(),
    getLocation(id),
  ]);
  if (!location) notFound();

  const update = can(subject, 'location:update');
  const remove = can(subject, 'location:delete');
  const archived = location.deleted_at !== null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/locations" className="text-sm text-ink-muted">
        {t('back')}
      </Link>
      <h1 className="text-4xl font-semibold">{location.name}</h1>
      <div className="card flex flex-col gap-6 p-6">
        <LocationForm
          id={location.id}
          defaults={{
            name: location.name,
            address: location.address,
            parkingInfo: location.parking_info,
            accessInfo: location.access_info,
            notes: location.notes,
          }}
          readOnly={!update.allowed || archived}
        />
        {!update.allowed ? <DeniedNotice decision={update} /> : null}
        <ArchiveControls
          archived={archived}
          canArchive={remove.allowed}
          canRestore={update.allowed}
          labels={{
            button: t('archive.button'),
            dialogTitle: t('archive.title', { name: location.name }),
            dialogBody: t('archive.body'),
            confirm: t('archive.confirm'),
            working: t('archive.working'),
            cancel: t('archive.cancel'),
            isArchived: t('archive.isArchived'),
            restore: t('archive.restore'),
            restoring: t('archive.restoring'),
          }}
          onArchive={archiveLocationAction.bind(null, location.id, locale)}
          onRestore={restoreLocationAction.bind(null, location.id, locale)}
        />
      </div>
    </div>
  );
}
