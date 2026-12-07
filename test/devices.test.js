// Snapshot -> states, against the API's documented values.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDevice, buildStates, deviceIdFromExternalId, NAMES } from '../src/devices.js';
import { DEVICE_ID, statusFixture } from './helpers/fake-kiosker.js';

const gladys = createFakeGladys();
const ID = `ext:test-integration:kiosker:${DEVICE_ID}`;
const options = { now: Date.parse('2030-01-01T00:00:00Z'), motionWindowMs: 60000 };

const statesOf = (snapshot) =>
  Object.fromEntries(
    buildStates(gladys, snapshot, options).map((s) => [
      s.device_feature_external_id.slice(ID.length + 1),
      s.state,
    ]),
  );

test('a documented status gives every state', () => {
  assert.deepEqual(
    statesOf({
      status: statusFixture(),
      screensaver: { disabled: true, visible: null },
      blackout: { visible: true, text: 'Kiosk Closed' },
    }),
    { battery: 65, charging: 0, screensaver: 0, blackout: 1, motion: 1, idle: 10 },
  );
});

test('times are read on the iPad clock, not on the Gladys one', () => {
  // `options.now` is in 2030: only status.date counts.
  const states = statesOf({
    status: statusFixture({ lastMotion: '2026-12-01T09:58:00Z' }),
    blackout: null,
  });
  assert.equal(states.motion, 0, 'motion two minutes ago is over');
  assert.equal(states.idle, 10);
  assert.equal(states.blackout, 0);
});

test('unknown values are left unpublished', () => {
  const states = statesOf({
    status: statusFixture({
      batteryLevel: 0,
      batteryState: 'Unknown',
      lastMotion: undefined,
      ambientLight: null,
    }),
  });
  assert.deepEqual(states, { idle: 10 });
  // Camera sensor on, never any motion.
  assert.equal(statesOf({ status: statusFixture({ lastMotion: '' }) }).motion, 0);
  // Plugged in and full counts as charging (on mains).
  assert.equal(statesOf({ status: statusFixture({ batteryState: 'Fully Charged' }) }).charging, 1);
});

test('the device carries the feature names of the chosen language', () => {
  const device = buildDevice(gladys, { deviceId: DEVICE_ID, label: '192.0.2.10' }, 'de');
  assert.equal(device.external_id, ID);
  assert.deepEqual(
    device.features.map((f) => f.name),
    Object.values(NAMES.de),
  );
  assert.equal(deviceIdFromExternalId(gladys, `${ID}:battery`), DEVICE_ID);
  assert.equal(deviceIdFromExternalId(gladys, 'ext:other:kiosker:x'), undefined);
});
