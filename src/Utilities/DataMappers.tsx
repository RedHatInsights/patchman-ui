import { processDate } from '@redhat-cloud-services/frontend-components-utilities/helpers';
import { flatMap } from 'lodash';
import React, { JSX } from 'react';
import messages from '../Messages';
import AdvisoryType from '../PresentationalComponents/AdvisoryType/AdvisoryType';
import { DescriptionWithLink } from '../PresentationalComponents/Snippets/DescriptionWithLink';
import {
  EmptyAdvisoryList,
  EmptyCvesList,
  EmptyPackagesList,
} from '../PresentationalComponents/Snippets/EmptyStates';
import { SystemUpToDate } from '../PresentationalComponents/Snippets/SystemUpToDate';
import { entityTypes, SelectedRows, Set, Severity } from './constants';
import {
  createUpgradableColumn,
  getSeverityByCveImpact,
  handleLongSynopsis,
  handlePatchLink,
  wrappableEVRA,
} from './Helpers';
import { intl } from './IntlProvider';
import AdvisorySeverity from '../PresentationalComponents/AdvisorySeverity/AdvisorySeverity';
import { CveItem } from './api/vulnerabilityApi';
import {
  AdvisoryItem,
  AdvisorySystemAttributes,
  ListMeta,
  PackageItem,
  PackageSystemItem,
  ResponseItem,
  SystemAdvisoryItem,
  SystemAttributes,
  SystemPackageItem,
} from './api/patchApiTypes';

export interface TCells<T = never> {
  cells: Array<{
    title: JSX.Element | number | string;
    value?: T;
    props?: Record<string, unknown>;
  }>;
}

export interface TRow<T = never> extends TCells<T> {
  id: string;
  key: string;
  isOpen?: boolean;
  selected?: boolean;
}

// every second row in expandable table; shown when the first row is expanded
export interface TExpandableRow extends TCells {
  parent: number;
  isExpandedRow: boolean;
}

export interface TEmptyRow extends TCells {
  heightAuto: boolean;
}

export type AdvisoriesRows = Array<TRow | TExpandableRow> | [TEmptyRow];

export const createAdvisoriesRows = (
  rows: AdvisoryItem[],
  expandedRows: Set,
  selectedRows: SelectedRows,
): AdvisoriesRows => {
  if (rows.length !== 0) {
    return flatMap(rows, (row, index) => [
      {
        id: row.id,
        key: row.id,
        isOpen: expandedRows[row.id] === true,
        selected: selectedRows[row.id] !== undefined,
        cells: [
          {
            title: handlePatchLink(entityTypes.advisories, row.id),
          },
          {
            title: handleLongSynopsis(row.attributes.synopsis),
          },
          {
            title: <AdvisoryType type={row.attributes.advisory_type_name} />,
          },
          {
            title: <AdvisorySeverity severity={row.attributes.severity} />,
          },
          {
            title: handlePatchLink(
              entityTypes.advisories,
              row.id,
              row.attributes.applicable_systems,
            ),
          },
          {
            title:
              (row.attributes.reboot_required &&
                intl.formatMessage(messages.labelsRebootRequired)) ||
              intl.formatMessage(messages.labelsRebootNotRequired),
          },
          {
            title: row.attributes.public_date
              ? processDate(row.attributes.public_date)
              : 'Not Available',
          },
        ],
      },
      {
        cells: [
          {
            title: <DescriptionWithLink row={row} />,
          },
        ],
        parent: index * 2,
        isExpandedRow: true,
      },
    ]);
  } else {
    return [
      {
        heightAuto: true,
        cells: [
          {
            props: { colSpan: 7 },
            title: <EmptyAdvisoryList />,
          },
        ],
      },
    ];
  }
};

