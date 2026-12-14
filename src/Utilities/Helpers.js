import React from 'react';
import { Flex, FlexItem, Tooltip } from '@patternfly/react-core';
import {
  BugIcon,
  EnhancementIcon,
  FlagIcon,
  LockIcon,
  SecurityIcon,
} from '@patternfly/react-icons';
import { SortByDirection } from '@patternfly/react-table';
import flatten from 'lodash/flatten';
import findIndex from 'lodash/findIndex';
import pickBy from 'lodash/pickBy';
import qs from 'query-string';
import LinesEllipsis from 'react-lines-ellipsis';
import messages from '../Messages';
import AdvisoriesIcon from '../PresentationalComponents/Snippets/AdvisoriesIcon';
import {
  defaultCompoundSortValues,
  emptyDefaultFilters,
  filterCategories,
  multiValueFilters,
  SEVERITY_NONE,
  SEVERITY_CRITICAL,
  SEVERITY_IMPORTANT,
  SEVERITY_MINOR,
  SEVERITY_MODERATE,
} from './constants';
import { intl } from './IntlProvider';
import { generateFilter } from '@redhat-cloud-services/frontend-components-utilities/helpers';
import { InsightsLink } from '@redhat-cloud-services/frontend-components/InsightsLink';

export const removeUndefinedObjectItems = (originalObject) => {
  const newObject = JSON.parse(JSON.stringify(originalObject));
  Object.keys(newObject).forEach((key) => newObject[key] === undefined && delete newObject[key]);
  return newObject;
};

export const convertLimitOffset = (limit, offset) => [offset / limit + 1, limit];

export const transformPairs = (input, remediationIdentifier) => {
  let issues = [];

  const advisoriesNames = Object.keys(input?.data || {});
  for (let i = 0; i < advisoriesNames.length; i++) {
    if (input.data[advisoriesNames[i]][0] !== '') {
      issues.push({
        id: `${remediationIdentifier}:${advisoriesNames[i]}`,
        description: advisoriesNames[i],
        systems: input.data[advisoriesNames[i]],
      });
    }
  }

  return { issues };
};

export const createSortBy = (
  header,
  values,
  offset,
  compoundSortValues = defaultCompoundSortValues,
) => {
  if (values) {
    let [column] = values;
    let multiple = values.join();
    let direction = column[0] === '-' ? SortByDirection.desc : SortByDirection.asc;
    Object.keys(compoundSortValues).forEach((col) => {
      Object.keys(compoundSortValues[col]).forEach((dir) => {
        if (compoundSortValues[col][dir] === multiple) {
          column = col;
          direction = dir;
        }
      });
    });

    column = column.replace(/^(-|\+)/, '');
    const index = findIndex(header, (item) => item.key === column);
    let sort = {
      index: index + offset,
      direction,
    };
    return sort;
  }

  return {};
};

export const addOrRemoveItemFromSet = (targetObj, inputArr) => {
  const inputObj = inputArr.reduce(
    (obj, item) => ((obj[item.rowId] = item.value || undefined), obj),
    {},
  );
  const result = { ...targetObj, ...inputObj };
  return result;
};

export const getNewSelectedItems = (selectedItems, currentItems) => {
  let payload = [].concat(selectedItems).map((item) => ({ rowId: item.id, value: item.selected }));
  const mergedSelection = addOrRemoveItemFromSet(currentItems, payload);

  return pickBy(mergedSelection, (v) => !!v);
};

// for expandable rows only
export const getRowIdByIndexExpandable = (arrayOfObjects, index) => arrayOfObjects[index / 2].id;

export const getOffsetFromPageLimit = (page, limit) => page * limit - limit;

export const getLimitFromPageSize = (limit) => limit;

export function truncate(str, max, end) {
  return str.length > max ? (
    <>
      {str.substring(0, max - 1)}
      ...&nbsp;{end}
    </>
  ) : (
    str
  );
}

