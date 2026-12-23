import { describe, it, expect, vi } from 'vitest';
import { renderWithRoute, screen, within } from '../../../../../__tests__/test-utils';
import { About } from '../about';

// The page reads the address to jump to a section such as #roles, so it needs a router.
const render = (ui: React.ReactElement, route = '/about') => renderWithRoute(ui, route);

const LEFT_SECTIONS = ['Mission', 'Stellar Public Good', 'Recent Updates', 'Stay Connected'];
const RIGHT_SECTIONS = [
  'What you can find in the Portal',
  'Why the Portal exists',
  'For whom',
  'Roles breakdown',
  'Get Involved',
  'Our Gratitude',
];

const sectionHeadings = (container: HTMLElement) =>
  within(container)
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);

// The CSS that the page's own class gets, keyed by media query ('' for no query).
// jsdom can't evaluate media queries, so the tests read the rules that MUI
// generated for the rendered element instead.
const renderedRules = (element: HTMLElement) => {
  const className = Array.from(element.classList).find((name) => name.startsWith('css-'));
  const rules: Record<string, Record<string, string>> = {};
  const collect = (rule: CSSRule, media: string) => {
    if (rule instanceof CSSMediaRule) {
      Array.from(rule.cssRules).forEach((inner) => collect(inner, rule.media.mediaText));
    } else if (rule instanceof CSSStyleRule && className && rule.selectorText === `.${className}`) {
      const declarations = (rules[media] ??= {});
      for (const property of Array.from(rule.style)) {
        declarations[property] = rule.style.getPropertyValue(property);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    Array.from(sheet.cssRules).forEach((rule) => collect(rule, ''));
  }
  return rules;
};

const LG = '(min-width:1200px)';

describe('About page', () => {
  it('says the portal has over 1,000 vulnerabilities', () => {
    render(<About />);
    expect(screen.getByText(/now over 1,000 vulnerabilities logged in the portal/)).toBeInTheDocument();
    expect(screen.queryByText(/approaching 700/)).not.toBeInTheDocument();
  });

  it('is a grid: one column on small screens, two centred columns of at most 80ch from lg up', () => {
    render(<About />);
    const rules = renderedRules(screen.getByTestId('about-page'));
    expect(rules['']).toMatchObject({ display: 'grid', 'justify-content': 'center' });
    expect(rules['(min-width:0px)']).toMatchObject({ 'grid-template-columns': 'minmax(0, 1fr)' });
    expect(rules[LG]).toMatchObject({ 'grid-template-columns': 'repeat(2, minmax(0, 80ch))' });
  });

  it('uses the full width from lg up and keeps 80% below it, never half the window', () => {
    render(<About />);
    const rules = renderedRules(screen.getByTestId('about-page'));
    expect(rules['(min-width:0px)'].width).toBe('80%');
    expect(rules['(min-width:900px)'].width).toBe('80%');
    expect(rules[LG].width).toBe('100%');
    const widths = Object.values(rules).map((declarations) => declarations.width);
    expect(widths).not.toContain('50%');
  });

  it('only uses border-box from lg up, so small screens keep their text width', () => {
    render(<About />);
    const rules = renderedRules(screen.getByTestId('about-page'));
    expect(rules[LG]['box-sizing']).toBe('border-box');
    for (const [media, declarations] of Object.entries(rules)) {
      if (media !== LG) expect(declarations['box-sizing']).toBeUndefined();
    }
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
    const table = screen.getByRole('columnheader', { name: 'Why It Matters' }).closest('table')!;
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

  it('has a roles breakdown section at #roles', () => {
    render(<About />);
    const section = screen.getByRole('region', { name: 'Roles breakdown' });
    expect(section.id).toBe('roles');
    expect(screen.getAllByTestId('about-column')[1]).toContainElement(section);
    const rows = within(section).getAllByRole('row').slice(1);
    expect(rows.map(row => within(row).getByRole('rowheader').textContent))
      .toEqual(['Guest', 'User (logged in)', 'Contributor', 'Moderator']);
  });

  it('scrolls to the section named in the address', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<About />, '/about#roles');
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('roles'));
  });
});
