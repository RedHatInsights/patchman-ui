/* eslint-disable */
import { SortByDirection } from '@patternfly/react-table';
import { pageDefaultFilters, publicDateOptions, remediationIdentifiers } from '../Utilities/constants';
import {
  addOrRemoveItemFromSet,
  arrayFromObj,
  buildApiFilters,
  buildActiveFilterConfig,
  buildFilterChips,
  changeListParams,
  convertLimitOffset,
  createAdvisoriesIcons,
  createSortBy,
  decodeQueryparams,
  encodeApiParams,
  encodeParams,
  encodeURLParams,
  hasActiveInventoryFilters,
  getFilterValue,
  getLimitFromPageSize,
  getNewSelectedItems,
  getOffsetFromPageLimit,
  getRowIdByIndexExpandable,
  getSeverityByCveImpact,
  handlePatchLink,
  mapGlobalFilters,
  persistantParams,
  remediationProvider,
  transformPairs,
  wrappableEVRA,
} from './Helpers';
import { render } from '@testing-library/react';

const TestHook = ({ callback }) => {
  callback();
  return null;
};

export const testHook = (callback) => {
  mount(<TestHook callback={callback} />);
};

describe('Helpers tests', () => {
  let header = [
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
  it.each`
    header       | value        | offset       | result
    ${header}    | ${['-a']}    | ${0}         | ${{ index: 0, direction: SortByDirection.desc }}
    ${header}    | ${['c']}     | ${1}         | ${{ index: 3, direction: SortByDirection.asc }}
    ${undefined} | ${undefined} | ${undefined} | ${{}}
  `(
    'createSortBy: Should create correct sort for $value and offset $offset',
    ({ header, value, offset, result }) => {
      let ret = createSortBy(header, value, offset);
      expect(ret).toEqual(result);
    },
  );

  it.each`
    rhea | rhba | rhsa
    ${1} | ${2} | ${3}
    ${0} | ${0} | ${0}
    ${0} | ${5} | ${3}
    ${1} | ${0} | ${3}
    ${1} | ${2} | ${0}
  `(
    'createAdvisoriesIcons: Should match advisory icons snapshot for [$rhea, $rhba, $rhsa]',
    ({ rhea, rhba, rhsa }) => {
      const { container } = render(createAdvisoriesIcons([rhea, rhba, rhsa]));
      expect(container).toMatchSnapshot();
    },
  );

  it.each`
    impact         | severity
    ${'None'}      | ${null}
    ${'Low'}       | ${1}
    ${'Moderate'}  | ${2}
    ${'Important'} | ${3}
    ${'Critical'}  | ${4}
    ${'foo'}       | ${null}
    ${undefined}   | ${null}
  `('getSeverityByCveImpact: Should match $impact to $severity', ({ impact, severity }) => {
    expect(getSeverityByCveImpact(impact)).toEqual(severity);
  });

  it('addOrRemoveItemFromSet: Should create correct object  ', () => {
    let inputArr = [
      {
        rowId: 0,
        value: 'a',
      },
      {
        rowId: 1,
        value: 'b',
      },
      {
        rowId: 2,
        value: 'c',
      },
      {
        rowId: 3,
        value: 'd',
      },
      {
        rowId: 5,
        value: undefined,
      },
    ];
    let targetObj = { 4: 'e' };
    let expected = { 0: 'a', 1: 'b', 2: 'c', 3: 'd', 4: 'e' };
    let ret = addOrRemoveItemFromSet(targetObj, inputArr);

    expect(ret).toEqual(expected);
  });

  it('convertLimitOffset: Should get correct limit and offset', () => {
    let ret = convertLimitOffset(50, 1100);
    let expected = [23, 50];

    expect(ret).toEqual(expected);
  });

  it('getRowIdByIndexExpandable: Should return correct id', () => {
    let inputArr = [
      {
        id: 0,
        value: 'a',
      },
      {
        id: 1,
        value: 'b',
      },
      {
        id: 2,
        value: 'c',
      },
      {
        id: 3,
        value: 'd',
      },
    ];
    let ret = getRowIdByIndexExpandable(inputArr, 2);
    let expected = 1;

    expect(ret).toEqual(expected);
  });

  it('handlePatchLink: Get advisory link from inventory', () => {
    const windowLike = { location: { href: 'https://cloud.redhat.com/insights/inventory' } };
    const host = document.baseURI;
    let advisoryName = 'ABCD';
    const expected = `${host}insights/patch/advisories/${advisoryName}`;
    let result = handlePatchLink('advisories', advisoryName, undefined, windowLike);
    let {
      props: { href, children },
    } = result;
    expect(href).toEqual(expected);
    expect(children).toEqual(advisoryName);
  });

  it('handlePatchLink: Get advisory link from inventory with custom text', () => {
    const windowLike = { location: { href: 'https://cloud.redhat.com/insights/inventory' } };
    const host = document.baseURI;
    let advisoryName = 'ABCD';
    const expected = `${host}insights/patch/advisories/${advisoryName}`;
    let result = handlePatchLink('advisories', advisoryName, 'custom text', windowLike);
    let {
      props: { href, children },
    } = result;
    expect(href).toEqual(expected);
    expect(children).toEqual('custom text');
  });

  it('handlePatchLink: Get advisory link from patch', () => {
    const windowLike = { location: { href: 'https://cloud.redhat.com/rhel/patch' } };
    let advisoryName = 'ABCD';
    const expected = `/advisories/${advisoryName}`;
    let result = handlePatchLink('advisories', advisoryName, undefined, windowLike);
    let {
      props: { to, children },
    } = result;
    expect(to).toEqual(expected);
    expect(children).toEqual(advisoryName);
  });

  it('handlePatchLink: Get advisory link from patch with custom text', () => {
    const windowLike = { location: { href: 'https://cloud.redhat.com/rhel/patch' } };
    let advisoryName = 'ABCD';
    const expected = `/advisories/${advisoryName}`;
    let result = handlePatchLink('advisories', advisoryName, 'custom text', windowLike);
    let {
      props: { to, children },
    } = result;
    expect(to).toEqual(expected);
    expect(children).toEqual('custom text');
  });

  it('getLimitFromPageSize: Should get correct Limit', () => {
    let limit = Math.random();
    let result = getLimitFromPageSize(limit);
    expect(result).toEqual(limit);
  });

  it('getOffsetFromPageLimit: Should get correct offset', () => {
    let page = Math.random() * 10;
    let limit = Math.random() * 10;
    let result = getOffsetFromPageLimit(page, limit);
    expect(result).toEqual(page * limit - limit);
  });

  it('arrayFromObj: Should create correct array', () => {
    let items = { a: 'value1', b: false, c: 'value2' };
    let expected = ['value1', 'value2'];
    let result = arrayFromObj(items);
    expect(result).toEqual(expected);
  });

  it.each`
    issues | systems         | identifier                        | result
    ${['issue-1']} | ${['system-1']} | ${remediationIdentifiers.advisory} | ${{
  issues: [
    {
      id: 'patch-advisory:issue-1',
      description: 'issue-1',
    },
  ],
  systems: ['system-1'],
}}
    ${'issue-1'} | ${'system-1'} | ${remediationIdentifiers.package} | ${{
  issues: [
    {
      id: 'patch-package:issue-1',
      description: 'issue-1',
    },
  ],
  systems: ['system-1'],
}}
    ${[]}  | ${['system-1']} | ${remediationIdentifiers.package} | ${false}
  `(
    'remediationProvider: Should create correct remediation object for $issues $systems',
    ({ issues, systems, identifier, result }) => {
      expect(remediationProvider(issues, systems, identifier)).toEqual(result);
    },
  );

  it.each`
    category         | key               | result
    ${'public_date'} | ${'last7'}        | ${publicDateOptions[0]}
    ${'public_date'} | ${'random value'} | ${{ apiValue: 'random value' }}
    ${undefined}     | ${'last7'}        | ${{ apiValue: 'last7' }}
  `('getFilterValue: Should create object for $category', ({ category, key, result }) => {
    expect(getFilterValue(category, key)).toEqual(result);
  });

  it.each`
    parameters                               | shouldTranslate | result
    ${{ search: 'trolo' }}                   | ${true}         | ${'?search=trolo'}
    ${{ search: '' }}                        | ${true}         | ${'?'}
    ${{ filter: { advisory_type: 2 } }}      | ${false}        | ${'?filter%5Badvisory_type%5D=2'}
    ${{ filter: { advisory_type: [1, 2] } }} | ${true}         | ${'?filter%5Badvisory_type%5D=in%3A1%2C2'}
    ${{ filter: { severity: null } }}        | ${false}        | ${'?filter%5Bseverity%5D=null'}
    ${{ filter: { severity: [1, 2, null] } }} | ${false}      | ${'?filter%5Bseverity%5D=in%3A1%2C2%2Cnull'}
    ${{
  filter: { advisory_type: [1, 2] },
  param: 'text',
}} | ${true} | ${'?param=text&filter%5Badvisory_type%5D=in%3A1%2C2'}
  `(
    'encodeParams: Should encode parameters $parameters',
    ({ parameters, shouldTranslate, result }) => {
      expect(encodeParams(parameters, shouldTranslate)).toEqual(result);
    },
  );

  it.each`
    parameters                                           | result
    ${'search=trolo'}                                    | ${{ search: 'trolo' }}
    ${'filter%5Badvisory_type%5D=2'}                     | ${{ filter: { advisory_type: 2 } }}
    ${'param=text&filter%5Badvisory_type%5D=in%3A1%2C2'} | ${{ filter: { advisory_type: ['1', '2'] }, param: 'text' }}
    ${'filter%5Bseverity%5D=null'}                        | ${{ filter: { severity: null } }}
    ${'filter%5Bseverity%5D=in%3A1%2C2%2Cnull'}           | ${{ filter: { severity: ['1', '2', null] } }}
  `('decodeQueryparams: Should decodeQueryParams $parameters', ({ parameters, result }) => {
    expect(decodeQueryparams(parameters)).toEqual(result);
  });

  it.each`
    filters | search | result
    ${{ advisory_type_name: 'bugfix' }} | ${undefined} | ${[
  {
    category: 'Type',
    chips: [{ id: 'bugfix', name: 'Bugfix', value: 'bugfix' }],
    id: 'advisory_type_name',
  },
]}
    ${undefined} | ${'firefox'} | ${[
  {
    category: 'Search',
    chips: [{ name: 'firefox', value: 'firefox' }],
    id: 'search',
  },
]}
  `(
    'buildFilterChips: Should build correct filter chip, $filters, $search ',
    ({ filters, search, result }) => {
      expect(buildFilterChips(filters, search)).toEqual(result);
    },
  );

  it('buildActiveFilterConfig: should keep default filters visible while hiding reset at baseline', () => {
    expect(
      buildActiveFilterConfig(
        { systems_applicable: 'gt:0' },
        '',
        jest.fn(),
        jest.fn(),
        'Name',
        pageDefaultFilters.packages,
      ),
    ).toEqual({
      deleteTitle: 'Reset filters',
      filters: [
        {
          category: 'Status',
          chips: [{ id: 'gt:0', name: 'Systems with patches available', value: 'gt:0' }],
          id: 'systems_applicable',
        },
      ],
      onDelete: expect.any(Function),
      showDeleteButton: false,
      onDeleteGroup: expect.any(Function),
    });
  });

  it('buildActiveFilterConfig: should show reset when a default filter was cleared', () => {
    expect(
      buildActiveFilterConfig({}, '', jest.fn(), jest.fn(), 'Name', pageDefaultFilters.packages),
    ).toEqual({
      deleteTitle: 'Reset filters',
      filters: [],
      onDelete: expect.any(Function),
      showDeleteButton: true,
      onDeleteGroup: expect.any(Function),
    });
  });

  it('buildActiveFilterConfig: should show reset when current state differs from defaults', () => {
    expect(
      buildActiveFilterConfig(
        { systems_applicable: 'eq:0' },
        '',
        jest.fn(),
        jest.fn(),
        'Name',
        pageDefaultFilters.packages,
      ),
    ).toEqual({
      deleteTitle: 'Reset filters',
      filters: [
        {
          category: 'Status',
          chips: [{ id: 'eq:0', name: 'Systems up to date', value: 'eq:0' }],
          id: 'systems_applicable',
        },
      ],
      onDelete: expect.any(Function),
      showDeleteButton: true,
      onDeleteGroup: expect.any(Function),
    });
  });
  
  it('buildActiveFilterConfig: should show clear filters when a page has no defaults', () => {
    expect(
      buildActiveFilterConfig(
        { advisory_type_name: 'bugfix' },
        '',
        jest.fn(),
        jest.fn(),
        'Name',
        pageDefaultFilters.advisories,
      ),
    ).toEqual({
      deleteTitle: 'Clear filters',
      filters: [
        {
          category: 'Type',
          chips: [{ id: 'bugfix', name: 'Bugfix', value: 'bugfix' }],
          id: 'advisory_type_name',
        },
      ],
      onDelete: expect.any(Function),
      onDeleteGroup: expect.any(Function),
    });
  });

  it.each`
    filters                                                                                       | result
    ${{}}                                                                                         | ${false}
    ${{ hostGroupFilter: [], osFilter: {}, tagFilters: [] }}                                      | ${false}
    ${{ osFilter: { 'RHEL-8': { 'RHEL-8-8.8': true } } }}                                         | ${true}
    ${{ tagFilters: [{ category: 'env', values: [{ tagKey: 'stage', value: 'prod' }] }] }}      | ${true}
    ${{ workspaceFilter: { workspaces: [{ id: 'workspace-1', name: 'Workspace 1' }] } }}         | ${true}
  `('hasActiveInventoryFilters: should detect inventory filter activity', ({ filters, result }) => {
    expect(hasActiveInventoryFilters(filters)).toEqual(result);
  });

  it.each`
    oldParams            | newParams           | result
    ${{ param: 'Hey!' }} | ${{ param: 'Yo!' }} | ${{ param: 'Yo!' }}
    ${{ offset: 15 }}    | ${{ limit: 100 }}   | ${{ limit: 100, offset: 0 }}
    ${{ filter: { advisory_type: 2 } }} | ${{ filter: { public_date: 'last7' } }} | ${{
  filter: {
    advisory_type: 2,
    public_date: 'last7',
  },
  offset: 0,
}}
  `('changeListParams: Should return correct parameters', ({ oldParams, newParams, result }) => {
    expect(changeListParams(oldParams, newParams)).toEqual(result);
  });

  it.each`
    parameters                                  | result
    ${{ filter: { advisory_type: 2 } }}         | ${'?filter%5Badvisory_type%5D=2'}
    ${{ filter: { advisory_type: 1 }, id: 15 }} | ${'?filter%5Badvisory_type%5D=1'}
  `('encodeURLParams: Should return correct string for $parameters', ({ parameters, result }) => {
    expect(encodeURLParams(parameters)).toEqual(result);
  });

  it.each`
    parameters                                  | result
    ${{ filter: { advisory_type: 2 } }}         | ${'?filter%5Badvisory_type%5D=2'}
    ${{ filter: { advisory_type: 1 }, id: 15 }} | ${'?id=15&filter%5Badvisory_type%5D=1'}
  `('encodeApiParams: Should return correct string for $parameters', ({ parameters, result }) => {
    expect(encodeApiParams(parameters)).toEqual(result);
  });

  it.each`
    selectedItems                  | currentItems                 | result
    ${{ id: 'a', selected: true }} | ${{ c: true, d: false }}     | ${{ a: true, c: true }}
    ${{ id: 'a', selected: true }} | ${{ c: undefined, d: true }} | ${{ a: true, d: true }}
    ${{ id: 'a', selected: true }} | ${{ c: '', d: true }}        | ${{ a: true, d: true }}
  `(
    'getNewSelectedItems: Should return new set of selected items',
    ({ selectedItems, currentItems, result }) => {
      expect(getNewSelectedItems(selectedItems, currentItems)).toEqual(result);
    },
  );

  it('Should return "false" when there is no issues available', () => {
    const resultWhenParams = transformPairs({ data: {} });
    expect(resultWhenParams).toEqual({ issues: [] });

    const resultWhenNoParams = transformPairs();
    expect(resultWhenNoParams).toEqual({ issues: [] });
  });
  it('Should return transformed issues', () => {
    const resultWhenParams = transformPairs(
      {
        data: {
          testAdvisory1: ['test-system-1'],
          testAdvisory2: ['test-system-2'],
        },
      },
      'test-identifier',
    );
    expect(resultWhenParams).toEqual({
      issues: [
        {
          description: 'testAdvisory1',
          id: 'test-identifier:testAdvisory1',
          systems: ['test-system-1'],
        },
        {
          description: 'testAdvisory2',
          id: 'test-identifier:testAdvisory2',
          systems: ['test-system-2'],
        },
      ],
    });
  });
});

describe('Test global filters', () => {
  it.each`
    tags | workloads | result
    ${[]} | ${{ 'Ansible Automation Platform': { isSelected: true } }} | ${{
  selectedTags: [],
  systemProfile: { ansible: { controller_version: 'not_nil' } },
}}
    ${[]} | ${{ 'Microsoft SQL': { isSelected: true } }} | ${{
  selectedTags: [],
  systemProfile: { mssql: { version: 'not_nil' } },
}}
    ${[]} | ${{ SAP: { isSelected: true } }} | ${{
  selectedTags: [],
  systemProfile: { sap_system: true },
}}
    ${[]} | ${{ SAP: { isSelected: true } }} | ${{
  selectedTags: [],
  systemProfile: { sap_system: true },
}}
    ${[]} | ${{
  SAP: { isSelected: true },
  'Microsoft SQL': { isSelected: true },
}} | ${{
  selectedTags: [],
  systemProfile: { sap_system: true, mssql: { version: 'not_nil' } },
}}
    ${['null/key.BnZPeP=tag.MNGmxQ']} | ${{ SAP: { isSelected: true } }} | ${{
  selectedTags: ['tags=null%2Fkey.BnZPeP%3Dtag.MNGmxQ'],
  systemProfile: { sap_system: true },
}}
  `(
    'mapGlobalFilters: Should build correct global filters, $tags, $workloads ',
    ({ tags, workloads, result }) => {
      expect(mapGlobalFilters(tags, workloads)).toEqual(result);
    },
  );
});
/* eslint-enable */

describe('persistantParams', () => {
  it('should translate descoded desc group sort parameter correctly', () => {
    expect(persistantParams({}, { sort: '-groups' })).toEqual({
      page: 1,
      perPage: 20,
      sortBy: {
        key: 'group_name',
        direction: 'desc',
      },
    });
  });

  it('should translate descoded asc group sort parameter correctly', () => {
    expect(persistantParams({}, { sort: 'groups' })).toEqual({
      page: 1,
      perPage: 20,
      sortBy: {
        key: 'group_name',
        direction: 'asc',
      },
    });
  });

  it('should translate other descoded desc sort parameter correctly', () => {
    expect(persistantParams({}, { sort: '-abc' })).toEqual({
      page: 1,
      perPage: 20,
      sortBy: {
        key: 'abc',
        direction: 'desc',
      },
    });
  });

  it('should translate other descoded asc sort parameter correctly', () => {
    expect(persistantParams({}, { sort: 'abc' })).toEqual({
      page: 1,
      perPage: 20,
      sortBy: {
        key: 'abc',
        direction: 'asc',
      },
    });
  });
});

describe('buildApiFilters', () => {
  const patchFilters = {
    patchFilter: 'value',
  };

  it('combines patch and inventory filters into API params', () => {
    const inventoryFilters = {
      inventoryFilter: 'inventoryValue',
    };
    expect(buildApiFilters(patchFilters, inventoryFilters)).toEqual({
      ...patchFilters,
    });
  });

  it('adds a group_name filter when the inventory is filtered by a hostGroup', () => {
    const hostGroupFilter = ['groupFilterValue'];
    const inventoryFilters = {
      hostGroupFilter,
    };
    expect(buildApiFilters(patchFilters, inventoryFilters).group_name).toEqual(hostGroupFilter);
  });

  it('adds a os filter when the inventory is filtered by OS', () => {
    const osFilter = {
      'RHEL-8': {
        'RHEL-8-8.8': true,
        'RHEL-8-8.9': true,
      },
    };
    const inventoryFilters = {
      osFilter,
    };
    expect(buildApiFilters(patchFilters, inventoryFilters).os).toEqual('RHEL 8.8,RHEL 8.9');
  });
});

describe('wrappableEVRA', () => {
  it.each`
    evra                           | description
    ${'1:2.3.4-5.el8.x86_64'}      | ${'full EVRA with epoch'}
    ${'2.3.4-5.el8.x86_64'}        | ${'EVRA without epoch'}
    ${'0:1.0-1.el9.noarch'}        | ${'EVRA with epoch 0'}
    ${'10:3.14.159-2.el8.aarch64'} | ${'EVRA with multi-digit epoch'}
    ${'1.2.3-4.5.6.el8.x86_64'}    | ${'EVRA with complex version and release'}
    ${''}                          | ${'empty string'}
    ${'1.0'}                       | ${'minimal version only'}
    ${'1.0-1'}                     | ${'version and release without architecture'}
    ${'2024.1'}                    | ${'unconventional versioning'}
    ${'1.0-1.fc40'}                | ${'release without architecture'}
  `('should render wrappable EVRA for $description', ({ evra }) => {
    const { container } = render(wrappableEVRA(evra));
    expect(container).toMatchSnapshot();
  });

  it('should insert zero-width spaces at correct positions for full EVRA', () => {
    const { container } = render(wrappableEVRA('1:2.3.4-5.el8.x86_64'));
    const span = container.querySelector('span');
    expect(span).not.toBeNull();
    expect(span.style.overflowWrap).toBe('anywhere');
    expect(span.textContent).toEqual('1:\u200B2.3.4\u200B-5.el8\u200B.x86_64');
  });

  it('should handle EVRA without epoch correctly', () => {
    const { container } = render(wrappableEVRA('2.3.4-5.el8.x86_64'));
    const span = container.querySelector('span');
    expect(span.textContent).toEqual('2.3.4\u200B-5.el8\u200B.x86_64');
  });

  it('should handle empty string with empty element', () => {
    const { container } = render(wrappableEVRA(''));
    const span = container.querySelector('span');
    expect(span).not.toBeNull();
    expect(span.textContent).toEqual('\u200B');
  });

  it('should use default empty string when no parameter provided', () => {
    const { container } = render(wrappableEVRA());
    const span = container.querySelector('span');
    expect(span).not.toBeNull();
    expect(span.textContent).toEqual('\u200B');
  });

  it('should handle version only (no release or architecture)', () => {
    const { container } = render(wrappableEVRA('1.0'));
    const span = container.querySelector('span');
    expect(span.textContent).toEqual('1.0\u200B');
  });

  it('should handle unconventional versioning schemes', () => {
    const { container } = render(wrappableEVRA('2024.1-1.el8.x86_64'));
    const span = container.querySelector('span');
    expect(span.textContent).toEqual('2024.1\u200B-1.el8\u200B.x86_64');
  });
});