const findBullets = (description) => {
  let substringIndex = description.search(/:/);
  // + 2 accounts for the 2 new lines to separate the sentence from the start of the bullets
  return substringIndex > 0
    ? description.slice(0, substringIndex + 2) +
        preserveNewlines(description.substring(substringIndex + 2))
    : description;
};

export const truncateDescription = (description, wordLength, setWordLength) =>
  truncate(
    findBullets(description),
    wordLength,
    <a onClick={() => setWordLength(description.length)}>
      {intl.formatMessage(messages.linksReadMore)}
    </a>,
  );

export function createAdvisoriesIcons([rhea, rhba, rhsa, other], type = 'applicable') {
  return (
    <Flex flex={{ default: 'inlineFlex' }} style={{ flexWrap: 'nowrap' }}>
      {[rhea, rhba, rhsa].every((item) => item === 0) && `No ${type} advisories`}
      {rhsa !== 0 && (
        <FlexItem spacer={{ default: 'spacerXs' }}>
          <AdvisoriesIcon tooltipText='Security advisories' count={rhsa} Icon={SecurityIcon} />
        </FlexItem>
      )}
      {rhba !== 0 && (
        <FlexItem spacer={{ default: 'spacerXs' }}>
          <AdvisoriesIcon tooltipText='Bug fixes' count={rhba} Icon={BugIcon} />
        </FlexItem>
      )}
      {rhea !== 0 && (
        <FlexItem spacer={{ default: 'spacerXs' }}>
          <AdvisoriesIcon tooltipText='Enhancements' count={rhea} Icon={EnhancementIcon} />
        </FlexItem>
      )}
      {other !== 0 && (
        <FlexItem spacer={{ default: 'spacerXs' }}>
          <AdvisoriesIcon tooltipText='Other' count={other} Icon={FlagIcon} />
        </FlexItem>
      )}
    </Flex>
  );
}

export function createUpgradableColumn(updatableStatus) {
  switch (updatableStatus) {
    case 'None':
      return intl.formatMessage(messages.labelsColumnsUpToApplicable);
    case 'Applicable':
      return intl.formatMessage(messages.labelsColumnsUpToInstallable);
    case 'Installable':
      return intl.formatMessage(messages.labelsColumnsUpgradable);
  }
}

/**
 * Inserts zero-width breakable spaces to correctly break EVRA.
 */
export const wrappableEVRA = (evra = '') => {
  const [ev, ra] = evra.split('-');
  let [e, v] = ev.split(':');
  if (v === undefined) {
    v = e;
    e = undefined;
  }
  const raParts = (ra ?? '').split('.');
  const a = raParts.pop();
  const r = raParts.join('.');
  return (
    <span style={{ overflowWrap: 'anywhere' }}>
      {e && `${e}:\u200B`}
      {v + '\u200B'}
      {r && `-${r}\u200B`}
      {a && `.${a}`}
    </span>
  );
};

export const getSeverityByCveImpact = (impact) => {
  switch (impact) {
    case 'None':
      return SEVERITY_NONE;
    case 'Low':
      return SEVERITY_MINOR;
    case 'Moderate':
      return SEVERITY_MODERATE;
    case 'Important':
      return SEVERITY_IMPORTANT;
    case 'Critical':
      return SEVERITY_CRITICAL;
    default: // null, undefined
      return SEVERITY_NONE;
  }
};

export const createPackagesColumn = (packageCount, systemID) => (
  <InsightsLink
    to={{
      pathname: `/systems/${systemID}`,
      state: { tab: 'packages' },
    }}
  >
    {packageCount}
  </InsightsLink>
);

export function handlePatchLink(type, name, body, windowLike) {
  const loc = windowLike?.location ?? (typeof location !== 'undefined' ? location : { href: '' });
  if (loc.href.indexOf('inventory') === -1) {
    return <InsightsLink to={`/${type}/${name}`}>{body === undefined ? name : body}</InsightsLink>;
  } else {
    return <a href={`${document.baseURI}insights/patch/${type}/${name}`}>{body || name}</a>;
  }
}