export const createSystemAdvisoriesRows = (
  rows: SystemAdvisoryItem[],
  expandedRows: Set,
  selectedRows: SelectedRows,
  metadata: ListMeta,
): AdvisoriesRows => {
  if (rows.length !== 0) {
    return flatMap(rows, (row, index) => [
      {
        id: row.id,
        key: row.id,
        isOpen: expandedRows[row.id] === true,
        selected: selectedRows[row.id] !== undefined,
        disableSelection: row.attributes.status !== 'Installable',
        cells: [
          {
            title: handlePatchLink(entityTypes.advisories, row.id),
          },
          {
            title: handleLongSynopsis(row.attributes.synopsis),
          },
          {
            title: row.attributes.status,
          },
          {
            title: <AdvisoryType type={row.attributes.advisory_type_name} />,
          },
          {
            title: <AdvisorySeverity severity={row.attributes?.severity} />,
          },
          {
            title:
              (row.attributes.reboot_required &&
                intl.formatMessage(messages.labelsRebootRequired)) ||
              intl.formatMessage(messages.labelsRebootNotRequired),
          },
          // @ts-expect-error TODO: `processDate` does not accept `null` as input
          { title: processDate(row.attributes.public_date) },
        ],
      },
      {
        cells: [
          {
            title: <DescriptionWithLink row={row} />,
          },
        ],
        parent: index * 2,
        isExpandedRow: true,
      },
    ]);
  } else {
    return [
      {
        heightAuto: true,
        cells: [
          {
            props: { colSpan: 7 },
            title: (!metadata.search &&
              metadata.filter &&
              Object.keys(metadata.filter).length === 0 && <SystemUpToDate />) || (
              <EmptyAdvisoryList />
            ),
          },
        ],
      },
    ];
  }
};

export interface SystemOS {
  osName: string;
  rhsm: string;
}

export type SystemItemFlat = Omit<ResponseItem<never>, 'attributes'> & SystemAttributes;
type SystemsRow = SystemItemFlat & {
  key: string;
  applicable_advisories: number[];
  operating_system: SystemOS;
  selected: boolean;
  updated: string | null;
};
export type SystemsRows = SystemsRow[];

export const createSystemsRows = (
  rows: SystemItemFlat[] | SystemsRows,
  selectedRows: SelectedRows = {},
): SystemsRows => {
  const data = rows.map((row: SystemItemFlat | SystemsRow) => {
    const {
      id,
      rhba_count: rhba,
      rhsa_count: rhsa,
      rhea_count: rhea,
      other_count: other,
      os,
      rhsm,
      last_upload: lastUpload,
    } = row;
    return {
      ...row,
      key: Math.random().toString() + id,
      applicable_advisories: [rhea || 0, rhba || 0, rhsa || 0, other || 0],
      operating_system: {
        osName: os || 'N/A',
        rhsm,
      },
      selected: selectedRows[id] !== undefined,
      updated: lastUpload,
    };
  });
  return data || [];
};

type PackageSystemsRow = Omit<PackageSystemItem, 'os'> & {
  key: string;
  disableSelection: boolean;
  selected: boolean;
  os: SystemOS;
};
export type PackageSytemsRows = PackageSystemsRow[];

export const createPackageSystemsRows = (
  rows: PackageSystemItem[] | PackageSytemsRows,
  selectedRows: SelectedRows = {},
): PackageSytemsRows => {
  const data = rows.map((row) => {
    const { id, installed_evra, available_evra, updatable, os, rhsm } = row;
    return {
      ...row,
      key: Math.random().toString() + id,
      available_evra: updatable ? available_evra : installed_evra,
      disableSelection: !updatable,
      selected: selectedRows[id] !== undefined,
      os: {
        osName: os?.osName || os || 'N/A',
        rhsm: rhsm,
      },
    };
  });
  return data || [];
};

export type AdvisorySystemItemFlat = ResponseItem<never> & AdvisorySystemAttributes;
type AdvisorySystemsRow = Omit<AdvisorySystemItemFlat, 'os'> & {
  key: string;
  os: SystemOS;
  selected: boolean;
  updated: string | null;
  disableSelection: boolean;
};
export type AdvisorySystemsRows = AdvisorySystemsRow[];

