import { describe, expect, it, vi } from 'vitest';
import { renderWithRoute, screen, within } from '../../../../../__tests__/test-utils';
import { About } from '../about';

describe('About', () => {
  it('has a roles breakdown section at #roles', () => {
    renderWithRoute(<About />, '/about');
    const section = screen.getByRole('region', { name: 'Roles breakdown' });
    expect(section.id).toBe('roles');
    const rows = within(section).getAllByRole('row').slice(1);
    expect(rows.map(row => within(row).getByRole('rowheader').textContent))
      .toEqual(['Guest', 'User (logged in)', 'Contributor', 'Moderator']);
  });

  it('scrolls to the section named in the address', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderWithRoute(<About />, '/about#roles');
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('roles'));
  });
});