export const arrayFromObj = (items) => Object.values(items).filter((value) => value);

export const remediationProvider = (issues, systems, remediationIdentifier) => {
  issues = [].concat(issues);
  systems = [].concat(systems);
  return issues.length && systems.length
    ? {
        issues: issues.map((item) => ({
          id: `${remediationIdentifier}:${item}`,
          description: item,
        })),
        systems,
      }
    : false;
};

export const remediationProviderWithPairs = (issuePairs, transformFunc, remediationIdentifier) =>
  issuePairs ? transformFunc(issuePairs, remediationIdentifier) : false;

export const getFilterValue = (category, key) => {
  const filterCategory = filterCategories[category];
  if (filterCategory) {
    const filterOption =
      /* some filters don't have constant values */
      (filterCategory?.values || []).find((item) => item.value === key);
    return filterOption || { apiValue: key };
  } else {
    return { apiValue: key };
  }
};

// Array#toString / String(array) turns null into '', so keep the API literal "null"
const getFilterStringFromApi = (value) => (value === null ? 'null' : String(value));

export const encodeParams = (parameters, shouldTranslateKeys) => {
  const calculateWorkloads = (systemProfile) => {
    let result = '';
    Object.entries(generateFilter({ system_profile: systemProfile })).forEach((entry) => {
      const [key, value] = entry;
      result = `${result}&${key}=${value}`;
    });

    return result;
  };

  const flattenFilters = (filter) => {
    let result = {};
    filter &&
      Object.entries(filter).forEach((item) => {
        let [key, value] = item;
        value = (shouldTranslateKeys && getFilterValue(key, value).apiValue) || value;
        const operator =
          [].concat(value).length > 1 || multiValueFilters.includes(key) ? 'in:' : '';
        const serializedValue = Array.isArray(value)
          ? value.map(getFilterStringFromApi).join(',')
          : getFilterStringFromApi(value);
        result = {
          ...result,
          [`filter[${key}]`]: `${operator}${serializedValue}`,
        };
      });
    return result;
  };

  let { filter, systemProfile = {}, group_name, ...allParams } = parameters;

  allParams = {
    ...allParams,
    ...flattenFilters({ ...filter, ...(group_name ? { group_name } : {}) }),
  };
  let params = [];
  Object.keys(allParams).forEach((key) => {
    const argKey = encodeURIComponent(key);
    const argValue = encodeURIComponent(allParams[key]);

    if (!['', undefined, null].some((value) => [argValue, key].includes(value))) {
      if (!['selectedTags', 'systemProfile'].includes(key)) {
        params.push(argKey.concat('=').concat(argValue));
      } else if (key === 'selectedTags') {
        params.push.apply(params, allParams[key]);
      }
    }
  });

  const workloadsFilter =
    (Object.keys(systemProfile).length > 0 && calculateWorkloads(systemProfile)) || '';

  return '?'.concat(params.join('&')).concat(workloadsFilter);
};

export const encodeApiParams = (parameters) => encodeParams(parameters, true);

export const encodeURLParams = (parameters) => {
  delete parameters.id;
  let urlParams = { ...parameters };
  delete urlParams.selectedTags;
  return encodeParams(removeUndefinedObjectItems(urlParams), false);
};

export const decomposeFilterValue = (filterValue, parser) => {
  if (parser) {
    return parser(filterValue);
  } else if (typeof filterValue === 'string' && filterValue.startsWith('in:')) {
    const values = filterValue.slice(3);
    return values.split(',');
  } else {
    return filterValue;
  }
};

const getApiValueFromFilterString = (value) => {
  if (Array.isArray(value)) {
    return value.map(getApiValueFromFilterString);
  }

  return value === 'null' ? null : value;
};

