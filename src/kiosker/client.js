// -----------------------------------------------------------------------------
// Client of the local REST API of Kiosker (https://swagger.kiosker.io, v1.3).
//
// One instance per kiosk. Every call sends `Authorization: Bearer <token>` to
// `<baseUrl>/api/v1/<function>`; the API answers JSON `{ error, reason,
// function, ... }` with a status code: 401 wrong token, 403 client IP not in
// the IP filter, 400 invalid body, 404 unknown object, 409 setting managed by
// MDM. An unknown function is a 200 with `error: true`.
//
// node:http/https rather than fetch: with TLS enabled, Kiosker serves the
// self-signed certificate the user imported in the app, which fetch cannot
// accept without an extra dependency.
// -----------------------------------------------------------------------------

import http from 'node:http';
import https from 'node:https';

export const API_PATH = '/api/v1';
export const DEFAULT_PORT = 8081;
const DEFAULT_TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 256 * 1024;

/** Why a call failed: what the integration tells the user depends on it. */
export const ERROR_CODES = Object.freeze({
  UNREACHABLE: 'unreachable', // no answer: off, asleep, wrong address, app not running
  AUTH: 'auth', // 401: wrong token
  IP_FILTER: 'ip_filter', // 403: Gladys' address is not in the IP whitelist
  REFUSED: 'refused', // 400, 404, 409, or 200 with error: true
  INVALID: 'invalid', // an answer that is not the documented JSON
});

export class KioskerError extends Error {
  constructor(code, message, { status, reason } = {}) {
    super(message);
    this.name = 'KioskerError';
    this.code = code;
    this.status = status;
    this.reason = reason;
  }
}

/** The default transport: one HTTP(S) request, resolves `{ status, body }` (body as text). */
export function nodeRequest(url, { method, headers, body, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const lib = target.protocol === 'https:' ? https : http;
    const req = lib.request(
      target,
      {
        method,
        headers,
        timeout: timeoutMs,
        // Kiosker's TLS certificate is self-signed (imported by the user in
        // the app): the token still travels encrypted.
        rejectUnauthorized: false,
      },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_BODY_BYTES) {
            req.destroy(new Error('Response too large'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () =>
          resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }),
        );
        res.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new Error(`Timed out after ${timeoutMs} ms`)));
    req.on('error', reject);
    if (body !== undefined) {
      req.write(body);
    }
    req.end();
  });
}

export class KioskerClient {
  /**
   * @param {object} options
   * @param {string} options.baseUrl e.g. http://192.0.2.10:8081
   * @param {string} options.token API token generated in the Kiosker app
   * @param {Function} [options.request] transport (tests), defaults to nodeRequest
   * @param {number} [options.timeoutMs]
   */
  constructor({ baseUrl, token, request = nodeRequest, timeoutMs = DEFAULT_TIMEOUT_MS }) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = token;
    this.request = request;
    this.timeoutMs = timeoutMs;
  }

  async call(method, fn, payload) {
    const headers = { accept: 'application/json', authorization: `Bearer ${this.token}` };
    let body;
    if (method !== 'GET') {
      body = JSON.stringify(payload ?? {});
      headers['content-type'] = 'application/json';
      headers['content-length'] = Buffer.byteLength(body);
    }
    let response;
    try {
      response = await this.request(`${this.baseUrl}${API_PATH}/${fn}`, {
        method,
        headers,
        body,
        timeoutMs: this.timeoutMs,
      });
    } catch (err) {
      // The message of a network error never carries the token (it is a header).
      throw new KioskerError(ERROR_CODES.UNREACHABLE, err.message);
    }
    const { status } = response;
    let json;
    try {
      json = JSON.parse(response.body);
    } catch {
      json = undefined;
    }
    const reason = typeof json?.reason === 'string' && json.reason ? json.reason : undefined;
    if (status === 401) {
      throw new KioskerError(ERROR_CODES.AUTH, 'Token refused (401)', { status, reason });
    }
    if (status === 403) {
      throw new KioskerError(ERROR_CODES.IP_FILTER, 'IP address not allowed (403)', {
        status,
        reason,
      });
    }
    if ([400, 404, 409].includes(status)) {
      throw new KioskerError(ERROR_CODES.REFUSED, `${fn}: ${reason ?? `HTTP ${status}`}`, {
        status,
        reason,
      });
    }
    if (status !== 200) {
      throw new KioskerError(ERROR_CODES.INVALID, `${fn}: unexpected HTTP ${status}`, { status });
    }
    if (!json || typeof json !== 'object') {
      throw new KioskerError(ERROR_CODES.INVALID, `${fn}: the answer is not JSON`, { status });
    }
    if (json.error === true) {
      throw new KioskerError(ERROR_CODES.REFUSED, `${fn}: ${reason ?? 'refused'}`, {
        status,
        reason,
      });
    }
    return json;
  }

  /** GET status: battery, model, app, last interaction / motion, device clock. */
  async status() {
    const json = await this.call('GET', 'status');
    const status = json.status;
    if (!status || typeof status !== 'object' || typeof status.deviceId !== 'string') {
      throw new KioskerError(ERROR_CODES.INVALID, 'status: no device id in the answer');
    }
    return status;
  }

  /** GET screensaver/state → { visible: boolean|null, disabled: boolean }. */
  async screensaverState() {
    const json = await this.call('GET', 'screensaver/state');
    return json.screensaver ?? null;
  }

  /** GET blackout/state → the blackout shown, or null. */
  async blackoutState() {
    const json = await this.call('GET', 'blackout/state');
    return json.blackout ?? null;
  }

  navigateUrl(url) {
    return this.call('POST', 'navigate/url', { url });
  }

  refresh() {
    return this.call('POST', 'navigate/refresh');
  }

  home() {
    return this.call('POST', 'navigate/home');
  }

  /** Simulates a touch: hides the screensaver if it is shown. */
  interact() {
    return this.call('POST', 'screensaver/interact');
  }

  setScreensaverDisabled(disabled) {
    return this.call('POST', 'screensaver/state', { disabled: Boolean(disabled) });
  }

  /** Shows a blackout screen; only the fields given are sent (the app has defaults). */
  showBlackout(blackout) {
    const payload = { visible: true };
    for (const [key, value] of Object.entries(blackout ?? {})) {
      if (value !== undefined && value !== null) {
        payload[key] = value;
      }
    }
    return this.call('POST', 'blackout', payload);
  }

  hideBlackout() {
    return this.call('POST', 'blackout', { visible: false });
  }
}
