import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { preloadModule } from '@scalprum/core';
import AdvisorySystems from './AdvisorySystemsView.tsx';

const mockAddNotification = jest.fn();
const mockWizardProps = {};
const mockExportAdvisorySystemsCSV = jest.fn(() => Promise.resolve('csv-data'));
const mockExportAdvisorySystemsJSON = jest.fn(() => Promise.resolve('{"id":"system-1"}'));
const mockDownloadFile = jest.fn();

jest.mock('@scalprum/core', () => ({
  ...jest.requireActual('@scalprum/core'),
  preloadModule: jest.fn(() => Promise.resolve()),
}));

jest.mock('@redhat-cloud-services/frontend-components-notifications', () => ({
  useAddNotification: () => mockAddNotification,
}));

jest.mock('../Remediation/RemediationWizard', () => ({
  __esModule: true,
  default: (props) => {
    mockWizardProps.current = props;
    return <div data-testid='remediation-wizard-mock'>Remediation wizard</div>;
  },
}));

jest.mock('@redhat-cloud-services/frontend-components-utilities/helpers', () => ({
  ...jest.requireActual('@redhat-cloud-services/frontend-components-utilities/helpers'),
  downloadFile: (...args) => mockDownloadFile(...args),
}));

jest.mock('../../Utilities/api/api', () => ({
  ...jest.requireActual('../../Utilities/api/api'),
  fetchApplicableSystemAdvisoriesApi: jest.fn(() =>
    Promise.resolve({
      data: [{ id: 'RHBA-2020:4282' }],
      meta: { total_items: 1 },
    }),
  ),
  exportAdvisorySystemsCSV: (...args) => mockExportAdvisorySystemsCSV(...args),
  exportAdvisorySystemsJSON: (...args) => mockExportAdvisorySystemsJSON(...args),
}));

jest.mock('@redhat-cloud-services/frontend-components/AsyncComponent', () => ({
  __esModule: true,
  default: ({ bulkActions, rowActions, exportConfig }) => {
    const action = bulkActions?.[0];
    const rowAction = rowActions?.[0];
    const helpers = {
      invalidateQuery: async () => undefined,
      clearSelection: () => undefined,
    };
    const applicableSystem = { id: 'system-applicable', attributes: { status: 'Applicable' } };
    const installableSystem = { id: 'system-installable', attributes: { status: 'Installable' } };
    const exportState = {
      filters: {
        hostname_or_id: 'edge',
        operating_system: ['RHEL8.2'],
        tags: ['insights/env=prod'],
        status: ['Installable'],
      },
      columns: [],
      sortBy: 'display_name',
      direction: 'desc',
      selectedItems: [],
      total: 2,
    };
    const isExportDisabled = (state) =>
      typeof exportConfig?.isDisabled === 'function'
        ? exportConfig.isDisabled(state)
        : exportConfig?.isDisabled;

    return (
      <div>
        <span data-testid='plan-remediation-label'>{action?.label}</span>
        <span data-testid='disabled-empty'>{String(action?.isDisabled?.([]))}</span>
        <span data-testid='disabled-selected'>
          {String(action?.isDisabled?.([{ id: 'system-1' }]))}
        </span>
        <span data-testid='tooltip-empty'>{String(action?.tooltip?.([]) ?? '')}</span>
        <span data-testid='tooltip-selected'>
          {String(action?.tooltip?.([{ id: 'system-1' }]) ?? '')}
        </span>
        <span data-testid='row-disabled-applicable'>
          {String(rowAction?.isDisabled?.([applicableSystem]))}
        </span>
        <span data-testid='row-disabled-installable'>
          {String(rowAction?.isDisabled?.([installableSystem]))}
        </span>
        <button type='button' onClick={() => action?.onAction([{ id: 'system-1' }], helpers)}>
          Open plan remediation
        </button>
        <button type='button' onClick={() => rowAction?.onAction([installableSystem], helpers)}>
          Apply all applicable advisories
        </button>
        <span data-testid='export-disabled-empty'>
          {String(isExportDisabled({ ...exportState, total: 0 }))}
        </span>
        <span data-testid='export-disabled-rows'>{String(isExportDisabled(exportState))}</span>
        <button type='button' onClick={() => exportConfig?.onExport?.('csv', exportState)}>
          Export CSV
        </button>
        <button type='button' onClick={() => exportConfig?.onExport?.('json', exportState)}>
          Export JSON
        </button>
      </div>
    );
  },
}));

