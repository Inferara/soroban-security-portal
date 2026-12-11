import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';

vi.mock('@monaco-editor/react', () => ({
  default: () => <div data-testid="monaco-editor" />,
}));

vi.mock('../../../../../contexts/ThemeContext', () => ({
  useTheme: () => ({ themeMode: 'light' }),
}));

vi.mock('../../../../../environments/environment', () => ({
  environment: { ideUrl: 'https://ide.example.test' },
}));

vi.mock('../../../../../api/dev-tools/dev-tools-api', () => ({
  getVersions: vi.fn(),
  getFixtures: vi.fn(),
  compileRust: vi.fn(),
  disassembleAddress: vi.fn(),
  disassembleFixture: vi.fn(),
  disassembleUpload: vi.fn(),
  isLikelyContractAddress: (a: string) => /^C[A-Z2-7]{55}$/.test(a),
}));

import { DevTools } from '../dev-tools';
import { getVersions, getFixtures, disassembleAddress } from '../../../../../api/dev-tools/dev-tools-api';

const ADDRESS = 'CAQQR5SWBXKIGZKPBZDH3KM5GQ5GUTPKB7JAFCINLZBC5WXPJKRG3IM7';

const renderAt = (search: string) => {
  window.history.replaceState(null, '', `/dev-tools${search}`);
  return render(
    <BrowserRouter>
      <DevTools />
    </BrowserRouter>,
  );
};

const selectedTab = () => screen.getByRole('tab', { selected: true });

describe('DevTools tabs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getVersions).mockResolvedValue({ available: ['0.3.0'], current: '0.3.0', compile_enabled: true } as never);
    vi.mocked(getFixtures).mockResolvedValue({ fixtures: [] } as never);
    vi.mocked(disassembleAddress).mockReturnValue(new Promise(() => {}));
  });

  it('lists the IDE first and Compile Rust last', () => {
    renderAt('');
    const labels = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(labels).toEqual(['IDE', 'Upload WASM', 'By Address', 'Samples', 'Compile Rust']);
  });

  it('opens on the IDE when no tab is named', () => {
    renderAt('');
    expect(selectedTab()).toHaveTextContent('IDE');
    expect(screen.getByTitle('Stellar Security Portal IDE')).toBeInTheDocument();
  });

  it('opens on the IDE even if an older visit stored another tab', () => {
    localStorage.setItem('devtools.mode', '0');
    renderAt('');
    expect(selectedTab()).toHaveTextContent('IDE');
  });

  it.each([
    ['?mode=compile', 'Compile Rust'],
    ['?mode=upload', 'Upload WASM'],
    ['?mode=address', 'By Address'],
    ['?mode=samples', 'Samples'],
    ['?mode=ide', 'IDE'],
  ])('a link with %s opens %s', (search, label) => {
    renderAt(search);
    expect(selectedTab()).toHaveTextContent(label);
  });

  it('a link to a compile tab does not load the IDE frame', () => {
    renderAt('?mode=compile&version=0.3.0');
    expect(screen.queryByTitle('Stellar Security Portal IDE')).not.toBeInTheDocument();
  });

  it('a shared address link opens By Address and runs it', async () => {
    renderAt(`?mode=address&address=${ADDRESS}&network=mainnet`);
    expect(selectedTab()).toHaveTextContent('By Address');
    await waitFor(() => expect(disassembleAddress).toHaveBeenCalledWith(ADDRESS, 'mainnet', '0.3.0', false, expect.anything()));
  });

  it('a link does not run under another tab if the visitor switched before metadata loaded', async () => {
    let resolveVersions: (v: unknown) => void = () => {};
    vi.mocked(getVersions).mockReturnValue(new Promise((r) => (resolveVersions = r)) as never);
    renderAt(`?address=${ADDRESS}&network=mainnet`);
    expect(selectedTab()).toHaveTextContent('By Address');

    fireEvent.click(screen.getByRole('tab', { name: 'Compile Rust' }));
    resolveVersions({ available: ['0.3.0'], current: '0.3.0', compile_enabled: true });
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('v0.3.0'));

    expect(disassembleAddress).not.toHaveBeenCalled();
    expect(selectedTab()).toHaveTextContent('Compile Rust');
    expect(new URLSearchParams(window.location.search).get('mode')).toBe('compile');
  });

  it('switching tabs cancels a run in flight, so its result does not land on the new tab', async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(disassembleAddress).mockImplementation((_a, _n, _v, _s, sig) => {
      signal = sig;
      return new Promise((_, reject) =>
        sig?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))),
      );
    });
    renderAt(`?address=${ADDRESS}&network=mainnet`);
    await waitFor(() => expect(screen.getByText(/Working…/)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: 'Samples' }));

    expect(signal?.aborted).toBe(true);
    await waitFor(() => expect(screen.queryByText(/Working…/)).not.toBeInTheDocument());
    expect(selectedTab()).toHaveTextContent('Samples');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('an unknown mode falls back to the IDE', () => {
    renderAt('?mode=nope');
    expect(selectedTab()).toHaveTextContent('IDE');
  });

  it('clicking a tab names it in the URL and Copy link shares it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderAt('');
    await waitFor(() => expect(getVersions).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('tab', { name: 'Compile Rust' }));
    expect(selectedTab()).toHaveTextContent('Compile Rust');
    await waitFor(() => expect(new URLSearchParams(window.location.search).get('mode')).toBe('compile'));

    fireEvent.click(screen.getByRole('button', { name: /copy link/i }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('mode=compile'));
  });

  it('the intro line leads with the IDE', () => {
    renderAt('');
    expect(screen.getByText(/^Write, test, audit and deploy Soroban contracts in the IDE, or compile/)).toBeInTheDocument();
  });
});
