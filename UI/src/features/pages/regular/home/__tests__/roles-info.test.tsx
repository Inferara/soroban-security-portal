import { describe, expect, it } from 'vitest';
import { render, renderWithAuth, screen } from '../../../../../__tests__/test-utils';
import { RolesInfo } from '../roles-info';

describe('RolesInfo', () => {
  it('links the role box to the roles breakdown on the About page', () => {
    renderWithAuth(<RolesInfo isCompact={false} />, { useMemoryRouter: true });
    const link = screen.getByRole('link', { name: 'roles breakdown on the About page' });
    expect(link.getAttribute('href')).toBe('/about#roles');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('links visitors who are not signed in to the roles breakdown too', () => {
    render(<RolesInfo isCompact={false} />, { useMemoryRouter: true });
    expect(screen.getByRole('button', { name: 'Log In' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'what each role can do' });
    expect(link.getAttribute('href')).toBe('/about#roles');
  });
});
