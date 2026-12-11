import { downloadFile } from '@redhat-cloud-services/frontend-components-utilities/helpers';
import type {
  SystemsViewExportConfig,
  SystemsViewExportState,
  SystemsViewFilterState,
} from '../../SystemsView';
import { exportAdvisorySystemsCSV, exportAdvisorySystemsJSON } from '../../Utilities/api/api';
import { mapGlobalFilters } from '../../Utilities/Helpers';
import { toPatchWorkspaceName } from './filters';
import type { AdvisoryFilterParams, AdvisorySystem } from './types';

const exportHandlers = {
  csv: exportAdvisorySystemsCSV,
  json: exportAdvisorySystemsJSON,
} as const;

/** Same filename `useOnExport` builds for the legacy advisory systems table. */
const exportFilename = (advisoryName: string) => {
  const date = new Date().toISOString().replace(/[T:]/g, '-').split('.')[0] + '-utc';
  return `${advisoryName}-${date}`;
};

/** SystemsView stores `RHEL8.2`. Patch expects `RHEL 8.2`. */
const toPatchOsValue = (token: string) => {
  const match = token.match(/^(.+?)(\d+\.\d+)$/);
  return match ? `${match[1]} ${match[2]}` : token;
};

const asString = (value: unknown) => (typeof value === 'string' ? value : '');

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** Same param shape as the inline `updateFilterParams` in `filters.tsx`. */
const toAdvisoryFilterParams = (filterState: SystemsViewFilterState): AdvisoryFilterParams => {
  const operatingSystems = asStringArray(filterState.operating_system);
  const status = asStringArray(filterState.status);
  const workspaces = asStringArray(filterState.group_name);
  const tags = mapGlobalFilters(asStringArray(filterState.tags)).selectedTags;
  const filter: NonNullable<AdvisoryFilterParams['filter']> = {};

  if (operatingSystems.length > 0) {
    filter.os = operatingSystems.map(toPatchOsValue).join(',');
  }
  if (status.length > 0) {
    filter.status = status;
  }
  if (workspaces.length > 0) {
    filter.group_name = workspaces.map(toPatchWorkspaceName);
  }

  return {
    search: asString(filterState.hostname_or_id),
    ...(Object.keys(filter).length > 0 ? { filter } : {}),
    ...(tags.length > 0 ? { selectedTags: tags } : {}),
  };
};

const exportQuery = (state: SystemsViewExportState<AdvisorySystem>) => {
  const sort =
    state.sortBy === undefined || state.sortBy === ''
      ? undefined
      : `${state.direction === 'desc' ? '-' : ''}${state.sortBy}`;

  return {
    ...toAdvisoryFilterParams(state.filters),
    ...(sort ? { sort } : {}),
  };
};

/**
 * Export menu for AdvisorySystemsView.
 *
 * Uses the same advisory-systems CSV/JSON endpoints and filter params as
 * AdvisorySystemsTable. SystemsView owns the preparing/downloaded/failed
 * toasts, so this only fetches the file and starts the download.
 */
export const buildAdvisorySystemsExportConfig = (
  advisoryName: string,
): SystemsViewExportConfig<AdvisorySystem> => ({
  isDisabled: (state) => state.total === 0,
  onExport: async (format, state) => {
    const data = await exportHandlers[format](exportQuery(state), advisoryName);
    if (typeof data !== 'string') {
      throw data instanceof Error ? data : new Error('Could not download export');
    }

    downloadFile(data, exportFilename(advisoryName), format);
  },
});
