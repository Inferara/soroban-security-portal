import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { About, aboutLayoutSx } from '../about';

const LEFT_SECTIONS = ['Mission', 'Stellar Public Good', 'Recent Updates', 'Stay Connected'];
const RIGHT_SECTIONS = [
  'What you can find in the Portal',
  'Why the Portal exists',
  'For whom',
  'Get Involved',
  'Our Gratitude',
];

const sectionHeadings = (container: HTMLElement) =>
  within(container)
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);

describe('About page', () => {
  it('says the portal has over 1,000 vulnerabilities', () => {
    render(<About />);
    expect(screen.getByText(/now over 1,000 vulnerabilities logged in the portal/)).toBeInTheDocument();
    expect(screen.queryByText(/approaching 700/)).not.toBeInTheDocument();
  });

  it('is a grid: one column on small screens, two centred columns of at most 80ch from lg up', () => {
    render(<About />);
    expect(screen.getByTestId('about-page')).toHaveStyle({ display: 'grid' });
    expect(aboutLayoutSx.gridTemplateColumns).toEqual({
      xs: 'minmax(0, 1fr)',
      lg: 'repeat(2, minmax(0, 80ch))',
    });
    expect(aboutLayoutSx.justifyContent).toBe('center');
  });

  it('no longer caps the page at half the window on large screens', () => {
    expect(aboutLayoutSx.width.lg).toBe('100%');
    expect(Object.values(aboutLayoutSx.width)).not.toContain('50%');
  });

  it('keeps the title above both columns', () => {
    render(<About />);
    const title = screen.getByRole('heading', { level: 2, name: 'Welcome to The Stellar Security Portal' });
    const [left, right] = screen.getAllByTestId('about-column');
    expect(left).not.toContainElement(title);
    expect(right).not.toContainElement(title);
    // The title's wrapper is a grid item of its own, beside the two columns, not inside either.
    expect(title.parentElement?.parentElement).toBe(screen.getByTestId('about-page'));
  });

  it('splits the sections into two columns, each in reading order, with every section shown once', () => {
    render(<About />);
    const columns = screen.getAllByTestId('about-column');
    expect(columns).toHaveLength(2);
    expect(sectionHeadings(columns[0])).toEqual(LEFT_SECTIONS);
    expect(sectionHeadings(columns[1])).toEqual(RIGHT_SECTIONS);
    expect(sectionHeadings(screen.getByTestId('about-page'))).toEqual([...LEFT_SECTIONS, ...RIGHT_SECTIONS]);
  });

  it('keeps the "For whom" table with all four roles', () => {
    render(<About />);
    const table = screen.getByRole('table');
    expect(screen.getAllByTestId('about-column')[1]).toContainElement(table);
    expect(within(table).getAllByRole('row')).toHaveLength(5);
  });

  it('opens every external link in a new tab without giving it access to the page', () => {
    render(<About />);
    const external = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('href')?.startsWith('http'));
    expect(external.length).toBeGreaterThan(0);
    for (const link of external) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});
