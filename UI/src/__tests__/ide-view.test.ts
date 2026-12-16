import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// public/ide-view.html is not part of the app's bundle: the IDE loads it in a hidden frame.
const script = readFileSync('public/ide-view.js', 'utf8');
const page = readFileSync('public/ide-view.html', 'utf8');
const nginx = readFileSync('nginx.template.conf', 'utf8');

const run = ({ gaId = 'G-TEST', framed = true } = {}) => {
  const win: Record<string, unknown> = { env: { GA_ID: gaId } };
  win.top = framed ? {} : win;
  const doc = document.implementation.createHTMLDocument('IDE (full screen)');
  new Function('window', 'document', script)(win, doc);
  const calls = ((win.dataLayer as ArrayLike<unknown>[]) ?? []).map((call) => Array.from(call));
  return { calls, sources: [...doc.querySelectorAll('script')].map((s) => s.src) };
};

describe('the page that counts visits to the full screen IDE', () => {
  it("reports the IDE's address and nothing else, with the portal's tag", () => {
    const { calls, sources } = run();
    expect(sources).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-TEST']);
    expect(calls.map(([name]) => name)).toEqual(['consent', 'js', 'config']);
    expect(calls[2]).toEqual(['config', 'G-TEST', {
      page_location: 'https://ide.stellarsecurityportal.com/',
      page_title: 'IDE (full screen)',
      page_referrer: '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    }]);
  });

  it('counts nothing without a tag, or when the page is opened by itself', () => {
    expect(run({ gaId: '' })).toEqual({ calls: [], sources: [] });
    expect(run({ framed: false })).toEqual({ calls: [], sources: [] });
  });

  it('may be framed by the IDE only, and has no script in the page itself', () => {
    const policy = nginx.match(/Content-Security-Policy "([^"]+)"/)?.[1] ?? '';
    expect(policy).toMatch(/^default-src 'none'; script-src 'self' https:\/\/www\.googletagmanager\.com; /);
    expect(policy).toMatch(/; frame-ancestors https:\/\/ide\.stellarsecurityportal\.com$/);
    expect(page.match(/<script(?! src=)/g)).toBeNull();
  });
});
