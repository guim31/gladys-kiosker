// -----------------------------------------------------------------------------
// Configuration: DEFAULT_CONFIG mirrors the manifest defaults
// (test/manifest.test.js checks it), normalizeConfig turns the raw form values
// into the list of kiosks to poll.
//
// The manifest has no list field: up to MAX_KIOSKS fixed slots, each an
// address (`kiosk_<n>_host`) and a token (`kiosk_<n>_token`, a secret field).
// The address takes an optional scheme and port: `192.0.2.10`,
// `192.0.2.10:8081`, `https://kiosk.example:8443` (TLS enabled in the app).
// -----------------------------------------------------------------------------

import { DEFAULT_PORT } from './kiosker/client.js';

export const MAX_KIOSKS = 4;
export const LANGUAGES = ['en', 'fr', 'de', 'es'];
export const MIN_POLL_SECONDS = 10;
export const MAX_POLL_SECONDS = 3600;

export const DEFAULT_CONFIG = Object.freeze({
  ...Object.fromEntries(Array.from({ length: MAX_KIOSKS }, (_, i) => [`kiosk_${i + 1}_host`, ''])),
  poll_interval: 30,
  language: 'fr',
});

/**
 * Parses one address field. Returns `{ baseUrl, label }` or null when empty,
 * `{ invalid: true }` when it cannot be an address.
 */
export function parseHost(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (text === '') {
    return null;
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `http://${text}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return { invalid: true };
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password ||
    (url.pathname !== '/' && url.pathname !== '') ||
    url.search ||
    url.hash
  ) {
    return { invalid: true };
  }
  const port = url.port ? Number(url.port) : DEFAULT_PORT;
  const host = url.hostname.includes(':')
    ? `[${url.hostname.replace(/^\[|\]$/g, '')}]`
    : url.hostname;
  return {
    baseUrl: `${url.protocol}//${host}:${port}`,
    // What the user sees in messages and the device name: no scheme, default port hidden.
    label: port === DEFAULT_PORT ? host : `${host}:${port}`,
    tls: url.protocol === 'https:',
  };
}

function clampInteger(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(number)));
}

/**
 * @returns {{ kiosks: Array<{slot, baseUrl, label, tls, token}>, invalid: number[],
 *   missingToken: number[], pollSeconds: number, language: string }}
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULT_CONFIG, ...(raw ?? {}) };
  const kiosks = [];
  const invalid = [];
  const missingToken = [];
  const seen = new Set();
  for (let slot = 1; slot <= MAX_KIOSKS; slot += 1) {
    const parsed = parseHost(config[`kiosk_${slot}_host`]);
    if (!parsed) {
      continue;
    }
    if (parsed.invalid) {
      invalid.push(slot);
      continue;
    }
    const token =
      typeof config[`kiosk_${slot}_token`] === 'string' ? config[`kiosk_${slot}_token`].trim() : '';
    if (!token) {
      missingToken.push(slot);
      continue;
    }
    if (seen.has(parsed.baseUrl)) {
      continue; // the same address twice: one kiosk
    }
    seen.add(parsed.baseUrl);
    kiosks.push({ slot, ...parsed, token });
  }
  return {
    kiosks,
    invalid,
    missingToken,
    pollSeconds: clampInteger(
      config.poll_interval,
      MIN_POLL_SECONDS,
      MAX_POLL_SECONDS,
      DEFAULT_CONFIG.poll_interval,
    ),
    language: LANGUAGES.includes(config.language) ? config.language : DEFAULT_CONFIG.language,
  };
}