export const createAdvisorySystemsRows = (
  rows: AdvisorySystemItemFlat[] | AdvisorySystemsRows,
  selectedRows: SelectedRows = {},
): AdvisorySystemsRows => {
  const data = rows.map((row) => {
    const { id, os, rhsm, last_upload: lastUpload, status } = row;
    return {
      ...row,
      key: Math.random().toString() + id,
      os: {
        osName: os.osName || os || 'N/A',
        rhsm,
      },
      selected: selectedRows[id] !== undefined,
      updated: lastUpload,
      disableSelection: status !== 'Installable',
    };
  });
  return data || [];
};

export type SystemPackagesRows = TRow[] | [TEmptyRow];

export const createSystemPackagesRows = (
  rows: SystemPackageItem[],
  selectedRows: SelectedRows = {},
): SystemPackagesRows => {
  if (rows && rows.length !== 0) {
    return rows.map((pkg) => {
      const pkgNEVRA = `${pkg.name}-${pkg.evra}`;
      const pkgUpdates = pkg.updates || [];
      const latestApplicable = pkgUpdates[pkgUpdates.length - 1];
      const latestInstallable = pkgUpdates
        .filter((version) => version.status === 'Installable')
        .pop();

      return {
        id: pkgNEVRA,
        key: pkgNEVRA,
        selected: selectedRows[pkgNEVRA] !== undefined,
        disableSelection: !pkg.updatable,
        cells: [
          { title: handlePatchLink(entityTypes.packages, pkg.name) },
          { title: wrappableEVRA(pkg.evra) },
          { title: wrappableEVRA(latestInstallable?.evra ?? pkg.evra) },
          { title: wrappableEVRA(latestApplicable?.evra ?? pkg.evra) },
          { title: createUpgradableColumn(pkg.update_status) },
          { title: pkg.summary },
        ],
      };
    });
  } else {
    return [
      {
        heightAuto: true,
        cells: [
          {
            props: { colSpan: 7 },
            title: <EmptyPackagesList />,
          },
        ],
      },
    ];
  }
};

export type PackagesRows = TRow[] | [TEmptyRow];

export const createPackagesRows = (rows: PackageItem[]): PackagesRows => {
  if (rows && rows.length !== 0) {
    return rows.map((pkg) => ({
      id: pkg.name,
      key: pkg.name,
      cells: [
        { title: handlePatchLink(entityTypes.packages, pkg.name) },
        { title: pkg.systems_installed },
        { title: pkg.systems_applicable },
        { title: pkg.systems_installable },
        { title: pkg.summary },
      ],
    }));
  } else {
    return [
      {
        heightAuto: true,
        cells: [
          {
            props: { colSpan: 7 },
            title: <EmptyPackagesList />,
          },
        ],
      },
    ];
  }
};

export type CvesRows = TRow<Severity>[] | TEmptyRow[];

export const createCvesRows = (rows: CveItem[]): CvesRows => {
  if (rows.length === 0) {
    return [
      {
        heightAuto: true,
        cells: [
          {
            props: { colSpan: 4 },
            title: <EmptyCvesList />,
          },
        ],
      },
    ];
  }

  return rows.map((cve) => {
    const { attributes, id } = cve;
    const severity = getSeverityByCveImpact(attributes.impact);

    return {
      id,
      key: id,
      cells: [
        {
          title: (
            <a href={`${document.baseURI}insights/vulnerability/cves/${attributes.synopsis}`}>
              {attributes.synopsis}
            </a>
          ),
        },
        {
          title: <AdvisorySeverity severity={severity} />,
          value: severity,
        },
        { title: parseFloat(attributes.cvss_score).toFixed(1) },
      ],
    };
  });
};
