import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRoute, screen, userEvent, within } from '../../../../../__tests__/test-utils';
import { MainWindow } from '../main-window';

vi.mock('../../../../../environments/environment', () => ({
  environment: { apiUrl: 'https://portal.example', clientId: 'test', basePath: '' },
}));
vi.mock('../../../../../api/soroban-security-portal/soroban-security-portal-api');
vi.mock('../../home/home', () => ({ Home: () => <p>The home page</p> }));
vi.mock('../../about/about', () => ({ About: () => <p>The about page</p> }));

const phoneMenu = () => within(document.querySelector<HTMLElement>('.MuiDrawer-paper')!);
const homeLink = () => screen.getByRole('link', { name: 'Stellar Security Portal' });
const snowButton = () => screen.getByRole('button', { name: 'let it snow' });

beforeEach(() => localStorage.clear());

describe('Top bar', () => {
  it('goes home from the logo and the name', async () => {
    renderWithRoute(<MainWindow />, '/about');
    expect(screen.getByText('The about page')).toBeInTheDocument();
    expect(homeLink()).toHaveAttribute('href', '/');
    expect(homeLink().querySelector('img')).toBeInTheDocument();
    expect(homeLink()).toHaveTextContent('Stellar Security Portal');

    await userEvent.click(homeLink());
    expect(screen.getByText('The home page')).toBeInTheDocument();
  });

  it('has no Home button, in the phone menu neither', async () => {
    renderWithRoute(<MainWindow />, '/');
    expect(screen.queryByRole('button', { name: 'Home' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'open navigation' }));
    const menu = phoneMenu();
    expect(menu.getByText('Reports')).toBeInTheDocument();
    expect(menu.queryByText('Home')).not.toBeInTheDocument();
  });
});

describe('Footer', () => {
  it('shows the Discord logo on the Discord link', () => {
    renderWithRoute(<MainWindow />, '/');
    expect(within(screen.getByRole('link', { name: 'discord' })).getByTestId('DiscordIcon')).toBeInTheDocument();
  });
});

describe('Snow', () => {
  it('is off at first, and the button turns it on and off', async () => {
    renderWithRoute(<MainWindow />, '/');
    expect(screen.queryByTestId('snow')).not.toBeInTheDocument();
    expect(snowButton()).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(snowButton());
    expect(screen.getByTestId('snow')).toHaveStyle({ pointerEvents: 'none' });
    expect(snowButton()).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(snowButton());
    expect(screen.queryByTestId('snow')).not.toBeInTheDocument();
  });

  it('can be turned on from the phone menu', async () => {
    renderWithRoute(<MainWindow />, '/');
    await userEvent.click(screen.getByRole('button', { name: 'open navigation' }));
    await userEvent.click(phoneMenu().getByRole('button', { name: 'Let it snow' }));
    expect(screen.getByTestId('snow')).toBeInTheDocument();
  });

  it('is remembered in the browser', async () => {
    const { unmount } = renderWithRoute(<MainWindow />, '/');
    await userEvent.click(snowButton());
    unmount();

    renderWithRoute(<MainWindow />, '/');
    expect(screen.getByTestId('snow')).toBeInTheDocument();
  });

  it('moves, but not when the system asks for reduced motion', () => {
    const flake = () => screen.getByTestId('snow').querySelector('span')!;
    localStorage.setItem('snow', 'on');
    const { unmount } = renderWithRoute(<MainWindow />, '/');
    expect(flake().style.animation).toContain('snowFall');
    unmount();

    const matchMedia = window.matchMedia;
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query.includes('reduced-motion') });
    try {
      renderWithRoute(<MainWindow />, '/');
      expect(flake().style.animation).toBe('none');
    } finally {
      window.matchMedia = matchMedia;
    }
  });
});
