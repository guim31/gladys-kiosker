// -----------------------------------------------------------------------------
// Kiosk <-> Gladys device conversion.
//
//   - buildDevice: the discovery payload of one kiosk;
//   - buildStates: a polled snapshot (status, screensaver, blackout) -> states;
//   - FEATURE: the feature keys, part of the external ids (never rename one).
//
// External ids: ext:<selector>:kiosker:<Kiosker deviceId>[:<feature key>]. The
// deviceId is the identifier the app reports in GET /status, stable while the
// app stays installed.
//
// The Kiosker API exposes neither the page currently shown nor the screen
// brightness (iPadOS does not let an app control them remotely): no feature
// for them.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'kiosker';

export const FEATURE = Object.freeze({
  BATTERY: 'battery',
  CHARGING: 'charging',
  SCREENSAVER: 'screensaver',
  BLACKOUT: 'blackout',
  MOTION: 'motion',
  IDLE: 'idle',
  REFRESH: 'refresh',
  HOME: 'home',
  WAKE: 'wake',
});

/** Feature names, per language of the `language` setting (frozen at device creation). */
export const NAMES = {
  en: {
    battery: 'Battery',
    charging: 'Charging',
    screensaver: 'Screensaver',
    blackout: 'Blackout screen',
    motion: 'Motion in front of the screen',
    idle: 'Time since last touch',
    refresh: 'Reload the page',
    home: 'Back to the start page',
    wake: 'Wake up',
  },
  fr: {
    battery: 'Batterie',
    charging: 'En charge',
    screensaver: 'Écran de veille',
    blackout: 'Écran noir',
    motion: "Mouvement devant l'écran",
    idle: 'Temps depuis le dernier toucher',
    refresh: 'Recharger la page',
    home: "Revenir à la page d'accueil",
    wake: 'Sortir de veille',
  },
  de: {
    battery: 'Akku',
    charging: 'Wird geladen',
    screensaver: 'Bildschirmschoner',
    blackout: 'Schwarzer Bildschirm',
    motion: 'Bewegung vor dem Bildschirm',
    idle: 'Zeit seit der letzten Berührung',
    refresh: 'Seite neu laden',
    home: 'Zurück zur Startseite',
    wake: 'Aufwecken',
  },
  es: {
    battery: 'Batería',
    charging: 'Cargando',
    screensaver: 'Salvapantallas',
    blackout: 'Pantalla negra',
    motion: 'Movimiento delante de la pantalla',
    idle: 'Tiempo desde el último toque',
    refresh: 'Recargar la página',
    home: 'Volver a la página de inicio',
    wake: 'Salir del reposo',
  },
};

// Display bound of the idle time: a week, in minutes (the value itself is not capped).
export const IDLE_MAX_MINUTES = 7 * 24 * 60;

const feature = (key, category, type, extra) => ({
  key,
  category,
  type,
  min: 0,
  max: 1,
  keep_history: true,
  ...extra,
});

function featureCatalog() {
  return [
    feature(FEATURE.BATTERY, CATEGORIES.BATTERY, TYPES.BATTERY.INTEGER, {
      unit: UNITS.PERCENT,
      max: 100,
      read_only: true,
      has_feedback: false,
    }),
    feature(FEATURE.CHARGING, CATEGORIES.BATTERY, TYPES.BATTERY.CHARGING, {
      read_only: true,
      has_feedback: false,
    }),
    // 1 = the screensaver may appear (as set in the app), 0 = kept away by the API.
    feature(FEATURE.SCREENSAVER, CATEGORIES.SWITCH, TYPES.SWITCH.BINARY, {
      read_only: false,
      has_feedback: true,
    }),
    feature(FEATURE.BLACKOUT, CATEGORIES.SWITCH, TYPES.SWITCH.BINARY, {
      read_only: false,
      has_feedback: true,
    }),
    feature(FEATURE.MOTION, CATEGORIES.MOTION_SENSOR, TYPES.SENSOR.BINARY, {
      read_only: true,
      has_feedback: false,
    }),
    feature(FEATURE.IDLE, CATEGORIES.DURATION, TYPES.DURATION.INTEGER, {
      unit: UNITS.MINUTES,
      max: IDLE_MAX_MINUTES,
      read_only: true,
      has_feedback: false,
      keep_history: false,
    }),
    ...[FEATURE.REFRESH, FEATURE.HOME, FEATURE.WAKE].map((key) =>
      feature(key, CATEGORIES.BUTTON, TYPES.BUTTON.PUSH, {
        read_only: false,
        has_feedback: false,
        keep_history: false,
      }),
    ),
  ];
}

