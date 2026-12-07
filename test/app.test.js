// The integration end to end: fake Gladys (SDK) + fake Kiosker (API v1.3).

import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { FakeKiosker, DEVICE_ID, TOKEN, statusFixture } from './helpers/fake-kiosker.js';
import { createAll, createWorld, featureOf, HOST, ORIGIN } from './helpers/world.js';
import { MemoryStore } from '../src/store.js';

const DEVICE = `ext:test-integration:kiosker:${DEVICE_ID}`;

test('a configured iPad is discovered, with its states once added to Gladys', async () => {
  const world = await createWorld();
  const { fake } = world;
  assert.equal(fake.discoveredDevices.length, 1);
  const [device] = fake.discoveredDevices;
  assert.equal(device.external_id, DEVICE);
  assert.equal(device.name, `Kiosker iPad (${HOST})`);
  assert.equal(device.should_poll, false);
  assert.equal(featureOf(device, 'screensaver').name, 'Écran de veille'); // French by default
  assert.deepEqual(device.params, [
    { name: 'address', value: HOST },
    { name: 'app_version', value: '26.9.1 (287)' },
  ]);
  // Nothing published before the device exists in Gladys (it would be dropped).
  assert.equal(fake.states.length, 0);
  assert.deepEqual(fake.connectionStatus, { connected: true });

  await createAll(world);
  assert.equal(fake.lastState(`${DEVICE}:battery`), 65);
  assert.equal(fake.lastState(`${DEVICE}:charging`), 0);
  assert.equal(fake.lastState(`${DEVICE}:screensaver`), 1);
  assert.equal(fake.lastState(`${DEVICE}:blackout`), 0);
  assert.equal(fake.lastState(`${DEVICE}:motion`), 1);
  assert.equal(fake.lastState(`${DEVICE}:idle`), 10);
  assert.deepEqual(
    fake.transports.map(({ device_external_id: id, transport }) => [id, transport]),
    [[DEVICE, 'local']],
  );
  assert.ok(fake.widgetRefreshes.includes('kiosk'));
  await world.app.stop();
});

test('only changed states are published on the next read', async () => {
  const world = await createWorld();
  await createAll(world);
  const before = world.fake.states.length;
  await world.hub.pollAll();
  assert.equal(world.fake.states.length, before);
  world.kiosk.status = statusFixture({ batteryLevel: 64 });
  await world.hub.pollAll();
  assert.deepEqual(
    world.fake.states.slice(before).map((s) => [s.device_feature_external_id, s.state]),
    [[`${DEVICE}:battery`, 64]],
  );
  await world.app.stop();
});

test('the container polls the iPads on its own timer, without onPoll', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  try {
    const world = await createWorld({ timers: true });
    await createAll(world);
    world.kiosk.status = statusFixture({ batteryLevel: 40 });
    world.clock.now += 30000;
    mock.timers.tick(30000); // poll_interval: 30 s by default
    for (let i = 0; i < 20 && world.fake.lastState(`${DEVICE}:battery`) !== 40; i += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    assert.equal(world.fake.lastState(`${DEVICE}:battery`), 40);
    await world.app.stop();
  } finally {
    mock.timers.reset();
  }
});

test('an iPad that stops answering goes offline after two reads, then back online', async () => {
  const world = await createWorld();
  await createAll(world);
  const { fake, kiosk, hub } = world;
  kiosk.down = true;
  await hub.pollAll();
  assert.equal(fake.sceneEvents.length, 0, 'one missed read is not enough');
  await hub.pollAll();
  assert.deepEqual(fake.sceneEvents, [
    { key: 'tablet_availability_changed', data: { device: DEVICE, status: 'offline' } },
  ]);
  assert.equal(fake.transports.at(-1).transport, 'unreachable');
  // Unreachable is not a configuration problem: the connection stays green.
  assert.deepEqual(fake.connectionStatus, { connected: true });

  kiosk.down = false;
  await hub.pollAll();
  assert.deepEqual(fake.sceneEvents.at(-1).data, { device: DEVICE, status: 'online' });
  assert.equal(fake.transports.at(-1).transport, 'local');
  await world.app.stop();
});

