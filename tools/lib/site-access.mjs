/**
 * Tells "the Hostinger CDN did not let this GitHub runner in" apart from a real
 * failure of the parish feed.
 *
 * bukiski-hram.net is served through the Hostinger CDN (header `server: hcdn`).
 * Since December the CDN now and then refuses individual GitHub runners: DNS
 * gives the usual US edges, but none of them answers the runner's TCP
 * connection (ETIMEDOUT on IPv4, ENETUNREACH on IPv6), or the CDN answers
 * 403/307/429 instead of the file. Other runners pass in the same minute, a
 * second try on the same runner fails again. The schedule workflow therefore
 * repeats the import on a fresh runner (job refresh-retry). 5xx, other statuses
 * and invalid data are still real failures.
 */

/** Exit code of tools/sync-schedule.mjs when only access was refused (EX_TEMPFAIL). */
export const EXIT_ACCESS_REFUSED = 75;

/** HTTP answers the CDN gives a client it does not trust: forbidden, a challenge redirect, rate limiting. */
const REFUSAL_STATUSES = new Set([403, 307, 429]);

/** Network errors that mean "no answer at all": the connection was not accepted, reset or never answered. */
const NO_ANSWER_CODES = new Set([
  'ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'EPIPE', 'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_SOCKET'
]);

export class SiteAccessError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'SiteAccessError';
    this.code = 'SITE_ACCESS_REFUSED';
  }
}

export const isSiteAccessError = error => error?.code === 'SITE_ACCESS_REFUSED';

/** undici reports "fetch failed" and keeps the reason in error.cause; with several addresses it is an AggregateError. */
function networkCauses(error) {
  const cause = error?.cause;
  if (!cause || typeof cause !== 'object') return [];
  return Array.isArray(cause.errors) && cause.errors.length ? cause.errors : [cause];
}

/** "fetch failed (ETIMEDOUT: connect ETIMEDOUT 88.223.87.10:443; ENETUNREACH: …)" instead of a bare "fetch failed". */
export function describeNetworkError(error) {
  const message = String(error?.message || error);
  const parts = networkCauses(error)
    .map(item => [item?.code, item?.message].filter(Boolean).join(': ') || String(item))
    .filter(part => part && !message.includes(part));
  return parts.length ? `${message} (${[...new Set(parts)].join('; ')})` : message;
}

/** True when fetch got no HTTP answer for network reasons, not because of a TLS, DNS name or protocol problem. */
export function isNoAnswer(error) {
  if (error?.name === 'TimeoutError') return true;
  if (!(error instanceof TypeError)) return false;
  const causes = networkCauses(error);
  return causes.length > 0 && causes.every(item => NO_ANSWER_CODES.has(item?.code));
}

/** A 403, 307 or 429 that the Hostinger CDN itself sent. */
export function isCdnRefusal(response) {
  return REFUSAL_STATUSES.has(response?.status) && /\bhcdn\b/i.test(response.headers?.get?.('server') || '');
}
