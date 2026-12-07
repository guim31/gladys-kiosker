import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { DEVICE_ID, statusFixture } from './helpers/fake-kiosker.js';
import { createAll, createWorld } from './helpers/world.js';

const DEVICE = `ext:test-integration:kiosker:${DEVICE_ID}`;

test('the widget shows the kiosk under its Gladys name, in budget, in every language', async () => {
  const w = await createWorld();
  const [device] = await createAll(w);
  await w.fake.deviceUpdated({ ...device, name: 'Entrance iPad' });
  w.kiosk.screensaver = { disabled: false, visible: true };
  await w.hub.pollAll();
  const featureIds = new Set(device.features.map((f) => f.external_id));
  for (const language of ['en', 'fr', 'de', 'es']) {
    const ack = await w.fake.widgetGet('kiosk', { settings: { device: DEVICE }, language });
    assert.equal(ack.success, true);
    const { content } = ack.data;
    assert.deepEqual(validateWidgetContent(content), [], language);
    assert.equal(content.components[0].text, 'Entrance iPad');
    for (const component of content.components) {
      if (component.device_feature) assert.ok(featureIds.has(component.device_feature));
    }
    const status = content.components.find((c) => c.type === 'status');
    assert.ok(status.items.every((item) => item.value !== undefined && item.value !== ''));
    if (language === 'fr') {
      assert.deepEqual(
        status.items.map((item) => [item.label, item.value]),
        [
          ['Connexion', 'En ligne'],
          ['Alimentation', 'Sur batterie'],
          ['Écran de veille', 'Affiché'],
          ['Écran noir', 'Désactivé'],
          ['Dernier toucher', 'il y a 10 min'],
          ['Application', 'Kiosker Pro 26.9.1 (287)'],
        ],
      );
    }
  }
  await w.app.stop();
});

test('buttons can be hidden and drive the iPad; a failure is red', async () => {
  const w = await createWorld();
  await createAll(w);
  const get = async (settings) =>
    (await w.fake.widgetGet('kiosk', { settings, language: 'en' })).data.content;
  const all = await get({ device: DEVICE });
  assert.deepEqual(
    all.components.filter((c) => c.type === 'button').map((c) => c.action.key),
    ['refresh', 'home', 'wake'],
  );
  const some = await get({ device: DEVICE, hide_buttons: ['home', 'wake'] });
  assert.deepEqual(
    some.components.filter((c) => c.type === 'button').map((c) => c.action.key),
    ['refresh'],
  );

  const ok = await w.fake.widgetAction('kiosk', 'home', {}, { settings: { device: DEVICE } });
  assert.equal(ok.success, true);
  assert.equal(ok.data.message.fr, "Retour à la page d'accueil.");
  w.kiosk.down = true;
  const failed = await w.fake.widgetAction(
    'kiosk',
    'refresh',
    {},
    { settings: { device: DEVICE } },
  );
  assert.equal(failed.success, false);
  assert.ok(failed.error.de);
  await w.app.stop();
});

test('an offline kiosk and a missing setting are shown plainly', async () => {
  const w = await createWorld();
  await createAll(w);
  w.kiosk.down = true;
  await w.hub.pollAll();
  await w.hub.pollAll();
  w.kiosk.status = statusFixture();
  const content = (
    await w.fake.widgetGet('kiosk', { settings: { device: DEVICE }, language: 'es' })
  ).data.content;
  assert.equal(content.components.find((c) => c.type === 'status').items[0].value, 'Sin conexión');
  const empty = (await w.fake.widgetGet('kiosk', { settings: {}, language: 'de' })).data.content;
  assert.match(empty.components[0].text, /Wähle einen Kiosk/);
  await w.app.stop();
});
