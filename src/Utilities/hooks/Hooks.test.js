import { SortByDirection } from '@patternfly/react-table';
import {
  useEntitlements,
  useGetEntities,
  useHandleRefresh,
  usePagePerPage,
  usePerPageSelect,
  useRemoveFilter,
  useSetPage,
  useSortColumn,
} from './Hooks';
import { packagesListDefaultFilters } from '../constants';
import { renderHook } from '@testing-library/react';

jest.mock('@redhat-cloud-services/frontend-components/useChrome', () => ({
  useChrome: jest.fn(() => ({
    auth: {
      getUser: () =>
        new Promise((resolve) => resolve({ entitlements: { 'test-entitelement': true } })),
    },
  })),
}));

describe('Custom hooks tests', () => {
  it('useSetPage, should return correct offset for pagination', () => {
    let limit = 10;
    let page = 5;
    let finalResult = 40;
    let callback = jest.fn();
    const { result } = renderHook(() => useSetPage(limit, callback));
    result.current({}, page);

    expect(callback).toHaveBeenCalledWith({ offset: finalResult });
  });
  it('usePerPageSelect, should return correct limit and offset', () => {
    let perPage = 15;
    let finalResult = { offset: 0, limit: perPage };
    let callback = jest.fn();
    const { result } = renderHook(() => usePerPageSelect(callback));
    result.current({}, perPage);

    expect(callback).toHaveBeenCalledWith(finalResult);
  });
  it('useSortColumn, should return desc sort with offset ', () => {
    let columns = [
      {
        key: 'a',
      },
      {
        key: 'b',
      },
      {
        key: 'c',
      },
      {
        key: 'd',
      },
    ];
    let offset = 2;
    let index = 2;
    let direction = SortByDirection.desc;
    let finalResult = { sort: '-a' };
    let callback = jest.fn();

    const { result } = renderHook(() => useSortColumn(columns, callback, offset));
    result.current({}, index, direction);

    expect(callback).toHaveBeenCalledWith(finalResult);
  });
  it('useSortColumn, should return asc sort without offset', () => {
    let columns = [
      {
        key: 'a',
      },
      {
        key: 'b',
      },
      {
        key: 'c',
      },
      {
        key: 'd',
      },
    ];
    let index = 0;
    let direction = SortByDirection.asc;
    let finalResult = { sort: 'a' };
    let callback = jest.fn();
    const { result } = renderHook(() => useSortColumn(columns, callback));
    result.current({}, index, direction);

    expect(callback).toHaveBeenCalledWith(finalResult);
  });
  it('usePagePerPage, should return correct page and perPage', () => {
    let limit = 50;
    let offset = 1100;
    let expected = [23, 50];
    const { result } = renderHook(() => usePagePerPage(limit, offset));
    expect(result.current).toEqual(expected);
  });

  it.each`
    filter                       | apply        | selected                                         | finalResult
    ${{ advisory_type: 2 }}      | ${jest.fn()} | ${[{ id: 'advisory_type', chips: [{ id: 1 }] }]} | ${{ filter: { advisory_type: undefined } }}
    ${{ advisory_type: [2, 1] }} | ${jest.fn()} | ${[{ id: 'advisory_type', chips: [{ id: 1 }] }]} | ${{ filter: { advisory_type: [2] } }}
    ${{ search: 'asd' }}         | ${jest.fn()} | ${[{ id: 'search' }]}                            | ${{ filter: {}, search: '' }}
  `(
    'useRemoveFilter: should return correct filter for $filter',
    ({ filter, apply, finalResult, selected }) => {
      const { result } = renderHook(() => useRemoveFilter(filter, apply));
      result.current[0]({}, selected);
      expect(apply).toHaveBeenCalledWith(finalResult);
    },
  );

  it.each`
    filter                  | apply        | selected                                         | finalResult
    ${{ advisory_type: 2 }} | ${jest.fn()} | ${[{ id: 'advisory_type', chips: [{ id: 1 }] }]} | ${{ filter: { advisory_type: undefined, systems_applicable: ['gt:0'] } }}
    ${{ search: 'asd' }}    | ${jest.fn()} | ${[{ id: 'search' }]}                            | ${{ filter: { systems_applicable: ['gt:0'] }, search: '' }}
  `(
    'useRemoveFilter: should reset to default filters for $filter while ',
    ({ filter, apply, finalResult, selected }) => {
      const { result } = renderHook(() =>
        useRemoveFilter(filter, apply, packagesListDefaultFilters),
      );
      result.current[0]({}, selected, true);
      expect(apply).toHaveBeenCalledWith(finalResult);
    },
  );

  it('useRemoveFilter: should restore category defaults when removing a deviated default filter', () => {
    const apply = jest.fn();
    const { result } = renderHook(() =>
      useRemoveFilter({ systems_applicable: ['eq:0'] }, apply, packagesListDefaultFilters),
    );

    result.current[0]({}, [{ id: 'systems_applicable', chips: [{ id: 'eq:0' }] }]);

    expect(apply).toHaveBeenCalledWith({
      filter: { systems_applicable: ['gt:0'] },
    });
  });

  it.each`
    metadata                     | apply        | input                        | finalResult
    ${{ limit: 10, offset: 0 }}  | ${jest.fn()} | ${{ page: 2, per_page: 10 }} | ${{ offset: 10 }}
    ${{ limit: 10, offset: 10 }} | ${jest.fn()} | ${{ page: 2, per_page: 20 }} | ${{ offset: 20, limit: 20 }}
    ${{ limit: 10, offset: 10 }} | ${jest.fn()} | ${{ page: 2, per_page: 10 }} | ${undefined}
  `('useHandleRefresh: should return correct filter', ({ metadata, apply, finalResult, input }) => {
    const { result } = renderHook(() => useHandleRefresh(metadata, apply));
    result.current(input);
    if (finalResult) {
      expect(apply).toHaveBeenCalledWith(finalResult);
    } else {
      expect(apply).not.toHaveBeenCalled();
    }
  });

  it('useGetEntities: should publish the inventory snapshot before the fetch resolves', async () => {
    let resolveFetch;
    const fetchApi = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const apply = jest.fn();
    const setSearchParams = jest.fn();
    const applyMetadata = jest.fn();
    const applyGlobalFilter = jest.fn();
    const applyInventorySnapshot = jest.fn();
    const params = {
      orderBy: 'display_name',
      orderDirection: 'ASC',
      page: 1,
      per_page: 20,
      patchParams: {
        filter: { stale: [true, false] },
        selectedTags: ['tags=owner%2Fteam%3Dplatform'],
        systemProfile: { ansible: { controller_version: 'not_nil' } },
      },
      filters: {
        hostGroupFilter: ['web'],
        osFilter: {
          'RHEL-8': {
            'RHEL-8-8.8': true,
          },
        },
        tagFilters: [
          {
            category: 'env',
            values: [{ tagKey: 'stage', value: 'prod' }],
          },
        ],
      },
    };
    const { result } = renderHook(() =>
      useGetEntities(
        fetchApi,
        apply,
        {},
        setSearchParams,
        applyMetadata,
        applyGlobalFilter,
        applyInventorySnapshot,
      ),
    );

    const request = result.current([], params);

    expect(applyInventorySnapshot).toHaveBeenCalledWith({
      filter: {
        stale: [true, false],
        group_name: ['web'],
        os: 'RHEL 8.8',
      },
      filters: params.filters,
      selectedTags: ['tags=owner%2Fteam%3Dplatform', 'tags=env%2Fstage%3Dprod'],
      systemProfile: { ansible: { controller_version: 'not_nil' } },
    });
    expect(applyInventorySnapshot.mock.invocationCallOrder[0]).toBeLessThan(
      fetchApi.mock.invocationCallOrder[0],
    );

    resolveFetch({ data: [], meta: { total_items: 0 } });
    await request;
  });

  it('useGetEntities: should propagate search from inventory filters to setSearchParams', async () => {
    const fetchApi = jest.fn(() => Promise.resolve({ data: [], meta: { total_items: 0 } }));
    const apply = jest.fn();
    const setSearchParams = jest.fn();
    const params = {
      orderBy: 'display_name',
      orderDirection: 'ASC',
      page: 1,
      per_page: 20,
      patchParams: {
        filter: { stale: [true, false] },
      },
      filters: {
        hostnameOrId: 'test-host',
      },
    };
    const { result } = renderHook(() => useGetEntities(fetchApi, apply, {}, setSearchParams));

    await result.current([], params);

    expect(fetchApi).toHaveBeenCalledWith(expect.objectContaining({ search: 'test-host' }));
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ search: 'test-host' }));
    expect(setSearchParams).toHaveBeenCalledWith(expect.stringContaining('search=test-host'), {
      replace: true,
    });
  });

  it('useGetEntities: should keep patchParams search when inventory omits hostnameOrId', async () => {
    const fetchApi = jest.fn(() => Promise.resolve({ data: [], meta: { total_items: 0 } }));
    const apply = jest.fn();
    const setSearchParams = jest.fn();
    const params = {
      orderBy: 'display_name',
      orderDirection: 'ASC',
      page: 1,
      per_page: 20,
      patchParams: {
        filter: { stale: [true, false] },
        search: 'kept-host',
      },
      filters: {},
    };
    const { result } = renderHook(() => useGetEntities(fetchApi, apply, {}, setSearchParams));

    await result.current([], params);

    expect(fetchApi).toHaveBeenCalledWith(expect.objectContaining({ search: 'kept-host' }));
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ search: 'kept-host' }));
    expect(setSearchParams).toHaveBeenCalledWith(expect.stringContaining('search=kept-host'), {
      replace: true,
    });
  });

  it('useGetEntities: should clear search when inventory provides empty hostnameOrId', async () => {
    const fetchApi = jest.fn(() => Promise.resolve({ data: [], meta: { total_items: 0 } }));
    const apply = jest.fn();
    const setSearchParams = jest.fn();
    const params = {
      orderBy: 'display_name',
      orderDirection: 'ASC',
      page: 1,
      per_page: 20,
      patchParams: {
        search: 'old-host',
      },
      filters: {
        hostnameOrId: '',
      },
    };
    const { result } = renderHook(() => useGetEntities(fetchApi, apply, {}, setSearchParams));

    await result.current([], params);

    expect(fetchApi).toHaveBeenCalledWith(expect.objectContaining({ search: '' }));
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ search: '' }));
  });

  it('useEntitlements, should return correct entitlements', async () => {
    const { result } = renderHook(() => useEntitlements());
    const finalResult = await result.current();
    expect(finalResult).toEqual({ 'test-entitelement': true });
  });
});
