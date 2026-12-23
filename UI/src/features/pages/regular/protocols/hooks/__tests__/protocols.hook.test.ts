import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import {
  useProtocols,
  filterAndSortProtocols,
  ProtocolListItem,
} from '../protocols.hook';
import * as api from '../../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { ProtocolItem } from '../../../../../../api/soroban-security-portal/models/protocol';
import { CompanyItem } from '../../../../../../api/soroban-security-portal/models/company';
import { Report } from '../../../../../../api/soroban-security-portal/models/report';
import { Vulnerability } from '../../../../../../api/soroban-security-portal/models/vulnerability';

vi.mock('../../../../../../api/soroban-security-portal/soroban-security-portal-api', () => ({
  getProtocolListDataCall: vi.fn(),
  getCompanyListDataCall: vi.fn(),
  getReportsCall: vi.fn(),
  getAllVulnerabilitiesCall: vi.fn(),
}));

const protocol = (id: number, name: string, companyId?: number): ProtocolItem =>
  ({ id, name, companyId } as ProtocolItem);
const company = (id: number, name: string): CompanyItem => ({ id, name } as CompanyItem);
const report = (id: number, protocolId?: number, protocolName?: string): Report =>
  ({ id, protocolId, protocolName } as Report);
const vulnerability = (id: number, protocolId?: number, protocolName?: string): Vulnerability =>
  ({ id, protocolId, protocolName } as Vulnerability);

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const item = (
  id: number,
  name: string,
  companyName: string,
  companyId: number,
  reportsCount: number,
  vulnerabilitiesCount: number,
): ProtocolListItem => ({
  protocol: protocol(id, name, companyId),
  companyName,
  reportsCount,
  vulnerabilitiesCount,
});

describe('useProtocols', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.getProtocolListDataCall).mockResolvedValue([]);
    vi.mocked(api.getCompanyListDataCall).mockResolvedValue([]);
    vi.mocked(api.getReportsCall).mockResolvedValue([]);
    vi.mocked(api.getAllVulnerabilitiesCall).mockResolvedValue([]);
  });

  it('counts reports and findings by protocol id and by protocol name', async () => {
    vi.mocked(api.getProtocolListDataCall).mockResolvedValue([
      protocol(1, 'Alpha', 10),
      protocol(2, 'Beta', 10),
    ]);
    vi.mocked(api.getCompanyListDataCall).mockResolvedValue([company(10, 'Acme')]);
    vi.mocked(api.getReportsCall).mockResolvedValue([
      report(1, 1),
      report(2, 1),
      report(3, undefined, 'Beta'),
    ]);
    vi.mocked(api.getAllVulnerabilitiesCall).mockResolvedValue([
      vulnerability(1, 1),
      vulnerability(2, undefined, 'beta'),
      vulnerability(3, undefined, 'beta'),
      vulnerability(4, undefined, 'Unknown'),
    ]);

    const { result } = renderHook(() => useProtocols());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.items).toEqual([
      {
        protocol: protocol(1, 'Alpha', 10),
        companyName: 'Acme',
        reportsCount: 2,
        vulnerabilitiesCount: 1,
      },
      {
        protocol: protocol(2, 'Beta', 10),
        companyName: 'Acme',
        reportsCount: 1,
        vulnerabilitiesCount: 2,
      },
    ]);
  });

  it('shows protocols before the counts finish loading', async () => {
    const findings = deferred<Vulnerability[]>();
    vi.mocked(api.getProtocolListDataCall).mockResolvedValue([protocol(1, 'Alpha', 10)]);
    vi.mocked(api.getCompanyListDataCall).mockResolvedValue([company(10, 'Acme')]);
    vi.mocked(api.getReportsCall).mockReturnValue(findings.promise as unknown as Promise<Report[]>);

    const { result } = renderHook(() => useProtocols());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeNull();
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].reportsCount).toBe(0);
  });

  it('keeps the protocols when a count request fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(api.getProtocolListDataCall).mockResolvedValue([protocol(1, 'Alpha', 10)]);
    vi.mocked(api.getCompanyListDataCall).mockResolvedValue([company(10, 'Acme')]);
    vi.mocked(api.getReportsCall).mockRejectedValue(new Error('reports failed'));
    vi.mocked(api.getAllVulnerabilitiesCall).mockRejectedValue(new Error('findings failed'));

    const { result } = renderHook(() => useProtocols());

    await waitFor(() => {
      expect(api.getAllVulnerabilitiesCall).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBeNull();
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].reportsCount).toBe(0);
    expect(result.current.items[0].vulnerabilitiesCount).toBe(0);
    consoleError.mockRestore();
  });
});

describe('filterAndSortProtocols', () => {
  const items: ProtocolListItem[] = [
    item(1, 'Charlie', 'Gamma Labs', 3, 5, 1),
    item(2, 'Alpha', 'Beta Corp', 2, 2, 9),
    item(3, 'Bravo', 'Alpha Inc', 1, 8, 4),
  ];

  it('searches by protocol name and company name, ignoring case', () => {
    expect(filterAndSortProtocols(items, 'alph', null, 'name', 'asc').map((i) => i.protocol.id)).toEqual([
      2, 3,
    ]);
    expect(filterAndSortProtocols(items, '  gamma ', null, 'name', 'asc').map((i) => i.protocol.id)).toEqual([
      1,
    ]);
    expect(filterAndSortProtocols(items, '', 2, 'name', 'asc').map((i) => i.protocol.id)).toEqual([2]);
  });

  it('sorts by name, reports and findings in both directions', () => {
    expect(filterAndSortProtocols(items, '', null, 'name', 'asc').map((i) => i.protocol.id)).toEqual([
      2, 3, 1,
    ]);
    expect(filterAndSortProtocols(items, '', null, 'name', 'desc').map((i) => i.protocol.id)).toEqual([
      1, 3, 2,
    ]);
    expect(filterAndSortProtocols(items, '', null, 'reports', 'asc').map((i) => i.protocol.id)).toEqual([
      2, 1, 3,
    ]);
    expect(filterAndSortProtocols(items, '', null, 'reports', 'desc').map((i) => i.protocol.id)).toEqual([
      3, 1, 2,
    ]);
    expect(filterAndSortProtocols(items, '', null, 'findings', 'asc').map((i) => i.protocol.id)).toEqual([
      1, 3, 2,
    ]);
    expect(filterAndSortProtocols(items, '', null, 'findings', 'desc').map((i) => i.protocol.id)).toEqual([
      2, 3, 1,
    ]);
  });
});