export const decodeQueryparams = (queryString, parsers = {}) => {
  const parsed = qs.parse(queryString);
  const res = {};
  Object.keys(parsed).forEach((key) => {
    if (!key.startsWith('filter[system_profile]')) {
      const convertedToInt = parseInt(parsed[key], 10);
      const typeHandledParam = isNaN(convertedToInt) ? parsed[key] : convertedToInt;
      const bracketIndex = key.search(/\[.*\]/);
      if (bracketIndex > 0) {
        const objParent = key.slice(0, bracketIndex);
        const objKey = key.slice(bracketIndex + 1, -1);
        const parser = parsers[objKey];
        const decomposedValue = decomposeFilterValue(typeHandledParam, parser);
        const normalizedValue =
          objParent === 'filter' ? getApiValueFromFilterString(decomposedValue) : decomposedValue;
        res[objParent] = {
          ...res[objParent],
          [objKey]: normalizedValue,
        };
      } else {
        res[key] = typeHandledParam;
      }
    }
  });
  return res;
};

const compareNormalizedValues = (left, right) =>
  getFilterStringFromApi(left).localeCompare(getFilterStringFromApi(right));

const normalizeFilterComparisonValue = (category, value) => {
  if (Array.isArray(value)) {
    return [...value]
      .map((item) => normalizeFilterComparisonValue(category, item))
      .sort(compareNormalizedValues);
  }

  if (multiValueFilters.includes(category) && typeof value === 'string') {
    return value.split(',').sort(compareNormalizedValues);
  }

  return value;
};

const areFilterValuesEqual = (category, currentValue, defaultValue) =>
  JSON.stringify(normalizeFilterComparisonValue(category, currentValue)) ===
  JSON.stringify(normalizeFilterComparisonValue(category, defaultValue));

const sanitizeFilterState = (filters = {}) =>
  Object.entries(filters).reduce((activeFilters, [category, value]) => {
    if (value !== undefined && value !== '' && [].concat(value).length !== 0) {
      activeFilters[category] = value;
    }

    return activeFilters;
  }, {});

const hasActiveNestedFilterValue = (value) => {
  if (Array.isArray(value)) {
    return value.some(hasActiveNestedFilterValue);
  }

  if (value && typeof value === 'object') {
    return Object.values(value).some(hasActiveNestedFilterValue);
  }

  return ![undefined, null, '', false].includes(value);
};

export const getDefaultFilterState = (defaultFilters = emptyDefaultFilters) => ({
  filter: sanitizeFilterState(defaultFilters?.filter ?? {}),
  search: defaultFilters?.search ?? '',
});

export const hasActiveInventoryFilters = (filters = {}) => hasActiveNestedFilterValue(filters);

export const hasDefaultFilterState = (defaultFilters = emptyDefaultFilters) => {
  const { filter, search } = getDefaultFilterState(defaultFilters);

  return Object.keys(filter).length > 0 || search !== '';
};

export const getActiveFilterState = (
  filters = {},
  search = '',
  defaultFilters = emptyDefaultFilters,
) => {
  const sanitizedFilters = sanitizeFilterState(filters);
  const { filter: defaultFilter, search: defaultSearch } = getDefaultFilterState(defaultFilters);

  const activeFilters = Object.keys(sanitizedFilters).reduce((currentFilters, category) => {
    const currentValue = sanitizedFilters[category];
    const defaultValue = defaultFilter[category];

    if (!areFilterValuesEqual(category, currentValue, defaultValue)) {
      currentFilters[category] = currentValue;
    }

    return currentFilters;
  }, {});

  // A default-backed category missing from the current filters (e.g. a single-select
  // filter the user cleared) also deviates from the defaults, so the reset button
  // stays available. The value stays undefined — there is nothing to show as a chip.
  Object.keys(defaultFilter).forEach((category) => {
    if (!(category in sanitizedFilters)) {
      activeFilters[category] = sanitizedFilters[category];
    }
  });

  return {
    filter: activeFilters,
    hasDefaultFilterState: hasDefaultFilterState(defaultFilters),
    search: (search ?? '') === defaultSearch ? '' : search,
  };
};

