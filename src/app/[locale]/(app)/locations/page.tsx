import { getTranslations } from 'next-intl/server';
import { LocationList } from '@/features/locations/components/location-list';
import { locationListConfig } from '@/features/locations/config';
import { listLocations } from '@/features/locations/queries';
import { getCurrentMembership } from '@/features/organizations/queries';
import { Link } from '@/i18n/navigation';
import { redirectNow } from '@/i18n/redirect-now';
import { resolveLocale, type LocaleParams } from '@/i18n/resolve-locale';
import { searchParamsToUrl } from '@/lib/list/search-params';
import { parseListState } from '@/lib/list/state';
import { DeniedNotice } from '@/lib/permissions/notice';
import { can } from '@/lib/permissions/policy';
import { getSubject } from '@/lib/permissions/server';

interface PageProps extends LocaleParams {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata(props: LocaleParams) {
  const locale = await resolveLocale(props);
  const t = await getTranslations({ locale, namespace: 'Locations' });
  return { title: t('title') };
}

export default async function LocationsPage(props: PageProps) {
  const locale = await resolveLocale(props);
  const [t, membership, subject, query] = await Promise.all([
    getTranslations('Locations'),
    getCurrentMembership(),
    getSubject(),
    props.searchParams,
  ]);
  if (!membership) redirectNow('/dashboard', locale);

  const state = parseListState(searchParamsToUrl(query), locationListConfig);
  const { rows, total } = await listLocations(state);

  const createDecision = can(subject, 'location:create');
  const canSeeArchive = membership.role === 'owner' || membership.role === 'producer';

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-semibold">{t('title')}</h1>
          <p className="max-w-prose text-ink-muted">{t('intro')}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          {createDecision.allowed ? (
            <Link href="/locations/new" className="button">
              {t('new')}
            </Link>
          ) : (
            <>
              <button type="button" className="button" disabled aria-disabled="true">
                {t('new')}
              </button>
              <DeniedNotice decision={createDecision} />
            </>
          )}
        </div>
      </header>
      <LocationList rows={rows} total={total} canSeeArchive={canSeeArchive} />
    </div>
  );
}
