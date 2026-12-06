import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocation, useNavigate } from 'react-router-dom';
import { renderWithRoute, screen, userEvent, waitFor, within } from '../../../../../__tests__/test-utils';
import * as api from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { Vulnerabilities } from '../vulnerabilities';

vi.mock('react-ga4', () => ({ default: { send: vi.fn(), event: vi.fn() } }));
vi.mock('../../../../../components/MarkdownView', () => ({ MarkdownView: ({ content }: { content: string }) => <p>{content}</p> }));
vi.mock('../../../../../api/soroban-security-portal/soroban-security-portal-api');

const named = (...names: string[]) => names.map((name, i) => ({ id: i + 1, name })) as any[];

const finding = (id: number, more = {}) => ({
  id,
  title: `Finding ${id}`,
  severity: 'High',
  category: 1,
  tags: ['Oracle'],
  protocolName: 'Example Swap',
  companyName: 'Example Co',
  auditorName: 'Auditor A',
  reportName: 'Report 1',
  date: '2025-06-15T12:00:00Z',
  ...more,
}) as any;

const search = vi.mocked(api.getVulnerabilitiesWithTotalCall);
const lastSearch = () => search.mock.lastCall![0]!;

const Address = () => {
  const { pathname, search, key } = useLocation();
  const navigate = useNavigate();
  return <button data-testid="address" data-key={key} onClick={() => navigate(-1)}>{pathname + search}</button>;
};
const address = () => screen.getByTestId('address').textContent;

const open = (route = '/vulnerabilities') => renderWithRoute(<><Vulnerabilities /><Address /></>, route);
const count = (text: string) => waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text));

beforeEach(() => {
  vi.mocked(api.getSeveritiesCall).mockResolvedValue(named('Low', 'Critical', 'Note', 'High', 'Medium'));
  vi.mocked(api.getTagsCall).mockResolvedValue(named('Oracle'));
  vi.mocked(api.getCompanyListDataCall).mockResolvedValue(named('Example Co'));
  vi.mocked(api.getProtocolListDataCall).mockResolvedValue(named('Example Swap'));
  vi.mocked(api.getAuditorListDataCall).mockResolvedValue(named('Auditor A'));
  vi.mocked(api.getSourceCall).mockResolvedValue(named('Report 1'));
  vi.mocked(api.getReportListDataCall).mockResolvedValue(named('Report 1'));
  vi.mocked(api.getVulnerabilityDescriptionCall).mockResolvedValue('What went wrong');
  search.mockReset().mockResolvedValue({ items: [finding(1), finding(2)], total: 45 });
});

