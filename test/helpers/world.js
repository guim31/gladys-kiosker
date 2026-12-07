// A connected integration against the SDK's fake Gladys and fake kiosks.

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../../src/app.js';
import { MemoryStore } from '../../src/store.js';
import { FakeKiosker, TOKEN, routeTo } from './fake-kiosker.js';

export const HOST = '192.0.2.10';
export const ORIGIN = `http://${HOST}:8081`;

/**
 * @param {object} [options]
 * @param {object} [options.config] configuration values (default: one kiosk at HOST)
 * @param {object} [options.kiosks] origin → FakeKiosker (default: one at ORIGIN)
 * @param {object} [options.store] MemoryStore
 * @param {boolean} [options.timers]
 */
export async function createWorld({
  config = { kiosk_1_host: HOST, kiosk_1_token: TOKEN },
  kiosks,
  store = new MemoryStore(),
  devices = [],
  timers = false,
  clock = { now: Date.parse('2026-12-01T10:00:00Z') },
} = {}) {
  const fakes = kiosks ?? { [ORIGIN]: new FakeKiosker() };
  const gladys = createFakeGladys({ config, devices });
  const app = registerHandlers(gladys, {
    store,
    request: routeTo(fakes),
    timers,
    now: () => clock.now,
  });
  await gladys.connect();
  await app.ready;
  return {
    gladys,
    fake: gladys.fake,
    app,
    hub: app.hub,
    kiosks: fakes,
    kiosk: fakes[ORIGIN],
    store,
    clock,
  };
}

/** The user clicks "Add" on every discovered device. */
export async function createAll(world) {
  for (const device of world.fake.discoveredDevices) {
    await world.fake.deviceCreated(structuredClone(device));
  }
  return world.fake.devices;
}

export const featureOf = (device, key) =>
  device.features.find((feature) => feature.external_id.endsWith(`:${key}`));