test('a wrong token turns the connection red at once and flags the device', async () => {
  const world = await createWorld();
  await createAll(world);
  world.kiosk.token = 'regenerated-in-the-app';
  await world.hub.pollAll();
  const { connectionStatus, transports } = world.fake;
  assert.equal(connectionStatus.connected, false);
  assert.match(connectionStatus.message.fr, /kiosque 1 refuse le jeton/);
  assert.match(connectionStatus.message.de, /Kopiere es erneut/);
  assert.equal(transports.at(-1).transport, 'unreachable');
  assert.equal(transports.at(-1).degraded, true);
  await world.app.stop();
});

test('an IP filter refusing Gladys is explained', async () => {
  const kiosk = new FakeKiosker({ ipAllowed: false });
  const world = await createWorld({ kiosks: { [ORIGIN]: kiosk } });
  assert.equal(world.fake.connectionStatus.connected, false);
  assert.match(world.fake.connectionStatus.message.en, /IP whitelist/);
  await world.app.stop();
});

test('without any iPad the configuration page says what to enter', async () => {
  const world = await createWorld({ config: {} });
  assert.equal(world.fake.connectionStatus.connected, false);
  assert.match(world.fake.connectionStatus.message.fr, /jeton d'API/);
  assert.deepEqual(world.fake.discoveredDevices, []);
  const missing = await createWorld({ config: { kiosk_2_host: HOST } });
  assert.match(missing.fake.connectionStatus.message.en, /Kiosk 2 has no API token/);
});

test('an iPad seen before and off at startup keeps its device, reported offline', async () => {
  const store = new MemoryStore();
  const first = await createWorld({ store });
  await first.app.stop();
  const kiosk = new FakeKiosker();
  kiosk.down = true;
  const world = await createWorld({ store, kiosks: { [ORIGIN]: kiosk } });
  assert.equal(world.fake.discoveredDevices[0]?.external_id, DEVICE);
  assert.deepEqual(store.data[ORIGIN].deviceId, DEVICE_ID);
  assert.equal(JSON.stringify(store.data).includes(TOKEN), false, 'the token is never stored');
  await world.app.stop();
});

test('the switches and buttons drive the Kiosker API', async () => {
  const world = await createWorld();
  const [device] = await createAll(world);
  const { fake, kiosk } = world;
  const set = (key, value) => fake.setValue(device, featureOf(device, key), value);

  assert.deepEqual(await set('screensaver', 0), { success: true });
  assert.deepEqual(kiosk.calls.at(-4), {
    method: 'POST',
    fn: 'screensaver/state',
    body: { disabled: true },
  });
  assert.equal(fake.lastState(`${DEVICE}:screensaver`), 0, 're-read after the command');

  assert.deepEqual(await set('blackout', 1), { success: true });
  assert.equal(fake.lastState(`${DEVICE}:blackout`), 1);
  await set('blackout', 0);
  assert.equal(kiosk.blackout, null);

  for (const [key, fn] of [
    ['refresh', 'navigate/refresh'],
    ['home', 'navigate/home'],
    ['wake', 'screensaver/interact'],
  ]) {
    assert.deepEqual(await set(key, 1), { success: true });
    assert.ok(kiosk.calls.some((call) => call.fn === fn));
  }

  const readOnly = await set('battery', 1);
  assert.equal(readOnly.success, false);
  kiosk.down = true;
  const ack = await set('refresh', 1);
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /ne répond pas/);
  await world.app.stop();
});

