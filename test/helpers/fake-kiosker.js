// -----------------------------------------------------------------------------
// A fake Kiosker app, faithful to the API documentation (OpenAPI v1.3,
// https://swagger.kiosker.io/api/kiosker_1_3_0.json): same paths, methods,
// bodies, envelopes and status codes (401 wrong token, 403 IP filter, 400 on
// a wrong method or body, 200 + error: true on an unknown function).
//
// `fake.request` plugs into KioskerClient as its transport (unit tests);
// `fake.listen(port)` serves it over HTTP (the Docker sandbox test).
// -----------------------------------------------------------------------------

import http from 'node:http';

export const TOKEN = 'test-token-0123456789';
export const DEVICE_ID = 'A1D89309-0000-4000-8000-00000000C0DE';

/** GET /status of an iPad on battery, camera sensor on (fixture from the API examples). */
export function statusFixture(overrides = {}) {
  return {
    batteryLevel: 65,
    batteryState: 'Not Charging',
    model: 'iPad',
    osVersion: 'iPadOS 26.2',
    lastInteraction: '2026-12-01T09:50:00Z',
    lastMotion: '2026-12-01T09:59:30Z',
    ambientLight: 1.2,
    date: '2026-12-01T10:00:00Z',
    deviceId: DEVICE_ID,
    appName: 'Kiosker Pro',
    appVersion: '26.9.1 (287)',
    appStart: '2026-12-01T06:02:59Z',
    ...overrides,
  };
}

const GET = new Set(['ping', 'status', 'screensaver/state', 'blackout/state']);
const POST = new Set([
  'navigate/home',
  'navigate/refresh',
  'navigate/forward',
  'navigate/backward',
  'navigate/url',
  'print',
  'clear/cookies',
  'clear/cache',
  'clear/history',
  'screensaver/interact',
  'screensaver/state',
  'blackout',
]);

export class FakeKiosker {
  constructor({ token = TOKEN, status = statusFixture(), ipAllowed = true } = {}) {
    this.token = token;
    this.status = status;
    this.ipAllowed = ipAllowed;
    this.screensaver = { disabled: false, visible: false };
    this.blackout = null;
    this.url = 'https://start.example/';
    this.down = false; // no answer at all (iPad off, app closed)
    this.calls = []; // { method, fn, body }
    this.request = this.request.bind(this);
  }

  /** KioskerClient transport: (url, { method, headers, body }) → { status, body }. */
  async request(url, { method, headers, body }) {
    if (this.down) {
      throw new Error('connect EHOSTUNREACH');
    }
    const { status, json } = this.handle(new URL(url).pathname, method, headers, body);
    return { status, body: JSON.stringify(json) };
  }

  handle(pathname, method, headers, rawBody) {
    const fn = pathname.replace(/^\/api\/v1\//, '');
    const auth = headers.authorization ?? headers.Authorization;
    if (auth !== `Bearer ${this.token}`) {
      return { status: 401, json: { error: true, reason: 'Unauthorized', function: fn } };
    }
    if (!this.ipAllowed) {
      return { status: 403, json: { error: true, reason: 'IP not allowed', function: fn } };
    }
    if (!GET.has(fn) && !POST.has(fn)) {
      return { status: 200, json: { error: true, reason: `API function "${fn}" not defined.` } };
    }
    const allowed = (GET.has(fn) ? ['GET'] : []).concat(POST.has(fn) ? ['POST'] : []);
    if (!allowed.includes(method)) {
      return {
        status: 400,
        json: { error: true, reason: `Api function "${fn}" only available as ${allowed[0]}.` },
      };
    }
    let body = {};
    if (method === 'POST' && rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        return { status: 400, json: { error: true, reason: 'Invalid body.' } };
      }
    }
    this.calls.push({ method, fn, body });
    const ok = (extra = {}) => ({
      status: 200,
      json: { error: false, reason: null, function: fn, ...extra },
    });
    const missing = (field) => ({
      status: 400,
      json: { error: true, reason: `Missing mandatory field "${field}".`, function: fn },
    });
    switch (`${method} ${fn}`) {
      case 'GET ping':
        return ok();
      case 'GET status':
        return ok({ status: this.status });
      case 'GET screensaver/state':
        return ok({ screensaver: this.screensaver });
      case 'POST screensaver/state':
        if (typeof body.disabled !== 'boolean') return missing('disabled');
        this.screensaver = { ...this.screensaver, disabled: body.disabled };
        return ok();
      case 'POST screensaver/interact':
        this.screensaver = { ...this.screensaver, visible: false };
        return ok();
      case 'GET blackout/state':
        return ok({ blackout: this.blackout });
      case 'POST blackout':
        if (typeof body.visible !== 'boolean') return missing('visible');
        this.blackout = body.visible
          ? {
              background: '#000000',
              foreground: '#FFFFFF',
              expire: 86400,
              dismissible: false,
              ...body,
            }
          : null;
        return ok();
      case 'POST navigate/url':
        if (typeof body.url !== 'string') return missing('url');
        this.url = body.url;
        return ok();
      default:
        return ok();
    }
  }

  /** Serves the fake over HTTP; resolves the server. */
  listen(port = 0, host = '0.0.0.0') {
    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        if (this.down) {
          req.socket.destroy();
          return;
        }
        const { status, json } = this.handle(
          new URL(req.url, 'http://kiosk').pathname,
          req.method,
          req.headers,
          Buffer.concat(chunks).toString('utf8'),
        );
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(json));
      });
    });
    return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
  }
}

/** Routes requests to several fake kiosks by host (and port), unreachable otherwise. */
export function routeTo(kiosksByOrigin) {
  return async (url, options) => {
    const origin = new URL(url).origin;
    const kiosk = kiosksByOrigin[origin];
    if (!kiosk) {
      throw new Error('connect EHOSTUNREACH');
    }
    return kiosk.request(url, options);
  };
}
