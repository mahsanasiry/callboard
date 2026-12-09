'use client';

import { useFormatter, useTranslations } from 'next-intl';
import type { FilterDefinition } from '@/components/list/filter-menu';
import { ListFrame } from '@/components/list/list-frame';
import { SortButton } from '@/components/list/sort-header';
import { Link } from '@/i18n/navigation';
import { locationListConfig } from '../config';
import type { LocationRow } from '../queries';

interface LocationListProps {
  rows: readonly LocationRow[];
  total: number;
  canSeeArchive: boolean;
}

export function LocationList({ rows, total, canSeeArchive }: LocationListProps) {
  const t = useTranslations('Locations');
  const format = useFormatter();

  const definitions: FilterDefinition[] = canSeeArchive
    ? [
        {
          name: 'archive',
          label: t('filters.archive'),
          options: [{ value: 'only', label: t('filters.archiveOnly') }],
        },
      ]
    : [];

  return (
    <ListFrame
      config={locationListConfig}
      total={total}
      hasRows={rows.length > 0}
      definitions={definitions}
      emptyTitle={t('empty.title')}
      emptyBody={t('empty.body')}
    >
      {(context) => (
        <>
          <div className="flex items-center justify-between gap-2">
            <SortButton
              label={t('columns.name')}
              field="name"
              active={context.state.sort}
              onSort={context.sortBy}
            />
            <SortButton
              label={t('columns.updated')}
              field="updated"
              active={context.state.sort}
              onSort={context.sortBy}
            />
          </div>
          <ul className="grid gap-4 md:grid-cols-2">
            {rows.map((row) => (
              <li key={row.id} className="card flex flex-col gap-3 p-5">
                <div className="flex items-start gap-3">
                  <svg
                    viewBox="0 0 24 24"
                    className="mt-1 size-5 shrink-0 text-accent"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                  <div className="flex min-w-0 flex-col gap-1">
                    <Link
                      href={`/locations/${row.id}`}
                      className="font-display text-xl font-semibold text-ink"
                    >
                      {row.name}
                    </Link>
                    <p className="text-sm text-ink-muted" dir="auto">
                      {row.address || t('noAddress')}
                    </p>
                  </div>
                </div>
                {row.parking_info ? (
                  <p className="text-sm">
                    <span className="text-ink-subtle">{t('parking')}: </span>
                    {row.parking_info}
                  </p>
                ) : null}
                <p className="mt-auto text-xs text-ink-subtle">
                  {t('updated', {
                    date: format.dateTime(new Date(row.updated_at), { dateStyle: 'medium' }),
                  })}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </ListFrame>
  );
}
