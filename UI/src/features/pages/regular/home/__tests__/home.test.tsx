import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderWithRoute, screen, userEvent, waitFor, within } from '../../../../../__tests__/test-utils';
import * as api from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { Home } from '../home';
import { VulnerabilityPieChart } from '../vulnerability-pie-chart';

vi.mock('react-ga4', () => ({ default: { send: vi.fn(), event: vi.fn() } }));
vi.mock('../../../../../api/soroban-security-portal/soroban-security-portal-api');
vi.mock('../galaxy-canvas', () => ({ GalaxyCanvas: () => null }));
const PieChart = vi.hoisted(() => vi.fn((_props: any) => null));
vi.mock('@mui/x-charts/PieChart', () => ({ PieChart }));
vi.mock('../roles-info', () => ({ RolesInfo: () => null }));

const finding = (id: number, reportId: number, date: string, severity = 'High') =>
  ({ id, reportId, date, severity, title: `Finding ${id}`, protocolName: 'Example Swap' }) as any;

const FINDINGS = [
  finding(1, 1, '2025-06-01T00:00:00Z'),
  finding(2, 1, '2025-06-01T00:00:00Z', 'critical'),
  finding(3, 1, '2025-06-01T00:00:00Z'),
  finding(4, 2, '2025-05-01T00:00:00Z'),
  finding(5, 2, '2025-05-02T00:00:00Z'),
  finding(6, 3, '2025-04-01T00:00:00Z'),
  finding(7, 4, '2025-03-01T00:00:00Z'),
];

const REPORTS = Array.from({ length: 7 }, (_, i) =>
  ({ id: i + 1, name: `Audit ${i + 1}`, auditorName: 'Auditor A', date: '2025-06-15T12:00:00Z' })) as any[];

const links = (region: HTMLElement) => within(region).getAllByRole('link').map(a => a.getAttribute('href'));
const list = (name: string) => screen.findByRole('region', { name });

beforeEach(() => {
  PieChart.mockClear();
  vi.mocked(api.getVulnerabilitiesStatistics).mockReset().mockResolvedValue({
    total: 15, bySeverity: { critical: 1, high: 2, medium: 3, low: 4, note: 5 }, byTag: { reentrancy: 4 }, byCategory: { Valid: 15 },
  });
  vi.mocked(api.getVulnerabilitiesCall).mockReset().mockResolvedValue(FINDINGS);
  vi.mocked(api.getReportsCall).mockReset().mockResolvedValue(REPORTS);
});

