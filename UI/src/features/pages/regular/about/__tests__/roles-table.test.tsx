import { describe, expect, it, vi } from 'vitest';
import { renderWithRoute, screen, within } from '../../../../../__tests__/test-utils';
import { RolesBreakdown } from '../roles-breakdown';

// Read, Download, Create / Edit, Approve
const PERMISSIONS = {
  Guest: ['✅', '✅', '❌', '❌'],
  'User (logged in)': ['✅', '✅', '❌', '❌'],
  Contributor: ['✅', '✅', '✅', '❌'],
  Moderator: ['✅', '✅', '✅', '✅'],
};

describe('Roles table', () => {
  it('says what each role can do', () => {
    renderWithRoute(<RolesBreakdown />, '/about');
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    const result = Object.fromEntries(
      rows.map(row => {
        const role = within(row).getByRole('rowheader').textContent;
        const permissions = within(row).getAllByRole('cell').slice(0, 4).map(cell => cell.textContent);
        return [role, permissions];
      }),
    );
    expect(result).toEqual(PERMISSIONS);
  });

  it('says that guests can download approved reports', () => {
    renderWithRoute(<RolesBreakdown />, '/about');
    expect(screen.getByRole('row', { name: /^Guest/ })).toHaveTextContent('download approved reports, without logging in');
    expect(screen.getByRole('row', { name: /^User/ })).not.toHaveTextContent('download');
  });

  it('says the same on a phone', () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        media: '',
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    try {
      renderWithRoute(<RolesBreakdown />, '/about');
      expect(screen.getByText('Guest').parentElement).toHaveTextContent('read, download');
    } finally {
      Object.defineProperty(window, 'matchMedia', { writable: true, value: originalMatchMedia });
    }
  });
});