describe('AdvisorySystems SystemsView remediation', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    mockAddNotification.mockClear();
    mockExportAdvisorySystemsCSV.mockClear();
    mockExportAdvisorySystemsJSON.mockClear();
    mockDownloadFile.mockClear();
    mockWizardProps.current = undefined;
    preloadModule.mockClear();
  });

  it('preloads the remediation wizard with the table', () => {
    render(<AdvisorySystems advisoryName='RHSA-2020:2755' />);

    expect(preloadModule).toHaveBeenCalledWith('remediations', './RemediationWizard');
  });

  it('disables Plan remediation until a system is selected', () => {
    render(<AdvisorySystems advisoryName='RHSA-2020:2755' />);

    expect(screen.getByTestId('plan-remediation-label')).toHaveTextContent('Plan remediation');
    expect(screen.getByTestId('disabled-empty')).toHaveTextContent('true');
    expect(screen.getByTestId('disabled-selected')).toHaveTextContent('false');
    expect(screen.getByTestId('tooltip-empty')).toHaveTextContent(
      'Select one or more items from the table below.',
    );
    expect(screen.getByTestId('tooltip-selected')).toHaveTextContent('');
    expect(screen.queryByTestId('remediation-wizard-mock')).not.toBeInTheDocument();
  });

  it('opens the remediation wizard for the advisory and selected systems', async () => {
    render(<AdvisorySystems advisoryName='RHSA-2020:2755' />);

    await user.click(screen.getByRole('button', { name: 'Open plan remediation' }));

    expect(screen.getByTestId('remediation-wizard-mock')).toBeVisible();
    expect(mockWizardProps.current?.data).toEqual(
      expect.objectContaining({
        issues: [
          {
            id: 'patch-advisory:RHSA-2020:2755',
            description: 'RHSA-2020:2755',
          },
        ],
        systems: ['system-1'],
      }),
    );
    expect(mockWizardProps.current?.setRemediationOpen).toEqual(expect.any(Function));
  });

  it('disables Apply all applicable advisories when the system status is Applicable', () => {
    render(<AdvisorySystems advisoryName='RHSA-2020:2755' />);

    expect(screen.getByRole('button', { name: 'Apply all applicable advisories' })).toBeVisible();
    expect(screen.getByTestId('row-disabled-applicable')).toHaveTextContent('true');
    expect(screen.getByTestId('row-disabled-installable')).toHaveTextContent('false');
  });

  it('opens the remediation wizard with the system installable advisories', async () => {
    render(<AdvisorySystems advisoryName='RHSA-2020:2755' />);

    await user.click(screen.getByRole('button', { name: 'Apply all applicable advisories' }));

    await waitFor(() => {
      expect(screen.getByTestId('remediation-wizard-mock')).toBeVisible();
    });
    expect(mockWizardProps.current?.data).toEqual({
      issues: [
        {
          id: 'patch-advisory:RHBA-2020:4282',
          description: 'RHBA-2020:4282',
        },
      ],
      systems: ['system-installable'],
    });
  });

  it('shows a notification after a remediation is created', async () => {
    render(<AdvisorySystems advisoryName='RHSA-2020:2755' />);

    await user.click(screen.getByRole('button', { name: 'Open plan remediation' }));

    const notification = { title: 'Remediation created', variant: 'success' };
    mockWizardProps.current.data.onRemediationCreated({
      getNotification: () => notification,
    });

    expect(mockAddNotification).toHaveBeenCalledWith(notification);
  });

  it('disables export when no systems match and downloads the filtered set', async () => {
    render(<AdvisorySystems advisoryName='RHSA-2020:2755' />);

    expect(screen.getByTestId('export-disabled-empty')).toHaveTextContent('true');
    expect(screen.getByTestId('export-disabled-rows')).toHaveTextContent('false');

    await user.click(screen.getByRole('button', { name: 'Export CSV' }));

    expect(mockExportAdvisorySystemsCSV).toHaveBeenCalledWith(
      {
        search: 'edge',
        selectedTags: ['tags=insights%2Fenv%3Dprod'],
        filter: {
          os: 'RHEL 8.2',
          status: ['Installable'],
        },
        sort: '-display_name',
      },
      'RHSA-2020:2755',
    );
    expect(mockDownloadFile).toHaveBeenCalledWith(
      'csv-data',
      expect.stringMatching(/^RHSA-2020:2755-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-utc$/),
      'csv',
    );
    expect(mockAddNotification).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Export JSON' }));

    expect(mockExportAdvisorySystemsJSON).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'edge',
        sort: '-display_name',
      }),
      'RHSA-2020:2755',
    );
    expect(mockDownloadFile).toHaveBeenCalledWith(
      '{"id":"system-1"}',
      expect.stringMatching(/^RHSA-2020:2755-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}-utc$/),
      'json',
    );
  });
});