export const buildFilterChips = (filters, search, searchChipLabel = 'Search', parsers = {}) => {
  let filterConfig = [];
  const buildChips = (filters, category) => {
    if (parsers[category]) {
      return parsers[category](filters[category]);
    } else if (multiValueFilters.includes(category)) {
      const filterValues =
        (filters[category] &&
          ((typeof filters[category] === 'string' && filters[category].split(',')) ||
            filters[category])) ||
        [];
      // Leave the raw value intact (including `null`) so chips render and removal logic works
      return filterValues.map((value) => ({
        name: value,
        id: category,
        value,
      }));
    } else {
      const { values } = filterCategories[category];

      // Previously we dropped truthy-but-falsy values like `null`, which hid the severity chip
      if (filters[category] === undefined || filters[category] === '') {
        return [];
      }

      return [].concat(filters[category]).map((filterValue) => {
        const match = values.find(
          (item) => getFilterStringFromApi(item.value) === getFilterStringFromApi(filterValue),
        );
        return {
          name: match.label,
          value: filterValue,
          id: match.value,
        };
      });
    }
  };

  const processFilters = () => {
    let categories = Object.keys(filters).filter(
      (item) => filters[item] !== '' && [].concat(filters[item]).length !== 0,
    );
    filterConfig = filterConfig.concat(
      categories.map((category) => ({
        category: filterCategories[category].label,
        id: category,
        chips: buildChips(filters, category),
      })),
    );
  };

  const processSearch = () => {
    filterConfig = filterConfig.concat([
      {
        category: searchChipLabel,
        id: 'search',
        chips: [
          {
            name: search,
            value: search,
          },
        ],
      },
    ]);
  };

  filters && processFilters();
  search && processSearch();

  return filterConfig;
};

export const buildActiveFilterConfig = (
  filters,
  search,
  deleteFilters,
  deleteFilterGroup,
  searchChipLabel = 'Search',
  defaultFilters = emptyDefaultFilters,
) => {
  const visibleFilters = sanitizeFilterState(filters);
  const visibleSearch = search ?? '';
  const {
    filter: deviatedFilters,
    hasDefaultFilterState,
    search: deviatedSearch,
  } = getActiveFilterState(filters, search, defaultFilters);
  const hasDeviation = Object.keys(deviatedFilters).length > 0 || Boolean(deviatedSearch);

  return {
    filters: buildFilterChips(visibleFilters, visibleSearch, searchChipLabel),
    onDelete: deleteFilters,
    onDeleteGroup: deleteFilterGroup,
    deleteTitle: intl.formatMessage(
      hasDefaultFilterState ? messages.labelsFiltersReset : messages.labelsFiltersClear,
    ),
    ...(hasDefaultFilterState && { showDeleteButton: hasDeviation }),
  };
};

export const buildOsFilter = (osFilter = {}) => {
  const osVersions = Object.entries(osFilter).reduce(
    (acc, [, osGroupValues]) => [
      ...acc,
      ...Object.entries(osGroupValues)
        .filter(([, value]) => value === true)
        .map(([key]) => {
          const keyParts = key.split('-');
          return keyParts.slice(0, keyParts.length - 2) + ' ' + keyParts[keyParts.length - 1];
        }),
    ],
    [],
  );

  return osVersions.length > 0
    ? {
        os: osVersions.join(','),
      }
    : {};
};

export const buildApiFilters = (patchFilters, inventoryFilters) => ({
  ...patchFilters,
  ...(Array.isArray(inventoryFilters.hostGroupFilter) && inventoryFilters.hostGroupFilter.length > 0
    ? { group_name: inventoryFilters.hostGroupFilter }
    : {}),
  ...buildOsFilter(inventoryFilters?.osFilter),
});