test('"Test the connection" reports every iPad, red when one fails', async () => {
  const other = new FakeKiosker({ status: statusFixture({ deviceId: 'B2' }) });
  other.token = 'other-token';
  const world = await createWorld({
    config: {
      kiosk_1_host: HOST,
      kiosk_1_token: TOKEN,
      kiosk_2_host: '192.0.2.11:9000',
      kiosk_2_token: 'wrong',
    },
    kiosks: { [ORIGIN]: new FakeKiosker(), 'http://192.0.2.11:9000': other },
  });
  const failed = await world.fake.action('test_connection');
  assert.equal(failed.success, false);
  assert.match(failed.error.fr, /Kiosque 1 \(192\.0\.2\.10\) : OK \(Kiosker Pro 26\.9\.1/);
  assert.match(failed.error.fr, /Kiosque 2 \(192\.0\.2\.11:9000\) : jeton refusé/);

  await world.fake.configUpdated({ ...world.fake.config, kiosk_2_token: 'other-token' });
  const ok = await world.fake.action('test_connection');
  assert.equal(ok.success, true);
  assert.match(ok.data.message.en, /Kiosk 2 \(192\.0\.2\.11:9000\): OK/);
  assert.equal(world.fake.discoveredDevices.length, 2);
  await world.app.stop();
});

test('a normal reading cycle writes nothing at the info level', async (t) => {
  const world = await createWorld();
  await createAll(world);
  const lines = [];
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')));
  t.mock.method(console, 'error', (...args) => lines.push(args.join(' ')));
  await world.hub.pollAll();
  world.kiosk.status = statusFixture({ batteryLevel: 10 });
  await world.hub.pollAll();
  assert.deepEqual(lines, []);

  // A failure that repeats writes one line, and one when it is over.
  world.kiosk.down = true;
  await world.hub.pollAll();
  await world.hub.pollAll();
  await world.hub.pollAll();
  world.kiosk.down = false;
  await world.hub.pollAll();
  const warn = lines.filter((line) => line.includes('EHOSTUNREACH'));
  assert.equal(warn.length, 1, lines.join('\n'));
  assert.ok(lines.some((line) => /answering again/.test(line)));
  assert.equal(lines.join('\n').includes(TOKEN), false);
  await world.app.stop();
});

test('after a reconnection to Gladys every state is published again', async () => {
  const world = await createWorld();
  await createAll(world);
  const before = world.fake.states.length;
  await world.hub.resync();
  assert.ok(world.fake.states.length > before);
  await world.app.stop();
});

test('a configuration saved during a read does not freeze the kiosk', async () => {
  const world = await createWorld();
  await createAll(world);
  const { kiosk, hub, fake } = world;
  let release;
  const original = kiosk.request;
  kiosk.request = async (...args) => {
    await new Promise((resolve) => {
      release = resolve;
    });
    kiosk.request = original;
    return original(...args);
  };
  const pending = hub.pollAll();
  // Saving waits for the read in progress, which ends after the save started.
  const saved = fake.configUpdated({ ...fake.config, poll_interval: 60 });
  await new Promise((resolve) => setImmediate(resolve));
  release();
  await Promise.all([pending, saved]);
  kiosk.down = true;
  await hub.pollAll();
  await hub.pollAll();
  assert.equal(fake.transports.at(-1).transport, 'unreachable', 'still read after the save');
  await world.app.stop();
});

test('a kiosk removed from the configuration is no longer shown reachable', async () => {
  const world = await createWorld();
  await createAll(world);
  await world.fake.configUpdated({ language: 'fr' });
  assert.deepEqual(world.fake.transports.at(-1), {
    device_external_id: DEVICE,
    transport: 'unreachable',
  });
  await world.app.stop();
});

test('an offline iPad that starts refusing the token gets the reason on its badge', async () => {
  const world = await createWorld();
  await createAll(world);
  world.kiosk.down = true;
  await world.hub.pollAll();
  await world.hub.pollAll();
  assert.equal(world.fake.transports.at(-1).degraded, undefined);
  world.kiosk.down = false;
  world.kiosk.token = 'new';
  await world.hub.pollAll();
  assert.equal(world.fake.transports.at(-1).degraded, true);
  assert.match(world.fake.transports.at(-1).message.fr, /jeton/);
  await world.app.stop();
});

test('"Test the connection" stays red while a slot has no token', async () => {
  const world = await createWorld({
    config: { kiosk_1_host: HOST, kiosk_1_token: TOKEN, kiosk_2_host: '192.0.2.11' },
  });
  const ack = await world.fake.action('test_connection');
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /Kiosk 1 \(192\.0\.2\.10\): OK .* · Kiosk 2: no API token/);
  await world.app.stop();
});
