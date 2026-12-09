'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import {
  activeFilterCount,
  clearFilters,
  toggleFilterValue,
  withChange,
  type ListConfig,
  type ListState,
} from '@/lib/list/state';
import { useListState } from '@/lib/list/use-list-state';
import { FilterChips } from './filter-chips';
import { FilterMenu, type FilterDefinition } from './filter-menu';
import { Pagination } from './pagination';
import { SearchBox } from './search-box';

export interface ListContext {
  state: ListState;
  navigate: (state: ListState) => void;
  sortBy: (field: string, direction: 'asc' | 'desc') => void;
  ariaSort: (field: string) => 'ascending' | 'descending' | 'none';
}

interface ListFrameProps {
  config: ListConfig;
  total: number;
  hasRows: boolean;
  definitions: readonly FilterDefinition[];
  emptyTitle: string;
  emptyBody: string;
  children: (context: ListContext) => ReactNode;
}

/**
 * Everything around a list that does not depend on what the rows are: the
 * search box, filters and their chips, the empty states and the pager. All of
 * it reads and writes the address through the same list state.
 */
export function ListFrame({
  config,
  total,
  hasRows,
  definitions,
  emptyTitle,
  emptyBody,
  children,
}: ListFrameProps) {
  const list = useTranslations('List');
  const { state, navigate, isPending } = useListState(config);

  const filtered = activeFilterCount(state) > 0 || state.query !== '';
  const resetAll = () => {
    navigate(clearFilters(withChange(state, { query: '' })));
  };

  const context: ListContext = {
    state,
    navigate,
    sortBy: (field, direction) => {
      navigate(withChange(state, { sort: { field, direction } }));
    },
    ariaSort: (field) =>
      state.sort.field !== field
        ? 'none'
        : state.sort.direction === 'asc'
          ? 'ascending'
          : 'descending',
  };

  return (
    <div className="flex flex-col gap-4" aria-busy={isPending}>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={state.query}
          maxLength={config.searchMaxLength}
          onSearch={(query) => {
            navigate(withChange(state, { query }));
          }}
        />
        {definitions.map((definition) => (
          <FilterMenu
            key={definition.name}
            definition={definition}
            selected={state.filters[definition.name] ?? []}
            onToggle={(name, value) => {
              navigate(toggleFilterValue(state, name, value));
            }}
          />
        ))}
      </div>

      <FilterChips
        definitions={definitions}
        selected={state.filters}
        onRemove={(name, value) => {
          navigate(toggleFilterValue(state, name, value));
        }}
        onClear={resetAll}
      />

      {hasRows ? (
        children(context)
      ) : (
        <div className="card flex flex-col items-start gap-3 p-6" role="status">
          <p className="text-lg font-semibold">{filtered ? list('noResults') : emptyTitle}</p>
          {filtered ? (
            <button type="button" className="button-quiet" onClick={resetAll}>
              {list('clearFilters')}
            </button>
          ) : (
            <p className="text-ink-muted">{emptyBody}</p>
          )}
        </div>
      )}

      <Pagination
        total={total}
        page={state.page}
        pageSize={state.pageSize}
        pageSizes={config.pageSizes}
        onPage={(page) => {
          navigate(withChange(state, { page }));
        }}
        onPageSize={(pageSize) => {
          navigate(withChange(state, { pageSize }));
        }}
      />
    </div>
  );
}
