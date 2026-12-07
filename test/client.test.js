// The Kiosker API client against the fake app (documented answers and errors).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KioskerClient, KioskerError, ERROR_CODES, nodeRequest } from '../src/kiosker/client.js';
import { FakeKiosker, TOKEN, DEVICE_ID } from './helpers/fake-kiosker.js';

const clientFor = (kiosk, token = TOKEN) =>
  new KioskerClient({ baseUrl: 'http://192.0.2.10:8081', token, request: kiosk.request });

const rejectsWith = (promise, code) =>
  assert.rejects(promise, (err) => err instanceof KioskerError && err.code === code);

test('reads the status, the screensaver and the blackout', async () => {
  const kiosk = new FakeKiosker();
  const client = clientFor(kiosk);
  const status = await client.status();
  assert.equal(status.deviceId, DEVICE_ID);
  assert.equal(status.batteryLevel, 65);
  assert.deepEqual(await client.screensaverState(), { disabled: false, visible: false });
  assert.equal(await client.blackoutState(), null);
});

test('sends the documented bodies', async () => {
  const kiosk = new FakeKiosker();
  const client = clientFor(kiosk);
  await client.navigateUrl('https://example.com/');
  await client.setScreensaverDisabled(true);
  await client.showBlackout({ text: 'Hello', icon: undefined, expire: 600 });
  await client.hideBlackout();
  await client.refresh();
  await client.home();
  await client.interact();
  assert.deepEqual(
    kiosk.calls.map(({ fn, body }) => [fn, body]),
    [
      ['navigate/url', { url: 'https://example.com/' }],
      ['screensaver/state', { disabled: true }],
      ['blackout', { visible: true, text: 'Hello', expire: 600 }],
      ['blackout', { visible: false }],
      ['navigate/refresh', {}],
      ['navigate/home', {}],
      ['screensaver/interact', {}],
    ],
  );
});

test('tells a wrong token, an IP filter and a missing iPad apart', async () => {
  const kiosk = new FakeKiosker();
  await rejectsWith(clientFor(kiosk, 'wrong').status(), ERROR_CODES.AUTH);
  kiosk.ipAllowed = false;
  await rejectsWith(clientFor(kiosk).status(), ERROR_CODES.IP_FILTER);
  kiosk.down = true;
  await rejectsWith(clientFor(kiosk).status(), ERROR_CODES.UNREACHABLE);
});

test('an API refusal carries the reason given by Kiosker', async () => {
  const kiosk = new FakeKiosker();
  const client = clientFor(kiosk);
  await assert.rejects(client.call('POST', 'status'), (err) => {
    assert.equal(err.code, ERROR_CODES.REFUSED);
    assert.equal(err.reason, 'Api function "status" only available as GET.');
    return true;
  });
  // An unknown function is a 200 with error: true.
  await rejectsWith(client.call('GET', 'brightness'), ERROR_CODES.REFUSED);
  // Not JSON at all.
  const html = new KioskerClient({
    baseUrl: 'http://192.0.2.10:8081',
    token: TOKEN,
    request: async () => ({ status: 200, body: '<html></html>' }),
  });
  await rejectsWith(html.status(), ERROR_CODES.INVALID);
});

test('the Node transport talks HTTP to a real server (loopback)', async () => {
  const kiosk = new FakeKiosker();
  const server = await kiosk.listen(0, '127.0.0.1');
  try {
    const { port } = server.address();
    const client = new KioskerClient({ baseUrl: `http://127.0.0.1:${port}`, token: TOKEN });
    assert.equal((await client.status()).deviceId, DEVICE_ID);
    await client.navigateUrl('https://example.com/a?b=c');
    assert.equal(kiosk.url, 'https://example.com/a?b=c');
    await rejectsWith(
      new KioskerClient({ baseUrl: `http://127.0.0.1:${port}`, token: 'no' }).status(),
      ERROR_CODES.AUTH,
    );
    kiosk.down = true;
    await rejectsWith(client.status(), ERROR_CODES.UNREACHABLE);
  } finally {
    server.close();
  }
  // A closed port.
  await assert.rejects(
    nodeRequest('http://127.0.0.1:1/api/v1/status', {
      method: 'GET',
      headers: {},
      timeoutMs: 2000,
    }),
  );
});
