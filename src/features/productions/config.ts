import type { ListConfig } from '@/lib/list/state';

export const PRODUCTION_STATUSES = [
  'planning',
  'scheduled',
  'shooting',
  'wrapped',
  'archived',
] as const;
export type ProductionStatus = (typeof PRODUCTION_STATUSES)[number];

export const productionListConfig: ListConfig = {
  sortable: ['name', 'starts', 'status', 'updated'],
  defaultSort: { field: 'updated', direction: 'desc' },
  filters: { status: PRODUCTION_STATUSES, archive: ['only'] },
  pageSizes: [25, 50, 100],
  searchMaxLength: 80,
};

export const PRODUCTION_SORT_COLUMN: Record<string, string> = {
  name: 'name',
  starts: 'starts_on',
  status: 'status',
  updated: 'updated_at',
};

export const WIZARD_STEPS = [
  'basics',
  'dates',
  'locations',
  'crew',
  'equipment',
  'review',
] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];
