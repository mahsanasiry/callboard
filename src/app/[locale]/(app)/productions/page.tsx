import { getTranslations } from 'next-intl/server';
import { getCurrentMembership } from '@/features/organizations/queries';
import { ProductionList } from '@/features/productions/components/production-list';
import { productionListConfig } from '@/features/productions/config';
import { listProductions } from '@/features/productions/queries';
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
  const t = await getTranslations({ locale, namespace: 'Productions' });
  return { title: t('title') };
}

function single(value: string | string[] | undefined): string | null {
  const text = typeof value === 'string' ? value.trim().slice(0, 160) : '';
  return text === '' ? null : text;
}

function noticeFrom(query: Record<string, string | string[] | undefined>) {
  const created = single(query.created);
  if (created) return { kind: 'created' as const, name: created };
  const saved = single(query.saved);
  return saved ? { kind: 'saved' as const, name: saved } : null;
}

export default async function ProductionsPage(props: PageProps) {
  const locale = await resolveLocale(props);
  const [t, membership, subject, query] = await Promise.all([
    getTranslations('Productions'),
    getCurrentMembership(),
    getSubject(),
    props.searchParams,
  ]);
  if (!membership) redirectNow('/dashboard', locale);

  const state = parseListState(searchParamsToUrl(query), productionListConfig);
  const notice = noticeFrom(query);
  const { rows, total } = await listProductions(state);

  const createDecision = can(subject, 'production:create');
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
            <Link href="/productions/new" className="button">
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
      {notice ? (
        <p role="status" className="notice">
          {t(notice.kind === 'created' ? 'created' : 'saved', { name: notice.name })}
        </p>
      ) : null}
      <ProductionList rows={rows} total={total} canSeeArchive={canSeeArchive} />
    </div>
  );
}