export function kioskIds(gladys, deviceId) {
  return gladys.externalIds(DEVICE_TYPE, deviceId);
}

/** Kiosker deviceId from a device or feature external id, or undefined. */
export function deviceIdFromExternalId(gladys, externalId) {
  const prefix = gladys.externalId(`${DEVICE_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return undefined;
  }
  return externalId.slice(prefix.length).split(':')[0] || undefined;
}

export function featureKeyFromExternalId(externalId) {
  const parts = String(externalId).split(':');
  return parts[parts.length - 1];
}

/**
 * Discovery payload of one kiosk.
 * @param {object} gladys SDK instance (external ids)
 * @param {{ deviceId, label, model, appName, appVersion }} kiosk
 * @param {string} language language of the feature names
 */
export function buildDevice(gladys, kiosk, language = 'fr') {
  const ids = kioskIds(gladys, kiosk.deviceId);
  const names = NAMES[language] ?? NAMES.fr;
  return {
    name: `Kiosker ${kiosk.model || 'iPad'} (${kiosk.label})`,
    external_id: ids.device,
    model: kiosk.appName || 'Kiosker',
    // Pushed by the container's own timer (see hub.js), never polled by Gladys.
    should_poll: false,
    params: [
      { name: 'address', value: kiosk.label },
      ...(kiosk.appVersion ? [{ name: 'app_version', value: String(kiosk.appVersion) }] : []),
    ],
    features: featureCatalog().map(({ key, ...rest }) => ({
      ...rest,
      name: names[key],
      external_id: ids.feature(key),
    })),
  };
}

function parseTime(value) {
  if (typeof value !== 'string' || value === '') {
    return undefined;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : undefined;
}

/**
 * The states of one polled kiosk, `[{ device_feature_external_id, state }]`.
 * Times are compared with the clock of the iPad (`status.date`), so a skew
 * between the iPad and Gladys does not matter; `now` is the fallback.
 *
 * @param {object} gladys
 * @param {{ status, screensaver?, blackout? }} snapshot
 *   `screensaver`/`blackout`: undefined when that call failed (left unpublished)
 * @param {{ now: number, motionWindowMs: number }} options
 */
export function buildStates(gladys, snapshot, { now, motionWindowMs }) {
  const { status, screensaver, blackout } = snapshot;
  const ids = kioskIds(gladys, status.deviceId);
  const states = [];
  const push = (key, state) => states.push({ device_feature_external_id: ids.feature(key), state });

  const batteryKnown = status.batteryState && status.batteryState !== 'Unknown';
  if (batteryKnown && Number.isFinite(status.batteryLevel)) {
    push(FEATURE.BATTERY, Math.min(100, Math.max(0, Math.round(status.batteryLevel))));
  }
  if (status.batteryState === 'Charging' || status.batteryState === 'Fully Charged') {
    push(FEATURE.CHARGING, 1);
  } else if (status.batteryState === 'Not Charging') {
    push(FEATURE.CHARGING, 0);
  }

  if (screensaver && typeof screensaver.disabled === 'boolean') {
    push(FEATURE.SCREENSAVER, screensaver.disabled ? 0 : 1);
  }
  if (blackout !== undefined) {
    push(FEATURE.BLACKOUT, blackout && blackout.visible === true ? 1 : 0);
  }

  const deviceNow = parseTime(status.date) ?? now;
  const lastMotion = parseTime(status.lastMotion);
  if (lastMotion !== undefined) {
    push(FEATURE.MOTION, deviceNow - lastMotion <= motionWindowMs ? 1 : 0);
  } else if (typeof status.ambientLight === 'number') {
    // The camera sensor is on (ambient light reported) and no motion was ever seen.
    push(FEATURE.MOTION, 0);
  }

  const lastInteraction = parseTime(status.lastInteraction);
  if (lastInteraction !== undefined) {
    push(FEATURE.IDLE, Math.max(0, Math.floor((deviceNow - lastInteraction) / 60000)));
  }
  return states;
}