export const changeListParams = (oldParams, newParams) => {
  const newState = { ...oldParams, ...newParams };
  const offsetResetParams = ['filter', 'search', 'limit', 'selectedTags'];
  if (offsetResetParams.some((item) => newParams.hasOwnProperty(item))) {
    newState.offset = 0;
  }

  if (newParams.hasOwnProperty('filter')) {
    newState.filter = { ...oldParams.filter, ...newParams.filter };

    // we need explicitly remove 'undefined' filters for safety
    Object.keys(newState.filter).forEach(
      (key) =>
        (newState.filter[key] === undefined || newState.filter[key] === '') &&
        delete newState.filter[key],
    );
  }

  if (newState.hasOwnProperty('tags')) {
    newState && delete newState.tags;
  }

  return newState;
};

export function subtractDate(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

export function preserveNewlines(input) {
  return input && input.replace(new RegExp('\\n\\n(?=.*[\\n\\n])', 'g'), '\n');
}

export function sortCves(cves, index, direction) {
  const sortedCves = cves.sort(({ cells: aCells }, { cells: bCells }) => {
    const aCell = aCells[index].value || aCells[index].title;
    const bCell = bCells[index].value || bCells[index].title;

    const stringA = aCell.toString().toUpperCase();
    const stringB = bCell.toString().toUpperCase();

    return stringA.localeCompare(stringB);
  });

  return {
    sortBy: { index, direction },
    sortedCves: direction === SortByDirection.asc ? sortedCves : sortedCves.reverse(),
  };
}

export const createOSColumn = ({ osName, rhsm }) => {
  // replace the last space with nbsp;
  // this assumes the last space in `osName` string separates name from version like "RHEL 9.10" or "CentOS Linux 7.10"
  osName = osName.replace(/ (?!.* )/, '\u00A0');
  return !rhsm ? (
    osName
  ) : (
    <span>
      {osName}
      <Tooltip
        content={intl.formatMessage(messages.textLockVersionTooltip, {
          lockedVersion: rhsm,
        })}
      >
        <span className='pf-v6-u-text-nowrap'>
          {'\u200d'}
          <LockIcon size='sm' className='pf-v6-u-mx-xs' data-testid='tooltip-target' />
        </span>
      </Tooltip>
    </span>
  );
};

export const removeUndefinedObjectKeys = (selectedRows) =>
  Object.keys(selectedRows).filter((row) => selectedRows[row]);

export const prepareEntitiesParams = (parameters) => {
  const offset =
    parameters.offset || getOffsetFromPageLimit(parameters.page || 1, parameters.perPage || 20);
  const limit = parameters.limit || getLimitFromPageSize(parameters.perPage || 20);

  const apiParams = { ...parameters, offset, limit };

  // we need explicitly remove 'undefined' parameters for safety
  return removeUndefinedObjectItems(apiParams);
};

export const fromSystemsViewParams = (params) => {
  const { sortBy, direction, page, perPage, filterParams, ...rest } = params;
  const prefixDir = direction === 'desc' ? '-' : '';
  const sort = `${prefixDir}${sortBy}`;
  const limit = getLimitFromPageSize(perPage);
  const offset = getOffsetFromPageLimit(page, limit);

  return { sort, offset, limit, ...filterParams, ...rest };
};

export const filterRemediatableSystems = (result) => ({
  data: result?.data.filter((system) => {
    const {
      packages_installed: installedPckg,
      packages_updatable: updatablePckg,
      rhba_count: rhba,
      rhsa_count: rhsa,
      rhea_count: rhea,
    } = system.attributes || {};

    const isDisabled =
      updatablePckg === 0 || [installedPckg, rhba, rhsa, rhea].every((count) => count === 0);

    return !isDisabled;
  }),
});

export const filterRemediatablePackageSystems = (result) => ({
  data: result.data.filter((system) => system.updatable),
});

export const persistantParams = (patchParams, decodedParams) => {
  const persistantParams = { ...patchParams, ...decodedParams };

  if (typeof persistantParams.sort === 'string' && persistantParams.sort.match(/-?groups/)) {
    // "group_name" is the sort key used by Inventory (requires translation between Patch and Inventory)
    persistantParams.sort = persistantParams.sort.replace('groups', 'group_name');
  }

  return {
    page: Number(persistantParams.page || 1),
    perPage: Number(persistantParams.perPage || 20),
    ...(persistantParams.sort && {
      sortBy: {
        key: persistantParams.sort.replace(/^-/, ''),
        direction: persistantParams.sort.match(/^-/) ? 'desc' : 'asc',
      },
    }),
  };
};

export const handleLongSynopsis = (synopsis) => (
  <LinesEllipsis text={synopsis} maxLine='1' ellipsis='(...)' trimRight basedOn='letters' />
);

export const isRHAdvisory = (name) => /^(RHEA|RHBA|RHSA)/.test(name);

export const buildTagString = (tag) =>
  `${tag.category}/${tag.values?.tagKey}=${tag.value?.tagValue}`;

/**
 * Build one `tags=…` query fragment with a single URI encode pass. Inventory / insights-chrome
 * sometimes passes tag strings that are already `tags=` segments or percent-encoded and encoding
 * again turns `%2F` into `%252F` and breaks the patch API.
 */
const buildTagsQuerySegment = (rawTagInput) => {
  if (rawTagInput === undefined || rawTagInput === null) {
    return '';
  }
  let inner = String(rawTagInput).trim();
  if (inner.startsWith('tags=')) {
    inner = inner.slice(5);
  }
  let decoded = inner;
  try {
    decoded = decodeURIComponent(inner);
  } catch {
    decoded = inner;
  }
  return `tags=${encodeURIComponent(decoded)}`;
};

export const mapGlobalFilters = (tags, workloads = {}) => {
  let tagsInUrlFormat = [];
  tags &&
    tags.forEach((tag, index) => {
      let tagGruop = tag;
      if (typeof tag === 'object' && tag !== null) {
        tagGruop = tag?.values.map((value) =>
          buildTagsQuerySegment(`${tag.category}/${value.tagKey}=${value.value}`),
        );
        tagsInUrlFormat[index] = (Array.isArray(tagGruop) && flatten(tagGruop)) || tagGruop;
      } else if (typeof tag === 'string') {
        tagsInUrlFormat[index] = buildTagsQuerySegment(tagGruop);
      }
    });

  const globalFilterConfig = { selectedTags: [], systemProfile: {} };

  globalFilterConfig.systemProfile = {
    ...(workloads?.SAP?.isSelected && { sap_system: true }),
    ...(workloads?.['Ansible Automation Platform']?.isSelected && {
      ansible: { controller_version: 'not_nil' },
    }),
    ...(workloads?.['Microsoft SQL']?.isSelected && {
      mssql: { version: 'not_nil' },
    }),
    ...(workloads?.CrowdStrike?.isSelected && { crowdstrike: true }),
    ...(workloads?.['IBM DB2']?.isSelected && { ibm_db2: true }),
    ...(workloads?.InterSystems?.isSelected && { intersystems: true }),
    ...(workloads?.['Oracle DB']?.isSelected && { oracle_db: true }),
    ...(workloads?.['RHEL AI']?.isSelected && { rhel_ai: true }),
  };

  if (tagsInUrlFormat?.length) {
    globalFilterConfig.selectedTags = flatten(tagsInUrlFormat).filter(Boolean);
  }

  return globalFilterConfig;
};

export const isObject = (variable) =>
  typeof variable === 'object' && variable !== null ? true : false;

export const findFilterData = (optionName, options) =>
  options.find((item) => item.label === optionName);
