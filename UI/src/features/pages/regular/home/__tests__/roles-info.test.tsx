import { describe, expect, it } from 'vitest';
import { renderWithAuth, screen } from '../../../../../__tests__/test-utils';
import { RolesInfo } from '../roles-info';

describe('RolesInfo', () => {
  it('links the role box to the roles breakdown on the About page', () => {
    renderWithAuth(<RolesInfo isCompact={false} />, { useMemoryRouter: true });
    const link = screen.getByRole('link', { name: 'roles breakdown on the About page' });
    expect(link.getAttribute('href')).toBe('/about#roles');
    expect(screen.queryByRole('table')).toBeNull();
  });
});
