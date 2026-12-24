import { describe, expect, it } from 'vitest';
import { renderWithRoute, screen, within } from '../../../../../__tests__/test-utils';
import { RolesInfo } from '../roles-info';

// Read, Download, Create / Edit, Approve
const PERMISSIONS = {
  Guest: ['✅', '✅', '❌', '❌'],
  'User (logged in)': ['✅', '✅', '❌', '❌'],
  Contributor: ['✅', '✅', '✅', '❌'],
  Moderator: ['✅', '✅', '✅', '✅'],
};

describe('Roles table', () => {
  it('says what each role can do', () => {
    renderWithRoute(<RolesInfo isCompact={false} />, '/');
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    const cells = rows.map(row => within(row).getAllByRole('cell').map(cell => cell.textContent));
    expect(Object.fromEntries(cells.map(([role, ...rest]) => [role, rest.slice(0, 4)]))).toEqual(PERMISSIONS);
  });

  it('says that guests can download approved reports', () => {
    renderWithRoute(<RolesInfo isCompact={false} />, '/');
    expect(screen.getByRole('row', { name: /^Guest/ })).toHaveTextContent('download approved reports, without logging in');
    expect(screen.getByRole('row', { name: /^User/ })).not.toHaveTextContent('download');
  });

  it('says the same on a phone', () => {
    renderWithRoute(<RolesInfo isCompact />, '/');
    expect(screen.getByText('Guest').parentElement).toHaveTextContent('read, download');
  });
});
