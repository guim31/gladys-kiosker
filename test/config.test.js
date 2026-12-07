import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, parseHost } from '../src/config.js';

test('an address takes an optional scheme and port', () => {
  assert.deepEqual(parseHost('192.0.2.10'), {
    baseUrl: 'http://192.0.2.10:8081',
    label: '192.0.2.10',
    tls: false,
  });
  assert.deepEqual(parseHost(' 192.0.2.10:9000 '), {
    baseUrl: 'http://192.0.2.10:9000',
    label: '192.0.2.10:9000',
    tls: false,
  });
  assert.deepEqual(parseHost('https://kiosk.example'), {
    baseUrl: 'https://kiosk.example:8081',
    label: 'kiosk.example',
    tls: true,
  });
  assert.equal(parseHost(''), null);
  assert.equal(parseHost(undefined), null);
  for (const bad of ['ftp://192.0.2.10', 'http://user:pw@192.0.2.10', '192.0.2.10/path', 'a b']) {
    assert.deepEqual(parseHost(bad), { invalid: true }, bad);
  }
});

test('slots without a token or with a bad address are reported, duplicates merged', () => {
  const config = normalizeConfig({
    kiosk_1_host: '192.0.2.10',
    kiosk_1_token: ' t1 ',
    kiosk_2_host: '192.0.2.11',
    kiosk_3_host: 'ftp://x',
    kiosk_3_token: 't3',
    kiosk_4_host: '192.0.2.10:8081',
    kiosk_4_token: 't4',
    poll_interval: 2,
    language: 'it',
  });
  assert.deepEqual(
    config.kiosks.map(({ slot, baseUrl, token }) => [slot, baseUrl, token]),
    [[1, 'http://192.0.2.10:8081', 't1']],
  );
  assert.deepEqual(config.missingToken, [2]);
  assert.deepEqual(config.invalid, [3]);
  assert.equal(config.pollSeconds, 10);
  assert.equal(config.language, 'fr');
  assert.equal(normalizeConfig({ poll_interval: 'abc' }).pollSeconds, 30);
  assert.equal(normalizeConfig({ poll_interval: 99999 }).pollSeconds, 3600);
});
