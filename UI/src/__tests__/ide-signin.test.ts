import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

// public/ide-signin.html is not part of the app's bundle: the IDE loads it in a hidden frame.
const script = readFileSync('public/ide-signin.js', 'utf8');
const page = readFileSync('public/ide-signin.html', 'utf8');
const nginx = readFileSync('nginx.template.conf', 'utf8');

const IDE = 'https://ide.example';
const KEY = 'oidc.user:https://portal.example/api/v1/connect:Portal';
const TOKEN = 'the-portal-token';
const user = (id: string, expiresIn = 600) =>
  JSON.stringify({ access_token: TOKEN, expires_at: Date.now() / 1000 + expiresIn, profile: { id } });

function open({ stored = null as string | null, framed = true, answer = { ok: true, json: async () => ({ code: 'c0de', loginId: 7 }) } as unknown } = {}) {
  const store: Record<string, string | null> = { [KEY]: stored };
  const listeners: Record<string, (event: unknown) => void> = {};
  const parent = { postMessage: vi.fn() };
  const win: Record<string, unknown> = {
    env: { API_URL: 'https://portal.example', CLIENT_ID: 'Portal', IDE_URL: `${IDE}/` },
    localStorage: { getItem: (key: string) => store[key] ?? null },
    addEventListener: (name: string, listener: (event: unknown) => void) => { listeners[name] = listener; },
  };
  win.parent = framed ? parent : win;
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  new Function('window', 'fetch', script)(win, fetch);
  return {
    store, parent, fetch, listeners,
    ask: (data: unknown, from: { origin?: string; source?: unknown } = {}) =>
      listeners.message({ data, origin: from.origin ?? IDE, source: 'source' in from ? from.source : parent }),
    sent: () => parent.postMessage.mock.calls,
  };
}

const CODE = { type: 'code', request: 'r1', challenge: 'the-challenge' };

describe('the page that tells the IDE who is signed in', () => {
  afterEach(() => vi.useRealTimers());

  it('says who is signed in, to the IDE only', () => {
    const frame = open({ stored: user('7') });
    frame.ask({ type: 'who' });
    expect(frame.sent()).toEqual([[{ type: 'user', id: '7' }, IDE]]);
  });

  it.each([['nobody', null], ['an expired sign-in', user('7', -1)], ['something else', '{"a":1}'], ['no JSON', '{']])(
    'says nobody is signed in for %s', (_name, stored) => {
      const frame = open({ stored });
      frame.ask({ type: 'who' });
      expect(frame.sent()).toEqual([[{ type: 'user', id: null }, IDE]]);
    });

  it('asks the portal for a code and passes on the code, never the token', async () => {
    const frame = open({ stored: user('7') });
    frame.ask(CODE);
    await vi.waitFor(() => expect(frame.sent()).toHaveLength(1));
    expect(frame.sent()[0]).toEqual([{ type: 'code', request: 'r1', id: '7', code: 'c0de' }, IDE]);
    const [url, init] = frame.fetch.mock.calls[0];
    expect(url).toBe('https://portal.example/api/v1/connect/ide-code');
    expect(JSON.parse(init.body as string)).toEqual({ clientId: 'stellar-ide', codeChallenge: 'the-challenge', codeChallengeMethod: 'S256' });
    expect(JSON.stringify(frame.sent())).not.toContain(TOKEN);
  });

  it.each([['refused', { ok: false, json: async () => ({}) }], ['unreachable', new Error('offline')]])(
    'answers without a code when the portal is %s', async (_name, answer) => {
      const frame = open({ stored: user('7'), answer });
      frame.ask(CODE);
      await vi.waitFor(() => expect(frame.sent()).toHaveLength(1));
      expect(frame.sent()[0][0].code).toBeNull();
    });

  it('asks for no code when nobody is signed in', () => {
    const frame = open();
    frame.ask(CODE);
    expect(frame.fetch).not.toHaveBeenCalled();
    expect(frame.sent()[0][0]).toEqual({ type: 'code', request: 'r1', id: null, code: null });
  });

  it('ignores another origin, and another window of the IDE', () => {
    const frame = open({ stored: user('7') });
    for (const from of [{ origin: 'https://other.example' }, { origin: 'https://ide.example.other.example' }, { origin: 'null' }, { source: {} }]) {
      frame.ask({ type: 'who' }, from);
      frame.ask(CODE, from);
    }
    frame.ask(null);
    frame.ask('who');
    expect(frame.sent()).toEqual([]);
    expect(frame.fetch).not.toHaveBeenCalled();
  });

  it('says so when somebody signs out or another person signs in, but not for a renewed token', () => {
    const frame = open({ stored: user('7') });
    frame.ask({ type: 'who' });
    frame.store[KEY] = user('7', 3600);
    frame.listeners.storage({ key: KEY });
    frame.listeners.storage({ key: 'theme' });
    expect(frame.sent()).toHaveLength(1);
    frame.store[KEY] = null;
    frame.listeners.storage({ key: KEY });
    frame.store[KEY] = user('8');
    frame.listeners.storage({ key: KEY });
    frame.store[KEY] = null;
    frame.listeners.storage({ key: null });
    expect(frame.sent().slice(1).map(([message]) => message.id)).toEqual([null, '8', null]);
  });

  it('does nothing when opened by itself', () => {
    expect(open({ framed: false }).listeners).toEqual({});
  });

  it('may be framed by the IDE and this site only, is never stored, and has no script in the page itself', () => {
    const block = nginx.match(/location ~ [^\n]*ide-signin[^{]*\{([^}]*)\}/)?.[1] ?? '';
    expect(block).toContain('add_header Cache-Control "no-store" always;');
    expect(block).toContain(
      `add_header Content-Security-Policy "default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' https://ide.stellarsecurityportal.com" always;`,
    );
    expect(page.match(/<script(?! src=)/g)).toBeNull();
    expect(page).not.toMatch(/http-equiv/i);
    expect(script).not.toMatch(/postMessage\([^)]*'\*'/);
  });
});
