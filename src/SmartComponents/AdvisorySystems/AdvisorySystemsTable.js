import React from 'react';
import { TableVariant } from '@patternfly/react-table';
import { InventoryTable } from '@redhat-cloud-services/frontend-components/Inventory';
import propTypes from 'prop-types';
import { shallowEqual, useDispatch, useSelector, useStore } from 'react-redux';
import { combineReducers } from 'redux';
import messages from '../../Messages';
import { defaultReducers } from '../../store';
import { systemSelectAction } from '../../store/Actions/Actions';
import {
  inventoryEntitiesReducer,
  modifyAdvisorySystems,
} from '../../store/Reducers/InventoryEntitiesReducer';
import {
  exportAdvisorySystemsCSV,
  exportAdvisorySystemsJSON,
  fetchAdvisorySystems,
} from '../../Utilities/api/api';
import { pageDefaultFilters, remediationIdentifiers } from '../../Utilities/constants';
import {
  arrayFromObj,
  buildActiveFilterConfig,
  persistantParams,
  remediationProvider,
  removeUndefinedObjectKeys,
} from '../../Utilities/Helpers';
import {
  useBulkSelectConfig,
  useGetEntities,
  useOnExport,
  useRemoveFilter,
  useOnSelect,
  ID_API_ENDPOINTS,
} from '../../Utilities/hooks';
import { intl } from '../../Utilities/IntlProvider';
import { ADVISORY_SYSTEMS_COLUMNS, systemsRowActions } from '../Systems/SystemsListAssets';
import AsyncRemediationButton from '../Remediation/AsyncRemediationButton';
import {
  mergeInventoryColumns,
  reduceOsFilterToInventoryFormat,
} from '../../Utilities/SystemsHelpers';
import advisoryStatusFilter from '../../PresentationalComponents/Filters/AdvisoryStatusFilter';

const AdvisorySystemsTable = ({
  advisoryName,
  apply,
  setSearchParams,
  activateRemediationModal,
  decodedParams,
}) => {
  const dispatch = useDispatch();
  const store = useStore();

  const systems = useSelector(({ entities }) => entities?.rows || [], shallowEqual);
  const totalItems = useSelector(({ entities }) => entities?.total || 0);
  const queryParams = useSelector(
    ({ AdvisorySystemsStore }) => AdvisorySystemsStore?.queryParams || {},
  );
  const selectedRows = useSelector(({ entities }) => entities?.selectedRows || []);

  const { systemProfile, selectedTags, filter, search, page, perPage, sort } = queryParams;
  const { os: operatingSystemFilter, ...apiFilter } = filter || {};

  const [deleteFilters, deleteFilterGroup] = useRemoveFilter(
    apiFilter,
    apply,
    pageDefaultFilters.advisorySystems,
  );

  const filterConfig = {
    items: [advisoryStatusFilter(apply, filter)],
  };

  const activeFiltersConfig = buildActiveFilterConfig(
    apiFilter,
    undefined,
    deleteFilters,
    deleteFilterGroup,
    intl.formatMessage(messages.labelsFiltersSystemsSearchTitle),
    pageDefaultFilters.advisorySystems,
  );

  const onSelect = useOnSelect(systems, selectedRows, {
    endpoint: ID_API_ENDPOINTS.advisorySystems(advisoryName),
    queryParams,
    selectionDispatcher: systemSelectAction,
    totalItems,
  });

  const selectedCount = selectedRows && arrayFromObj(selectedRows).length;

  const getEntites = useGetEntities(
    fetchAdvisorySystems,
    apply,
    { id: advisoryName },
    setSearchParams,
  );

  const onExport = useOnExport(
    advisoryName,
    queryParams,
    {
      csv: exportAdvisorySystemsCSV,
      json: exportAdvisorySystemsJSON,
    },
    dispatch,
  );

  const remediationDataProvider = () =>
    remediationProvider(
      advisoryName,
      removeUndefinedObjectKeys(selectedRows),
      remediationIdentifiers.advisory,
    );

  const bulkSelectConfig = useBulkSelectConfig(
    selectedCount,
    onSelect,
    { total_items: totalItems },
    systems,
    null,
    queryParams,
  );

  return (
    <InventoryTable
      isFullView
      autoRefresh
      initialLoading
      ignoreRefresh
      hideFilters={{
        all: true,
        name: false,
        tags: false,
        hostGroupFilter: false,
        operatingSystem: false,
      }}
      columns={(inventoryColumns) =>
        mergeInventoryColumns(ADVISORY_SYSTEMS_COLUMNS, inventoryColumns)
      }
      showTags
      customFilters={{
        // Avoid filters: [] — it wipes Inventory activeFilters and drops name search.
        ...((search || operatingSystemFilter) && {
          filters: [
            ...(search ? [{ value: 'hostname_or_id', filter: search }] : []),
            ...reduceOsFilterToInventoryFormat(operatingSystemFilter),
          ],
        }),
        patchParams: {
          search,
          filter: apiFilter,
          systemProfile,
          selectedTags,
        },
      }}
      paginationProps={{
        isDisabled: totalItems === 0,
      }}
      onLoad={({ mergeWithEntities }) => {
        store.replaceReducer(
          combineReducers({
            ...defaultReducers,
            ...mergeWithEntities(
              inventoryEntitiesReducer(ADVISORY_SYSTEMS_COLUMNS, modifyAdvisorySystems),
              persistantParams({ page, perPage, sort, search }, decodedParams),
            ),
          }),
        );
      }}
      getEntities={getEntites}
      actionsConfig={{ actions: [null] }}
      tableProps={{
        actionResolver: (row) =>
          systemsRowActions(activateRemediationModal, undefined, undefined, row),
        canSelectAll: false,
        variant: TableVariant.compact,
        className: 'patchCompactInventory',
        isStickyHeader: true,
      }}
      filterConfig={filterConfig}
      activeFiltersConfig={activeFiltersConfig}
      exportConfig={{
        isDisabled: totalItems === 0,
        onSelect: onExport,
      }}
      bulkSelect={onSelect && bulkSelectConfig}
      dedicatedAction={
        <AsyncRemediationButton
          remediationProvider={remediationDataProvider}
          isDisabled={arrayFromObj(selectedRows).length === 0}
          hasSelected={arrayFromObj(selectedRows).length > 0}
        />
      }
    />
  );
};

AdvisorySystemsTable.propTypes = {
  advisoryName: propTypes.string,
  apply: propTypes.func,
  setSearchParams: propTypes.func,
  activateRemediationModal: propTypes.func,
  decodedParams: propTypes.object,
};

export default AdvisorySystemsTable;
