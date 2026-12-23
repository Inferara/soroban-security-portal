import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { EditReport } from '../reports/edit-item/edit-report';
import { EditVulnerability } from '../vulnerabilities/edit-item/edit-vulnerability';
import currentPageReducer from '../admin-main-window/current-page-slice';
import { Role } from '../../../../api/soroban-security-portal/models/role';
import * as api from '../../../../api/soroban-security-portal/soroban-security-portal-api';

vi.mock('react-oidc-context', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { profile: { role: Role.Admin } } }),
}));

vi.mock('../../../../api/soroban-security-portal/soroban-security-portal-api', () => ({
  editReportCall: vi.fn(),
  getReportByIdCall: vi.fn(),
  editVulnerabilityCall: vi.fn(),
  getVulnerabilityByIdCall: vi.fn(),
  getSeveritiesCall: vi.fn(),
  getTagsCall: vi.fn(),
  getSourceCall: vi.fn(),
  getFilesCall: vi.fn(),
  deleteFileCall: vi.fn(),
  getAuditorListDataCall: vi.fn(),
  getProtocolListDataCall: vi.fn(),
  getCompanyListDataCall: vi.fn(),
}));

vi.mock('../../../../components/MarkdownEditor', () => ({ MarkdownEditor: () => null }));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual('react-router-dom')),
  useNavigate: () => mockNavigate,
}));

// What the server holds. Tests change `title` and `changedAt` to play another user's edit.
const stored: Record<number, { title: string; changedAt: string }> = {};

const forms = [
  {
    name: 'report',
    page: <EditReport />,
    url: (id: number) => `/admin/reports/edit?reportId=${id}`,
    field: /Report Name/,
    submit: 'Update Report',
    updateCall: () => vi.mocked(api.editReportCall),
    titleKey: 'name',
  },
  {
    name: 'finding',
    page: <EditVulnerability />,
    url: (id: number) => `/admin/vulnerabilities/edit?vulnerabilityId=${id}`,
    field: /^Title/,
    submit: 'Update Vulnerability',
    updateCall: () => vi.mocked(api.editVulnerabilityCall),
    titleKey: 'title',
  },
];

describe.each(forms)('edit $name form', ({ page, url, field, submit, updateCall, titleKey }) => {
  const open = async (id: number, expected: string) => {
    const view = render(
      <Provider store={configureStore({ reducer: { currentPage: currentPageReducer } })}>
        <MemoryRouter initialEntries={[url(id)]}>{page}</MemoryRouter>
      </Provider>
    );
    await waitFor(() => expect(screen.getByLabelText(field)).toHaveValue(expected));
    return view;
  };
  const type = (value: string) => fireEvent.change(screen.getByLabelText(field), { target: { value } });
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    stored[1] = { title: 'First', changedAt: '2026-12-01T00:00:00Z' };
    stored[2] = { title: 'Second', changedAt: '2026-12-01T00:00:00Z' };

    const shared = (id: number) => ({
      id, date: '2026-11-27T07:55:23Z', status: 'approved', createdBy: 1, lastActionAt: stored[id].changedAt,
      protocolId: 2, protocolName: 'P', companyId: 3, companyName: 'C', auditorId: 4, auditorName: 'A',
    });
    vi.mocked(api.getReportByIdCall).mockImplementation(
      async (id) => ({ ...shared(id), name: stored[id].title }) as never);
    vi.mocked(api.getVulnerabilityByIdCall).mockImplementation(
      async (id) => ({
        ...shared(id), title: stored[id].title, description: `About ${stored[id].title}`, severity: 'low',
        tags: [], category: 0, reportId: 5, reportName: 'R', reportUrl: '', picturesContainerGuid: '',
      }) as never);
    vi.mocked(api.getProtocolListDataCall).mockResolvedValue([{ id: 2, name: 'P', companyId: 3 }] as never);
    vi.mocked(api.getCompanyListDataCall).mockResolvedValue([{ id: 3, name: 'C' }] as never);
    vi.mocked(api.getAuditorListDataCall).mockResolvedValue([{ id: 4, name: 'A' }] as never);
    vi.mocked(api.getSeveritiesCall).mockResolvedValue([{ id: 1, name: 'low' }] as never);
    vi.mocked(api.getTagsCall).mockResolvedValue([{ id: 1, name: 'T' }] as never);
    vi.mocked(api.getSourceCall).mockResolvedValue([{ id: 5, name: 'R', url: '' }] as never);
    vi.mocked(api.editReportCall).mockResolvedValue(true);
    vi.mocked(api.editVulnerabilityCall).mockResolvedValue(true);
  });

  it('shows and saves the item that was opened, not one left unsaved before it', async () => {
    const { unmount } = await open(1, 'First');
    type('Half-finished');
    unmount();

    await open(2, 'Second');
    click(submit);

    await waitFor(() => expect(updateCall()).toHaveBeenCalledTimes(1));
    expect(updateCall().mock.calls[0][0]).toMatchObject({ id: 2, [titleKey]: 'Second' });
  });

  // The browser's history menu can go from one item's form straight to another's.
  it('switches to the other item when only the id in the URL changes', async () => {
    const router = createMemoryRouter([{ path: '*', element: page }], { initialEntries: [url(1)] });
    render(
      <Provider store={configureStore({ reducer: { currentPage: currentPageReducer } })}>
        <RouterProvider router={router} />
      </Provider>
    );
    const shows = (value: string) => waitFor(() => expect(screen.getByLabelText(field)).toHaveValue(value));
    await shows('First');
    type('Half-finished');

    await act(() => router.navigate(url(2)));
    await shows('Second');
    click(submit);
    await waitFor(() => expect(updateCall()).toHaveBeenCalledTimes(1));
    expect(updateCall().mock.calls[0][0]).toMatchObject({ id: 2, [titleKey]: 'Second' });

    await act(() => router.navigate(url(1)));
    await shows('Half-finished');
  });

  it('forgets the edit on Cancel', async () => {
    const { unmount } = await open(1, 'First');
    type('Half-finished');
    click('Cancel');
    unmount();

    await open(1, 'First');
  });

  it('forgets the edit once it is saved', async () => {
    const { unmount } = await open(1, 'First');
    type('Renamed');
    click(submit);
    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    unmount();

    await open(1, 'First');
  });

  it('keeps an unfinished edit across a reload', async () => {
    const { unmount } = await open(1, 'First');
    type('Half-finished');
    unmount();

    await open(1, 'Half-finished');
  });

  it('shows the newer data when someone else changed the item meanwhile', async () => {
    const { unmount } = await open(1, 'First');
    unmount();
    stored[1] = { title: 'Changed by someone else', changedAt: '2026-12-02T00:00:00Z' };

    await open(1, 'Changed by someone else');
  });
});
