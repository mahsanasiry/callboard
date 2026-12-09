import type { ListConfig } from '@/lib/list/state';

export const locationListConfig: ListConfig = {
  sortable: ['name', 'updated'],
  defaultSort: { field: 'name', direction: 'asc' },
  filters: { archive: ['only'] },
  pageSizes: [25, 50, 100],
  searchMaxLength: 80,
};

export const LOCATION_SORT_COLUMN: Record<string, string> = {
  name: 'name',
  updated: 'updated_at',
};
