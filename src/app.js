// -----------------------------------------------------------------------------
// Registers every SDK handler on a GladysIntegration (or the SDK's fake) and
// returns the hub, so index.js stays a few lines and the tests drive the very
// same wiring.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { FEATURE, featureKeyFromExternalId } from './devices.js';
import { KioskHub, WIDGET_KEY } from './hub.js';
import { SCENE_ACTIONS } from './scenes.js';
import { Store } from './store.js';
import { ActionFailure, ERROR_TEXT } from './texts.js';
import { WIDGETS } from './widgets.js';

const logger = createLogger({ name: 'kiosker-app' });

export const INIT_FAILED = {
  en: 'Initialization failed, check the integration logs.',
  fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
  de: 'Initialisierung fehlgeschlagen, sieh dir die Protokolle der Integration an.',
  es: 'La inicialización ha fallado, consulte los registros de la integración.',
};

/** A Gladys command on a feature (dashboard, scene "control a device", voice). */
export async function setValue(hub, device, feature, value) {
  const on = Number(value) === 1;
  switch (featureKeyFromExternalId(feature.external_id)) {
    case FEATURE.SCREENSAVER:
      // On = the screensaver may appear again; off = the API keeps it away.
      return hub.command(device.external_id, `screensaver ${on ? 'allowed' : 'kept away'}`, (c) =>
        c.setScreensaverDisabled(!on),
      );
    case FEATURE.BLACKOUT:
      return hub.command(device.external_id, `blackout ${on ? 'on' : 'off'}`, (c) =>
        on ? c.showBlackout({}) : c.hideBlackout(),
      );
    case FEATURE.REFRESH:
      return hub.command(device.external_id, 'reload', (c) => c.refresh());
    case FEATURE.HOME:
      return hub.command(device.external_id, 'start page', (c) => c.home());
    case FEATURE.WAKE:
      return hub.command(device.external_id, 'wake up', (c) => c.interact());
    default:
      throw new ActionFailure(ERROR_TEXT.readOnly);
  }
}

/**
 * @param {object} gladys GladysIntegration instance
 * @param {object} [options] test seams: store, request, timers, now
 */
export function registerHandlers(gladys, options = {}) {
  const hub = new KioskHub({
    gladys,
    store: options.store ?? new Store(),
    request: options.request,
    timers: options.timers ?? true,
    now: options.now,
  });

  // Resolved once the hub has started; every handler waits for it.
  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  let started = false;
  const whenReady =
    (fn) =>
    async (...args) => {
      await ready;
      return fn(...args);
    };

  gladys.on('connected', async () => {
    try {
      if (started) {
        // A reconnection (Gladys restarted): re-sync what Gladys may have lost.
        await hub.resync();
        return;
      }
      started = true;
      const config = normalizeConfig(await gladys.getConfig());
      logger.info(`Starting with ${config.kiosks.length} kiosk(s)`);
      await hub.start(config);
    } catch (err) {
      logger.error('Initialization failed', err);
      await gladys.setConnectionStatus(false, INIT_FAILED).catch(() => {});
    } finally {
      resolveReady();
    }
  });

  gladys.onScanRequest(whenReady(() => hub.rediscover()));
  gladys.onSetValue(whenReady((device, feature, value) => setValue(hub, device, feature, value)));
  gladys.onPoll(whenReady((device) => hub.poll(device)));
  gladys.onDeviceCreated(whenReady((device) => hub.onDeviceCreated(device)));
  const refreshWidget = whenReady(async () => gladys.requestWidgetRefresh(WIDGET_KEY));
  gladys.onDeviceUpdated(refreshWidget);
  gladys.onDeviceDeleted(refreshWidget);

  gladys.onConfigUpdated(
    whenReady(async (newConfig) => {
      await hub.reconfigure(normalizeConfig(newConfig));
    }),
  );

  gladys.onAction(
    'test_connection',
    whenReady(() => hub.testConnection()),
  );

  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(
      key,
      whenReady((fields) => handler(hub, { fields: fields ?? {} })),
    );
  }

  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(
      key,
      whenReady((request) => widget.get(hub, request)),
    );
    gladys.onWidgetAction(
      key,
      whenReady((actionKey, params, context = {}) =>
        widget.action(hub, { actionKey, params, ...context }),
      ),
    );
  }

  return { hub, ready, stop: () => hub.stop() };
}
