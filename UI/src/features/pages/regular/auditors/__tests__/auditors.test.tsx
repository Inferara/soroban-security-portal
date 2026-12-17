import { render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAuditorListDataCall,
  getRatingSummaryCall,
  getReportsCall,
  getVulnerabilitiesTotalCall,
} from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { Auditors } from '../auditors';

vi.mock('react-ga4', () => ({ default: { send: vi.fn() } }));
vi.mock('../../../../../components/EntityAvatar', () => ({
  EntityAvatar: ({ fallbackText }: { fallbackText: string }) => <span>{fallbackText} logo</span>,
}));
vi.mock('../../../../../components/ratings/RatingStars', () => ({
  RatingStars: () => <span>Rating stars</span>,
}));
vi.mock('../../../../../api/soroban-security-portal/soroban-security-portal-api', () => ({
  getAuditorListDataCall: vi.fn(),
  getRatingSummaryCall: vi.fn(),
  getReportsCall: vi.fn(),
  getVulnerabilitiesTotalCall: vi.fn(),
}));

describe('Auditors', () => {
  beforeEach(() => {
    vi.mocked(getAuditorListDataCall).mockResolvedValue([
      { id: 1, name: 'Alpha Audit', description: 'Contract reviews', url: '', date: new Date(), createdBy: '' },
      { id: 2, name: 'Beta Security', description: 'Protocol reviews', url: '', date: new Date(), createdBy: '' },
    ]);
    vi.mocked(getReportsCall).mockResolvedValue([
      { id: 1, name: 'First', auditorId: 1 } as Awaited<ReturnType<typeof getReportsCall>>[number],
      { id: 2, name: 'Second', auditorId: 1 } as Awaited<ReturnType<typeof getReportsCall>>[number],
    ]);
    vi.mocked(getVulnerabilitiesTotalCall).mockImplementation(async (search) => search?.auditorIds?.[0] === 1 ? 7 : 0);
    vi.mocked(getRatingSummaryCall).mockImplementation(async (_type, id) => ({
      entityType: 1,
      entityId: id,
      averageScore: id === 1 ? 4.5 : 0,
      weightedAverageScore: id === 1 ? 4.5 : 0,
      totalReviews: id === 1 ? 2 : 0,
      distribution: {},
    }));
  });

  it('lists every auditor with a detail link, report and finding counts, and rating', async () => {
    render(
      <MemoryRouter>
        <ThemeProvider theme={createTheme()}>
          <Auditors />
        </ThemeProvider>
      </MemoryRouter>,
    );

    const alpha = await screen.findByRole('link', { name: /Alpha Audit/ });
    const beta = screen.getByRole('link', { name: /Beta Security/ });
    expect(alpha).toHaveAttribute('href', '/auditor/1');
    expect(beta).toHaveAttribute('href', '/auditor/2');

    await waitFor(() => {
      expect(within(alpha).getByText('2')).toBeInTheDocument();
      expect(within(alpha).getByText('7')).toBeInTheDocument();
      expect(within(alpha).getByText('4.5 (2)')).toBeInTheDocument();
      expect(within(beta).getByText('No ratings yet')).toBeInTheDocument();
    });
  });
});
