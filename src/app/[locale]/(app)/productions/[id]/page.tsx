import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArchiveControls } from '@/components/ui/archive-controls';
import { archiveProductionAction, restoreProductionAction } from '@/features/productions/actions';
import { ProductionDetailsForm } from '@/features/productions/components/production-details-form';
import { PRODUCTION_STATUSES } from '@/features/productions/config';
import { getProduction, getProductionLinks, type LinkedItem } from '@/features/productions/queries';
import { productionIdSchema } from '@/features/productions/schemas';
import { Link } from '@/i18n/navigation';
import { resolveLocale } from '@/i18n/resolve-locale';
import { DeniedNotice } from '@/lib/permissions/notice';
import { can } from '@/lib/permissions/policy';
import { getSubject } from '@/lib/permissions/server';

interface PageProps {
  params: Promise<{ locale: string; id: string }>;
}

const SHOWN = 12;

export async function generateMetadata(props: PageProps) {
  const locale = await resolveLocale(props);
  const t = await getTranslations({ locale, namespace: 'Productions.detail' });
  return { title: t('title') };
}

function LinkedGroup({
  title,
  items,
  empty,
  more,
}: {
  title: string;
  items: readonly LinkedItem[];
  empty: string;
  more: (count: number) => string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-lg font-semibold">
        {title} <span className="font-normal text-ink-subtle">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">{empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {items.slice(0, SHOWN).map((item) => (
            <li key={item.id} className="chip">
              {item.label}
            </li>
          ))}
          {items.length > SHOWN ? (
            <li className="self-center text-sm text-ink-muted">{more(items.length - SHOWN)}</li>
          ) : null}
        </ul>
      )}
    </div>
  );
}

export default async function ProductionPage(props: PageProps) {
  const locale = await resolveLocale(props);
  const { id } = await props.params;
  if (!productionIdSchema.safeParse({ id }).success) notFound();

  const [t, subject, production, links] = await Promise.all([
    getTranslations('Productions'),
    getSubject(),
    getProduction(id),
    getProductionLinks(id),
  ]);
  if (!production) notFound();

  const update = can(subject, 'production:update', { productionId: id });
  const remove = can(subject, 'production:delete', { productionId: id });
  const archived = production.deleted_at !== null;
  const status = PRODUCTION_STATUSES.find((value) => value === production.status) ?? 'planning';

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link href="/productions" className="text-sm text-ink-muted">
        {t('back')}
      </Link>
      <h1 className="text-4xl font-semibold">{production.name}</h1>

      <section className="card flex flex-col gap-6 p-6" aria-labelledby="details-heading">
        <h2 id="details-heading" className="sr-only">
          {t('detail.title')}
        </h2>
        <ProductionDetailsForm
          id={production.id}
          defaults={{
            name: production.name,
            description: production.description,
            status: status === 'archived' ? 'wrapped' : status,
            startsOn: production.starts_on ?? '',
            endsOn: production.ends_on ?? '',
          }}
          readOnly={!update.allowed || archived}
        />
        {!update.allowed ? <DeniedNotice decision={update} /> : null}
      </section>

      <section className="card flex flex-col gap-6 p-6" aria-labelledby="linked-heading">
        <h2 id="linked-heading" className="font-display text-2xl font-semibold">
          {t('detail.linkedTitle')}
        </h2>
        <LinkedGroup
          title={t('detail.locations')}
          items={links.locations}
          empty={t('detail.nothingLinked')}
          more={(count) => t('detail.moreCount', { count })}
        />
        <LinkedGroup
          title={t('detail.crew')}
          items={links.crew}
          empty={t('detail.nothingLinked')}
          more={(count) => t('detail.moreCount', { count })}
        />
        <LinkedGroup
          title={t('detail.equipment')}
          items={links.equipment}
          empty={t('detail.nothingLinked')}
          more={(count) => t('detail.moreCount', { count })}
        />
      </section>

      <ArchiveControls
        archived={archived}
        canArchive={remove.allowed}
        canRestore={update.allowed}
        labels={{
          button: t('archive.button'),
          dialogTitle: t('archive.title', { name: production.name }),
          dialogBody: t('archive.body'),
          confirm: t('archive.confirm'),
          working: t('archive.working'),
          cancel: t('archive.cancel'),
          isArchived: t('archive.isArchived'),
          restore: t('archive.restore'),
          restoring: t('archive.restoring'),
        }}
        onArchive={archiveProductionAction.bind(null, production.id, locale)}
        onRestore={restoreProductionAction.bind(null, production.id, locale)}
      />
    </div>
  );
}