describe('Home', () => {
  it('links each severity total to its findings', async () => {
    renderWithRoute(<Home />, '/');
    const totals = await screen.findByRole('navigation', { name: 'Findings by severity' });
    expect(within(totals).getAllByRole('link').map(a => a.textContent)).toEqual(['1Critical', '2High', '3Medium', '4Low', '5Note']);
    expect(links(totals)[0]).toBe('/vulnerabilities?severity=Critical');
  });

  it('asks for the statistics once', async () => {
    renderWithRoute(<Home />, '/');
    await screen.findByRole('navigation', { name: 'Findings by severity' });
    expect(api.getVulnerabilitiesStatistics).toHaveBeenCalledOnce();
  });

  it('opens the chart by category, with the tags as the other view', async () => {
    renderWithRoute(<Home />, '/');
    await waitFor(() => expect(PieChart).toHaveBeenCalled());
    expect(PieChart.mock.calls[0][0].series[0].data.map(({ id, value }: any) => [id, value])).toEqual([['Valid', 15]]);
    expect(screen.getByRole('button', { name: 'By Category' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'By Tag' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: 'By Severity' })).not.toBeInTheDocument();
  });

  it('keeps the chart and its buttons together when the window is narrow for a while', async () => {
    const resize = (width: number) => act(() => {
      vi.stubGlobal('innerWidth', width);
      window.dispatchEvent(new Event('resize'));
    });
    const pressed = () => screen.getByRole('button', { name: 'By Tag' }).getAttribute('aria-pressed');
    const drawn = () => PieChart.mock.lastCall![0].series[0].data.map((d: any) => d.id);

    renderWithRoute(<Home />, '/');
    await userEvent.click(await screen.findByRole('button', { name: 'By Tag' }));
    resize(400);
    expect(screen.queryByRole('button', { name: 'By Tag' })).not.toBeInTheDocument();
    resize(1024);
    vi.unstubAllGlobals();
    expect(pressed()).toBe('true');
    expect(drawn()).toEqual(['reentrancy']);
  });

  it('leaves out the totals when they do not load', async () => {
    vi.mocked(api.getVulnerabilitiesStatistics).mockRejectedValue(new Error('down'));
    renderWithRoute(<Home />, '/');
    // Not even its empty space is left; `hidden` also finds what can't be seen.
    await waitFor(() =>
      expect(screen.queryByRole('navigation', { name: 'Findings by severity', hidden: true })).not.toBeInTheDocument());
  });

  it('lists the newest serious findings, at most two of a report, the worst first', async () => {
    renderWithRoute(<Home />, '/');
    await screen.findByText('Finding 2');
    expect(links(await list('Latest critical and high findings'))).toEqual(
      ['/vulnerabilities', ...[2, 3, 5, 4, 6].map(id => `/vulnerability/${id}`)]);
    expect(screen.getByText('Critical · Example Swap')).toBeInTheDocument();
  });

  describe('when two reports fill the first page', () => {
    const page1 = Array.from({ length: 100 }, (_, i) => finding(i + 1, i % 2, '2025-06-01T00:00:00Z'));
    const page2 = [page1[0], finding(201, 2, '2025-05-03T00:00:00Z'), finding(202, 3, '2025-05-02T00:00:00Z')];
    const shown = async () => {
      await screen.findByText('Finding 100');
      return links(await list('Latest critical and high findings')).slice(1);
    };
    const pages = () => vi.mocked(api.getVulnerabilitiesCall).mock.calls.map(([search]) => search!.page);

    it('asks for the next page, once', async () => {
      vi.mocked(api.getVulnerabilitiesCall).mockImplementation(async search => (search!.page === 1 ? page1 : page2));
      renderWithRoute(<Home />, '/');
      expect(await shown()).toEqual([100, 99, 98, 97, 201].map(id => `/vulnerability/${id}`));
      expect(pages()).toEqual([1, 2]);
    });

    it('asks no further when that page is the same', async () => {
      vi.mocked(api.getVulnerabilitiesCall).mockResolvedValue(page1);
      renderWithRoute(<Home />, '/');
      expect(await shown()).toHaveLength(4);
      expect(pages()).toEqual([1, 2]);
    });

    it('shows what it has when the next page does not load', async () => {
      vi.mocked(api.getVulnerabilitiesCall).mockImplementation(async search => {
        if (search!.page === 2) throw new Error('down');
        return page1;
      });
      renderWithRoute(<Home />, '/');
      expect(await shown()).toHaveLength(4);
    });
  });

  it('asks for one page when that is enough', async () => {
    renderWithRoute(<Home />, '/');
    await screen.findByText('Finding 2');
    expect(api.getVulnerabilitiesCall).toHaveBeenCalledOnce();
  });

  it('lists findings that have no severity or date', async () => {
    vi.mocked(api.getVulnerabilitiesCall).mockResolvedValue([
      { ...finding(1, 1, ''), date: null, severity: null },
      { ...finding(2, 2, ''), date: undefined, severity: undefined },
      finding(3, 3, '2025-06-01T00:00:00Z'),
    ] as any[]);
    renderWithRoute(<Home />, '/');
    await screen.findByText('Finding 1');
    expect(links(await list('Latest critical and high findings')).slice(1)).toEqual([3, 2, 1].map(id => `/vulnerability/${id}`));
  });

  it('leaves out a list that makes no sense', async () => {
    vi.mocked(api.getVulnerabilitiesCall).mockResolvedValue([null] as any[]);
    vi.mocked(api.getReportsCall).mockResolvedValue(null as any);
    renderWithRoute(<Home />, '/');
    await waitFor(() => expect(screen.queryByText('Latest critical and high findings')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByText('Latest reports')).not.toBeInTheDocument());
  });

  it('lists the five newest reports', async () => {
    renderWithRoute(<Home />, '/');
    await screen.findByText('Audit 1');
    expect(links(await list('Latest reports'))).toEqual(['/reports', ...[1, 2, 3, 4, 5].map(id => `/report/${id}`)]);
    expect(api.getReportsCall).toHaveBeenCalledWith({ sortBy: 'date', sortDirection: 'desc' });
  });

  it('leaves out a list that does not load', async () => {
    vi.mocked(api.getVulnerabilitiesCall).mockRejectedValue(new Error('down'));
    renderWithRoute(<Home />, '/');
    expect(await screen.findByText('Audit 1')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Latest critical and high findings')).not.toBeInTheDocument());
  });
});

describe('VulnerabilityPieChart', () => {
  // Each update is a new array, so updating on every render would never end.
  it('does not update the data by itself', () => {
    const updatePieChartData = vi.fn();
    const statistics = { pieChartData: [], loading: false, error: 'down', updatePieChartData } as any;
    renderWithRoute(<VulnerabilityPieChart statistics={statistics} />, '/');
    expect(screen.getByText('down')).toBeInTheDocument();
    expect(updatePieChartData).not.toHaveBeenCalled();
  });
});
