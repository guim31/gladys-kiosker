// Scene actions: one success and one failure (red, ack.success false) each.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_ID } from './helpers/fake-kiosker.js';
import { createAll, createWorld } from './helpers/world.js';

const DEVICE = `ext:test-integration:kiosker:${DEVICE_ID}`;

async function world() {
  const w = await createWorld();
  await createAll(w);
  return w;
}

const CASES = [
  ['load_url', { url: 'https://example.com/menu' }, 'navigate/url'],
  ['reload', {}, 'navigate/refresh'],
  ['go_home', {}, 'navigate/home'],
  ['wake_up', {}, 'screensaver/interact'],
  ['show_message', { text: 'Dinner is ready', duration: 5, dismissible: true }, 'blackout'],
  ['hide_message', {}, 'blackout'],
];

for (const [key, fields, fn] of CASES) {
  test(`scene action ${key}: success, then a failure in red`, async () => {
    const w = await world();
    const ok = await w.fake.sceneAction(key, { device: DEVICE, ...fields });
    assert.equal(ok.success, true, JSON.stringify(ok));
    assert.equal(w.kiosk.calls.filter((call) => call.fn === fn).length, 1);

    w.kiosk.down = true;
    const failed = await w.fake.sceneAction(key, { device: DEVICE, ...fields });
    assert.equal(failed.success, false);
    assert.match(failed.error.fr, /ne répond pas/);
    await w.app.stop();
  });
}

test('show_message sends the text, the duration and a Close button in the chosen language', async () => {
  const w = await world();
  await w.fake.sceneAction('show_message', { device: DEVICE, text: '  Hello  ', duration: 5 });
  assert.deepEqual(w.kiosk.calls.find((call) => call.fn === 'blackout').body, {
    visible: true,
    text: 'Hello',
    icon: 'info.circle.fill',
    expire: 300,
    dismissible: true,
    buttonText: 'Fermer',
  });
  assert.equal(w.fake.lastState(`${DEVICE}:blackout`), 1);
  await w.app.stop();
});

test('invalid fields fail before calling the iPad', async () => {
  const w = await world();
  const badUrl = await w.fake.sceneAction('load_url', {
    device: DEVICE,
    url: 'javascript:alert(1)',
  });
  assert.equal(badUrl.success, false);
  assert.match(badUrl.error.es, /http:\/\/ o https:\/\//);
  const noText = await w.fake.sceneAction('show_message', { device: DEVICE, text: ' ' });
  assert.equal(noText.success, false);
  const unknown = await w.fake.sceneAction('reload', { device: 'ext:test-integration:kiosker:X' });
  assert.equal(unknown.success, false);
  assert.match(unknown.error.en, /not configured/);
  const none = await w.fake.sceneAction('reload', {});
  assert.equal(none.success, false);
  assert.equal(w.kiosk.calls.filter((call) => call.method === 'POST').length, 0);
  await w.app.stop();
});