describe('Vulnerabilities', () => {
  it('says what each finding is', async () => {
    open();
    await count('45 findings');
    expect(screen.getByRole('heading', { level: 1, name: 'Vulnerabilities' })).toBeInTheDocument();
    const card = screen.getByRole('button', { name: 'Finding 1' }).closest('article')!;
    for (const text of ['High', 'Not fixed', 'Oracle']) {
      expect(within(card).getByText(text)).toBeInTheDocument();
    }
    expect(within(card).getByText(/^Example Swap · Audited by Auditor A · .*2025/)).toBeInTheDocument();
  });

  it('sorts the way it says', async () => {
    open();
    await count('45 findings');
    expect(lastSearch()).toMatchObject({ sortBy: 'date', sortDirection: 'desc' });
    await userEvent.click(screen.getByRole('combobox', { name: 'Sort by' }));
    await userEvent.click(screen.getByRole('option', { name: 'Oldest first' }));
    await waitFor(() => expect(lastSearch().sortDirection).toBe('asc'));
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveTextContent('Oldest first');
    expect(search).toHaveBeenCalledTimes(2);
  });

  it('starts a search at the first page, and Back undoes it', async () => {
    open('/vulnerabilities?page=4');
    await count('45 findings');
    expect(lastSearch().page).toBe(4);
    await userEvent.type(screen.getByRole('textbox', { name: 'Search findings' }), 'overflow{Enter}');
    await waitFor(() => expect(lastSearch()).toMatchObject({ page: 1, searchText: 'overflow' }));
    expect(address()).toBe('/vulnerabilities?q=overflow');
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveTextContent('Best match');

    await userEvent.click(screen.getByTestId('address'));
    await waitFor(() => expect(lastSearch()).toMatchObject({ page: 4, searchText: '' }));
    expect(screen.getByRole('textbox', { name: 'Search findings' })).toHaveValue('');
  });

  it('puts the worst severity first and keeps the choice in the address', async () => {
    open();
    const group = screen.getByRole('group', { name: 'Severity' });
    await waitFor(() => expect(within(group).getAllByRole('button').map(b => b.textContent)).toEqual(['Critical', 'High', 'Medium', 'Low', 'Note']));
    await userEvent.click(within(group).getByRole('button', { name: 'Critical' }));
    await waitFor(() => expect(lastSearch().severities).toEqual(['Critical']));
    expect(within(group).getByRole('button', { name: 'Critical', pressed: true })).toBeInTheDocument();
    expect(address()).toBe('/vulnerabilities?severity=Critical');
    await userEvent.click(within(group).getByRole('button', { name: 'Critical' }));
    await waitFor(() => expect(address()).toBe('/vulnerabilities'));
  });

  it('clears every filter, the fix status too', async () => {
    open('/vulnerabilities?category=Valid&protocol=Example+Swap&q=x&severity=High&pageSize=20');
    await count('45 findings');
    expect(lastSearch()).toMatchObject({ categories: [0], protocols: ['Example Swap'], severities: ['High'] });
    expect(screen.getByText('Status: Fixed')).toBeInTheDocument();
    expect(screen.getByText('Protocol: Example Swap')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
    await waitFor(() => expect(lastSearch()).toMatchObject({ categories: [], protocols: [], severities: [], searchText: '' }));
    expect(address()).toBe('/vulnerabilities?pageSize=20');
    expect(screen.queryByRole('button', { name: 'Clear all filters' })).not.toBeInTheDocument();
  });

  it('filters by what is chosen in the panel', async () => {
    open();
    await count('45 findings');
    await userEvent.click(screen.getByRole('button', { name: 'More filters' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Auditor' }));
    await userEvent.click(screen.getByRole('option', { name: 'Auditor A' }));
    await waitFor(() => expect(lastSearch().auditors).toEqual(['Auditor A']));
    await userEvent.click(screen.getByRole('combobox', { name: 'Fix status' }));
    await userEvent.click(screen.getByRole('option', { name: /^Not fixed/ }));
    await waitFor(() => expect(lastSearch().categories).toEqual([1]));
    expect(address()).toBe('/vulnerabilities?auditor=Auditor+A&category=ValidNotFixed');
  });

  it('waits for the whole date before it filters by it', async () => {
    const matchMedia = vi.mocked(window.matchMedia).getMockImplementation()!;
    // A mouse: the date is typed into the field.
    vi.mocked(window.matchMedia).mockImplementation(query => ({ ...matchMedia(query), matches: query.includes('pointer') }));
    try {
      open();
      await count('45 findings');
      await userEvent.click(screen.getByRole('button', { name: 'More filters' }));
      const from = screen.getByRole('group', { name: 'From date' });
      await userEvent.click(within(from).getByRole('spinbutton', { name: 'Month' }));
      await userEvent.keyboard('0115202');
      expect(search).toHaveBeenCalledTimes(1);
      await userEvent.keyboard('5');
      await waitFor(() => expect(lastSearch().from).toBe('2025-01-15T00:00:00Z'));
      expect(address()).toBe('/vulnerabilities?from=2025-01-15');
    } finally {
      vi.mocked(window.matchMedia).mockImplementation(matchMedia);
    }
  });

  it('adds no step for Back when nothing changes', async () => {
    open('/vulnerabilities?q=x');
    await count('45 findings');
    const before = screen.getByTestId('address').dataset.key;
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(screen.getByTestId('address').dataset.key).toBe(before);
  });

  it('opens a finding beside the list', async () => {
    open();
    await count('45 findings');
    const card = screen.getByRole('button', { name: 'Finding 2' });
    await userEvent.click(card);
    expect(card).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('What went wrong')).toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Close'));
    expect(screen.queryByText('What went wrong')).not.toBeInTheDocument();
  });

  it('goes to the last page when the link is past it', async () => {
    open('/vulnerabilities?page=9');
    await waitFor(() => expect(lastSearch().page).toBe(5));
    expect(address()).toBe('/vulnerabilities?page=5');
  });

  it('shows the answer to the last question only', async () => {
    let answerFirst!: (value: any) => void;
    search.mockReset()
      .mockReturnValueOnce(new Promise(resolve => { answerFirst = resolve; }))
      .mockResolvedValueOnce({ items: [finding(7)], total: 1 });
    open();
    await userEvent.type(screen.getByRole('textbox', { name: 'Search findings' }), 'x{Enter}');
    await count('1 finding');
    answerFirst({ items: [finding(1)], total: 45 });
    await Promise.resolve();
    expect(screen.getByRole('button', { name: 'Finding 7' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Finding 1' })).not.toBeInTheDocument();
  });

  it('offers to try again when the findings do not load', async () => {
    search.mockReset().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ items: [finding(1)], total: 1 });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await count('1 finding');
  });

  it('says when nothing matches', async () => {
    search.mockReset().mockResolvedValue({ items: [], total: 0 });
    open('/vulnerabilities?q=zzz');
    expect(await screen.findByText('No findings match')).toBeInTheDocument();
  });
});
