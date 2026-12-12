import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Link, Route, Routes } from 'react-router-dom';
import { renderWithRoute, screen, userEvent, waitFor, within } from '../../../../../__tests__/test-utils';
import * as api from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { ApiError } from '../../../../../api/rest-api';
import { ReportDetails } from '../report-details';

vi.mock('react-ga4', () => ({ default: { send: vi.fn(), event: vi.fn() } }));
vi.mock('../../../../../api/soroban-security-portal/soroban-security-portal-api');
vi.mock('../../../../../hooks/usePageViewTracking', () => ({ usePageViewTracking: () => null }));
vi.mock('../../../../../components/EntityAvatar', () => ({ EntityAvatar: () => null }));
vi.mock('@mui/x-charts/PieChart', () => ({ PieChart: () => null }));

const report = (id: number, more = {}) => ({
  id,
  name: `Audit ${id}`,
  date: '2025-06-15T12:00:00Z',
  protocolId: 1,
  protocolName: 'Example Swap',
  auditorId: 2,
  auditorName: 'Auditor A',
  companyId: 3,
  companyName: 'Example Co',
  ...more,
}) as any;

const finding = (id: number, severity: string, category: number, tags: string[]) =>
  ({ id, title: `Finding ${id}`, severity, category, tags, description: 'What *went* wrong' }) as any;

const FINDINGS = [
  finding(1, 'Low', 0, ['Oracle']),
  finding(2, 'Critical', 0, ['Oracle', 'Storage']),
  finding(3, 'High', 1, ['Storage', 'Storage']),
  finding(4, 'Note', 2, ['Oracle']),
  finding(5, 'Note', 4, []),
];

const open = (route: string) =>
  renderWithRoute(
    <>
      <Link to="/report/9">other report</Link>
      <Routes>
        <Route path="/report/:id" element={<ReportDetails />} />
      </Routes>
    </>,
    route,
  );
const findings = () => screen.queryAllByRole('link').map(a => a.getAttribute('href')).filter(href => href?.startsWith('/vulnerability/'));
const card = (label: string) => screen.getAllByText(label).map(e => e.closest<HTMLElement>('[role="button"]')).find(Boolean)!;

beforeEach(() => {
  vi.mocked(api.getReportByIdCall).mockImplementation(async id => report(id));
  vi.mocked(api.getProtocolByIdCall).mockResolvedValue({ id: 1, name: 'Example Swap', url: 'https://swap.example' } as any);
  vi.mocked(api.getAuditorByIdCall).mockResolvedValue({ id: 2, name: 'Auditor A' } as any);
  vi.mocked(api.getCompanyByIdCall).mockResolvedValue({ id: 3, name: 'Example Co' } as any);
  vi.mocked(api.getAllVulnerabilitiesCall).mockResolvedValue(FINDINGS);
  vi.mocked(api.getCommentCountCall).mockResolvedValue(0);
  vi.mocked(api.getReportsCall).mockImplementation(async search =>
    search?.protocolId ? [report(8), report(7)] : [report(8), report(7), report(6, { protocolName: 'Sample Lend' })]);
});

