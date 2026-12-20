import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { downloadParishFeed } from '../lib/parish-feed.mjs';
import {
  EXIT_ACCESS_REFUSED, describeNetworkError, isCdnRefusal, isNoAnswer, isSiteAccessError
} from '../lib/site-access.mjs';

const codeError = (code, message = `connect ${code} 88.223.87.10:443`) => Object.assign(new Error(message), { code });
// What undici throws when every CDN edge times out on IPv4 and IPv6 has no route (seen 2026-12-20).
const refusedRunner = () => new TypeError('fetch failed', {
  cause: Object.assign(new AggregateError([
    codeError('ETIMEDOUT'), codeError('ENETUNREACH', 'connect ENETUNREACH 2a02:4780:5e:1::1:443')
  ]), { code: 'ETIMEDOUT' })
});
const cdn = (status, headers = {}) => new Response(status === 307 ? null : 'denied', {
  status, headers: { server: 'hcdn', ...headers }
});

test('the cause of "fetch failed" and every address of an AggregateError reach the error text', () => {
  const text = describeNetworkError(refusedRunner());
  assert.match(text, /^fetch failed \(/);
  assert.match(text, /ETIMEDOUT: connect ETIMEDOUT 88\.223\.87\.10:443/);
  assert.match(text, /ENETUNREACH: connect ENETUNREACH 2a02:4780:5e:1::1:443/);
  assert.equal(describeNetworkError(new Error('Parish feed: invalid event id')), 'Parish feed: invalid event id');
});

test('only "no answer" network failures count as a refused runner', () => {
  assert.equal(isNoAnswer(refusedRunner()), true);
  assert.equal(isNoAnswer(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), true);
  for (const code of ['ECONNRESET', 'ECONNREFUSED', 'UND_ERR_CONNECT_TIMEOUT', 'EAI_AGAIN']) {
    assert.equal(isNoAnswer(new TypeError('fetch failed', { cause: codeError(code) })), true, code);
  }
  for (const cause of [codeError('ENOTFOUND'), codeError('CERT_HAS_EXPIRED'), new Error('unexpected redirect')]) {
    assert.equal(isNoAnswer(new TypeError('fetch failed', { cause })), false, cause.message);
  }
  assert.equal(isNoAnswer(new SyntaxError('Unexpected token <')), false);
});

test('403, 307 and 429 are a refusal only when the Hostinger CDN sent them', () => {
  for (const status of [403, 307, 429]) assert.equal(isCdnRefusal(cdn(status)), true, String(status));
  for (const status of [200, 404, 500, 502, 503, 504]) assert.equal(isCdnRefusal(cdn(status)), false, String(status));
  assert.equal(isCdnRefusal(new Response('denied', { status: 403, headers: { server: 'LiteSpeed' } })), false);
});

test('a refused runner is marked with the host and the reason; real faults are not', async () => {
  const refusals = [
    [async () => { throw refusedRunner(); }, /no answer from bukiski-hram\.net: fetch failed \(ETIMEDOUT: .*ENETUNREACH: /],
    [async () => cdn(403), /bukiski-hram\.net refused this runner: HTTP 403, server hcdn/],
    [async () => cdn(307, { location: '/challenge' }), /refused this runner: HTTP 307, server hcdn/],
    [async () => cdn(429), /refused this runner: HTTP 429/],
    [async (_, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
      /no answer from bukiski-hram\.net: Parish feed download timed out/]
  ];
  for (const [fetchImpl, message] of refusals) {
    await assert.rejects(downloadParishFeed({ fetchImpl, timeoutMs: 20 }),
      error => isSiteAccessError(error) && message.test(error.message));
  }
  const faults = [
    [async () => cdn(503), /HTTP 200 from the fixed source \(HTTP 503\)/],
    [async () => new Response('denied', { status: 403, headers: { server: 'LiteSpeed' } }), /\(HTTP 403\)/],
    [async () => Response.redirect('https://example.invalid/', 302), /\(HTTP 302\)/],
    [async () => { throw new TypeError('fetch failed', { cause: codeError('CERT_HAS_EXPIRED', 'certificate has expired') }); },
      /download failed: fetch failed \(CERT_HAS_EXPIRED: certificate has expired\)/]
  ];
  for (const [fetchImpl, message] of faults) {
    await assert.rejects(downloadParishFeed({ fetchImpl }), error => !isSiteAccessError(error) && message.test(error.message));
  }
});

// Runs the real command with fetch replaced before it loads: no network is used, no file is written.
function runSync(fetchSource, env = {}) {
  const preload = `data:text/javascript,${encodeURIComponent(`globalThis.fetch = ${fetchSource};`)}`;
  return spawnSync(process.execPath, ['--import', preload, fileURLToPath(new URL('../sync-schedule.mjs', import.meta.url))], {
    env: { ...process.env, SIMULATE_REFUSED_RUNNER: '', ...env }, encoding: 'utf8', timeout: 30000
  });
}

test('the import command exits with the "refused runner" code only for refusals', () => {
  const timeout = `async (url) => { throw new TypeError('fetch failed', { cause: Object.assign(
    new Error('connect ETIMEDOUT ' + new URL(url).hostname + ':443'), { code: 'ETIMEDOUT' }) }); }`;
  const refused = runSync(timeout);
  assert.equal(refused.status, EXIT_ACCESS_REFUSED, refused.stderr);
  assert.match(refused.stderr, /Parish feed unreachable from this runner\. Parish feed: no answer from bukiski-hram\.net: fetch failed \(ETIMEDOUT: connect ETIMEDOUT bukiski-hram\.net:443\)/);

  // simulate_refused_runner downloads from an unroutable address instead of the live site.
  const simulated = runSync(timeout, { SIMULATE_REFUSED_RUNNER: 'true' });
  assert.equal(simulated.status, EXIT_ACCESS_REFUSED, simulated.stderr);
  assert.match(simulated.stderr, /connect ETIMEDOUT 192\.0\.2\.1:443/);

  const outage = runSync(`async () => new Response('busy', { status: 503, headers: { server: 'hcdn' } })`);
  assert.equal(outage.status, 1, outage.stderr);
  assert.match(outage.stderr, /Parish feed: download did not return HTTP 200 from the fixed source \(HTTP 503\)/);
});
