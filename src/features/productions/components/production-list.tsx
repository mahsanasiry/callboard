'use client';

import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table';
import { useFormatter, useTranslations } from 'next-intl';
import type { FilterDefinition } from '@/components/list/filter-menu';
import { ListFrame, type ListContext } from '@/components/list/list-frame';
import { SortButton } from '@/components/list/sort-header';
import { Link } from '@/i18n/navigation';
import { PRODUCTION_STATUSES, productionListConfig, type ProductionStatus } from '../config';
import type { ProductionRow } from '../queries';

interface ProductionListProps {
  rows: readonly ProductionRow[];
  total: number;
  canSeeArchive: boolean;
}

const STATUS_COLOR: Record<ProductionStatus, string> = {
  planning: 'var(--ds-ink-subtle)',
  scheduled: 'var(--ds-accent)',
  shooting: 'var(--ds-success)',
  wrapped: 'var(--ds-ink-muted)',
  archived: 'var(--ds-ink-subtle)',
};

const SORT_FIELD_BY_COLUMN: Record<string, string> = {
  name: 'name',
  status: 'status',
  starts_on: 'starts',
  updated_at: 'updated',
};

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, ProductionRow>();

export function ProductionList({ rows, total, canSeeArchive }: ProductionListProps) {
  const t = useTranslations('Productions');

  const definitions: FilterDefinition[] = [
    {
      name: 'status',
      label: t('filters.status'),
      options: PRODUCTION_STATUSES.map((value) => ({ value, label: t(`statuses.${value}`) })),
    },
    ...(canSeeArchive
      ? [
          {
            name: 'archive',
            label: t('filters.archive'),
            options: [{ value: 'only', label: t('filters.archiveOnly') }],
          },
        ]
      : []),
  ];

  return (
    <ListFrame
      config={productionListConfig}
      total={total}
      hasRows={rows.length > 0}
      definitions={definitions}
      emptyTitle={t('empty.title')}
      emptyBody={t('empty.body')}
    >
      {(context) => <ProductionTable rows={rows} context={context} />}
    </ListFrame>
  );
}

function ProductionTable({
  rows,
  context,
}: {
  rows: readonly ProductionRow[];
  context: ListContext;
}) {
  const t = useTranslations('Productions');
  const format = useFormatter();

  const day = (value: string) =>
    format.dateTime(new Date(`${value}T00:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  const dateRange = (row: ProductionRow) => {
    if (row.starts_on && row.ends_on)
      return t('dates', { start: day(row.starts_on), end: day(row.ends_on) });
    if (row.starts_on) return t('from', { start: day(row.starts_on) });
    if (row.ends_on) return t('until', { end: day(row.ends_on) });
    return t('noDates');
  };

  const statusBadge = (status: ProductionStatus, archived: boolean) => (
    <span className="badge">
      <span className="dot" style={{ color: STATUS_COLOR[status] }} aria-hidden="true" />
      {archived ? t('statuses.archived') : t(`statuses.${status}`)}
    </span>
  );

  const sortButton = (label: string, field: string) => (
    <SortButton label={label} field={field} active={context.state.sort} onSort={context.sortBy} />
  );

  const columns = columnHelper.columns([
    columnHelper.accessor('name', {
      header: () => sortButton(t('columns.name'), 'name'),
      cell: ({ row }) => (
        <Link
          href={`/productions/${row.original.id}`}
          className="font-display text-lg font-semibold text-ink"
        >
          {row.original.name}
        </Link>
      ),
    }),
    columnHelper.accessor('status', {
      header: () => sortButton(t('columns.status'), 'status'),
      cell: ({ row }) => statusBadge(row.original.status, row.original.deleted_at !== null),
    }),
    columnHelper.accessor('starts_on', {
      header: () => sortButton(t('columns.dates'), 'starts'),
      cell: ({ row }) => <span className="text-ink-muted">{dateRange(row.original)}</span>,
    }),
    columnHelper.accessor('updated_at', {
      header: () => sortButton(t('columns.updated'), 'updated'),
      cell: ({ getValue }) => (
        <span className="text-ink-muted">
          {format.dateTime(new Date(getValue()), { dateStyle: 'medium' })}
        </span>
      ),
    }),
  ]);

  const table = useTable({ features, columns, data: rows });

  return (
    <>
      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-start">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-line">
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={context.ariaSort(SORT_FIELD_BY_COLUMN[header.column.id] ?? '')}
                    className="p-0 text-start"
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b border-line last:border-b-0 hover:bg-raised">
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3.5 align-middle">
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="grid gap-3 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="card flex flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-3">
              <Link
                href={`/productions/${row.id}`}
                className="font-display text-xl font-semibold text-ink"
              >
                {row.name}
              </Link>
              {statusBadge(row.status, row.deleted_at !== null)}
            </div>
            <p className="text-sm text-ink-muted">{dateRange(row)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