describe('ReportDetails', () => {
  it('lists every finding, the worst first, as links', async () => {
    open('/report/7');
    expect(await screen.findByText('Vulnerabilities (5)')).toBeInTheDocument();
    expect(findings()).toEqual([2, 3, 1, 4, 5].map(id => `/vulnerability/${id}`));
    expect(api.getAllVulnerabilitiesCall).toHaveBeenCalledWith({ reportIds: [7] });
  });

  it('counts acknowledged findings apart from those not fixed', async () => {
    open('/report/7');
    await screen.findByText('Vulnerabilities (5)');
    expect(card('Fixed')).toHaveTextContent('2Fixed');
    expect(card('Not Fixed')).toHaveTextContent('2Not Fixed');
    await userEvent.click(card('Not Fixed'));
    expect(findings()).toEqual(['/vulnerability/3', '/vulnerability/4']);
    expect(screen.getByText('Partially fixed')).toBeInTheDocument();
    await userEvent.click(card('Acknowledged'));
    expect(findings()).toEqual(['/vulnerability/5']);
    expect(screen.getByText('40%')).toBeInTheDocument();
  });

  it('has no card for acknowledged findings when there are none', async () => {
    vi.mocked(api.getAllVulnerabilitiesCall).mockResolvedValue(FINDINGS.slice(0, 4));
    open('/report/7');
    await screen.findByText('Vulnerabilities (4)');
    expect(screen.queryByText('Acknowledged')).not.toBeInTheDocument();
  });

  it('filters by severity and by common issue', async () => {
    open('/report/7');
    const severities = await screen.findByRole('group', { name: 'Severity' });
    expect(within(severities).getAllByRole('button').map(b => b.textContent)).toEqual(['Critical (1)', 'High (1)', 'Low (1)', 'Note (2)']);
    await userEvent.click(within(severities).getByRole('button', { name: 'Note (2)' }));
    expect(findings()).toEqual(['/vulnerability/4', '/vulnerability/5']);
    expect(within(severities).getByRole('button', { name: 'Note (2)', pressed: true })).toBeInTheDocument();

    const issues = screen.getByRole('group', { name: 'Common issues' });
    expect(within(issues).getAllByRole('button').map(b => b.textContent)).toEqual(['Oracle (3)', 'Storage (2)']);
    await userEvent.click(within(issues).getByRole('button', { name: 'Storage (2)' }));
    expect(findings()).toEqual(['/vulnerability/2', '/vulnerability/3']);
    await userEvent.click(within(issues).getByRole('button', { name: 'Storage (2)' }));
    expect(findings()).toHaveLength(5);
  });

  it('counts a severity once, however it is spelled', async () => {
    vi.mocked(api.getAllVulnerabilitiesCall).mockResolvedValue([
      finding(1, 'high', 0, []),
      finding(2, 'High', 0, []),
      finding(3, 'HIGH', 0, []),
      finding(4, 'critical', 0, []),
      finding(5, 'N/A', 0, []),
    ]);
    open('/report/7');
    const severities = await screen.findByRole('group', { name: 'Severity' });
    expect(within(severities).getAllByRole('button').map(b => b.textContent)).toEqual(['Critical (1)', 'High (3)', 'N/A (1)']);
    await userEvent.click(within(severities).getByRole('button', { name: 'High (3)' }));
    expect(findings()).toEqual([1, 2, 3].map(id => `/vulnerability/${id}`));
    const rows = screen.getAllByRole('link').filter(a => a.getAttribute('href')?.startsWith('/vulnerability/'));
    rows.forEach(row => expect(within(row).getByText('High')).toBeInTheDocument());
  });

  it('links to the protocol, the company, the auditor and their other reports', async () => {
    open('/report/7');
    expect(await screen.findByRole('link', { name: 'Example Swap' })).toHaveAttribute('href', '/protocol/1');
    expect(screen.getByRole('link', { name: 'Example Co' })).toHaveAttribute('href', '/company/3');
    expect(screen.getByRole('link', { name: 'Auditor A' })).toHaveAttribute('href', '/auditor/2');
    const others = async (title: string) =>
      within((await screen.findByText(title)).closest('.MuiCard-root') as HTMLElement)
        .getAllByRole('button').map(b => b.getAttribute('aria-label'));
    expect(await others('More audits of Example Swap')).toEqual(['Navigate to Audit 8']);
    expect(await others('More audits by Auditor A')).toEqual(['Navigate to Audit 6']);
  });

  it('starts another report afresh', async () => {
    open('/report/7');
    await userEvent.click(within(await screen.findByRole('group', { name: 'Severity' })).getByRole('button', { name: 'Note (2)' }));
    await userEvent.click(screen.getByRole('link', { name: 'other report' }));
    expect(await screen.findByText('Audit 9')).toBeInTheDocument();
    expect(findings()).toHaveLength(5);
  });

  it('still shows the report when the other reports do not load', async () => {
    vi.mocked(api.getReportsCall).mockRejectedValue(new Error('down'));
    open('/report/7');
    expect(await screen.findByText('Vulnerabilities (5)')).toBeInTheDocument();
    expect(screen.queryByText(/^More audits/)).not.toBeInTheDocument();
  });

  it('says when there is no such report', async () => {
    vi.mocked(api.getReportByIdCall).mockRejectedValue(new ApiError('no', 404));
    open('/report/150');
    expect(await screen.findByText('Report not found')).toBeInTheDocument();
  });

  it('says so for an address that names no report', async () => {
    open('/report/abc');
    expect(await screen.findByText('Report not found')).toBeInTheDocument();
    expect(api.getReportByIdCall).not.toHaveBeenCalled();
  });

  it('says when the report does not load', async () => {
    vi.mocked(api.getReportByIdCall).mockRejectedValue(new ApiError('no', 500));
    open('/report/7');
    await waitFor(() => expect(screen.getByText('Failed to load report details')).toBeInTheDocument());
  });
});
