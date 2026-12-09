'use client';

import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table';
import { useFormatter, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { FilterDefinition } from '@/components/list/filter-menu';
import { ListFrame, type ListContext } from '@/components/list/list-frame';
import { SortButton } from '@/components/list/sort-header';
import { Link } from '@/i18n/navigation';
import {
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  equipmentListConfig,
  type EquipmentStatus,
} from '../config';
import type { EquipmentRow } from '../queries';

interface EquipmentListProps {
  rows: readonly EquipmentRow[];
  total: number;
  departments: readonly { id: string; name: string }[];
  canSeeArchive: boolean;
}

const STATUS_COLOR: Record<EquipmentStatus, string> = {
  available: 'var(--ds-success)',
  in_use: 'var(--ds-accent)',
  maintenance: 'var(--ds-warning)',
  retired: 'var(--ds-ink-subtle)',
};

const SORT_FIELD_BY_COLUMN: Record<string, string> = {
  name: 'name',
  category: 'category',
  status: 'status',
  updated_at: 'updated',
};

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, EquipmentRow>();

export function EquipmentList({ rows, total, departments, canSeeArchive }: EquipmentListProps) {
  const t = useTranslations('Equipment');

  const definitions: FilterDefinition[] = [
    {
      name: 'status',
      label: t('filters.status'),
      options: EQUIPMENT_STATUSES.map((value) => ({ value, label: t(`statuses.${value}`) })),
    },
    {
      name: 'category',
      label: t('filters.category'),
      options: EQUIPMENT_CATEGORIES.map((value) => ({ value, label: t(`categories.${value}`) })),
    },
    {
      name: 'department',
      label: t('filters.department'),
      options: departments.map((department) => ({ value: department.id, label: department.name })),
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
      config={equipmentListConfig}
      total={total}
      hasRows={rows.length > 0}
      definitions={definitions}
      emptyTitle={t('empty.title')}
      emptyBody={t('empty.body')}
    >
      {(context) => <EquipmentTable rows={rows} departments={departments} context={context} />}
    </ListFrame>
  );
}

function EquipmentTable({
  rows,
  departments,
  context,
}: {
  rows: readonly EquipmentRow[];
  departments: readonly { id: string; name: string }[];
  context: ListContext;
}) {
  const t = useTranslations('Equipment');
  const format = useFormatter();

  const departmentName = useMemo(
    () => new Map(departments.map((department) => [department.id, department.name])),
    [departments],
  );
  const departmentLabel = (id: string | null) =>
    id ? (departmentName.get(id) ?? '') : t('noDepartment');

  const categoryLabel = (value: string) =>
    (EQUIPMENT_CATEGORIES as readonly string[]).includes(value)
      ? t(`categories.${value as (typeof EQUIPMENT_CATEGORIES)[number]}`)
      : value;

  const statusBadge = (status: EquipmentStatus) => (
    <span className="badge">
      <span className="dot" style={{ color: STATUS_COLOR[status] }} aria-hidden="true" />
      {t(`statuses.${status}`)}
    </span>
  );

  const sortButton = (label: string, field: string) => (
    <SortButton label={label} field={field} active={context.state.sort} onSort={context.sortBy} />
  );

  const columns = columnHelper.columns([
    columnHelper.accessor('name', {
      header: () => sortButton(t('columns.name'), 'name'),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <Link href={`/equipment/${row.original.id}`} className="font-medium text-ink">
            {row.original.name}
          </Link>
          {row.original.asset_tag ? (
            <span className="text-sm text-ink-subtle" dir="ltr">
              {t('assetTag', { tag: row.original.asset_tag })}
            </span>
          ) : null}
        </div>
      ),
    }),
    columnHelper.accessor('category', {
      header: () => sortButton(t('columns.category'), 'category'),
      cell: ({ getValue }) => categoryLabel(getValue()),
    }),
    columnHelper.accessor('department_id', {
      header: () => (
        <span className="px-4 text-sm font-medium text-ink-subtle">{t('columns.department')}</span>
      ),
      cell: ({ getValue }) => departmentLabel(getValue()),
    }),
    columnHelper.accessor('status', {
      header: () => sortButton(t('columns.status'), 'status'),
      cell: ({ getValue }) => statusBadge(getValue()),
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
                  <td key={cell.id} className="px-4 py-3 align-middle">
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
              <Link href={`/equipment/${row.id}`} className="text-lg font-semibold text-ink">
                {row.name}
              </Link>
              {statusBadge(row.status)}
            </div>
            <p className="text-sm text-ink-muted">
              {categoryLabel(row.category)}
              {' · '}
              {departmentLabel(row.department_id)}
            </p>
            {row.asset_tag ? (
              <p className="text-sm text-ink-subtle" dir="ltr">
                {t('assetTag', { tag: row.asset_tag })}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}
