// -----------------------------------------------------------------------------
// Dashboard widget `kiosk`: the state of one iPad (connection, battery,
// screensaver, blackout, last touch, app) and three buttons (reload, start
// page, wake up), each one hideable in the widget settings.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { kioskIds, FEATURE } from './devices.js';
import { WIDGET_KEY } from './hub.js';
import { ActionFailure, DONE_TEXT, ERROR_TEXT } from './texts.js';

export const TEXT = {
  pick: {
    en: 'Choose a kiosk in the widget settings.',
    fr: 'Choisissez un kiosque dans les réglages du widget.',
    de: 'Wähle einen Kiosk in den Einstellungen des Widgets.',
    es: 'Elija un quiosco en los ajustes del widget.',
  },
  unknown: {
    en: 'This kiosk is not configured in the integration any more.',
    fr: "Ce kiosque n'est plus configuré dans l'intégration.",
    de: 'Dieser Kiosk ist in der Integration nicht mehr eingerichtet.',
    es: 'Este quiosco ya no está configurado en la integración.',
  },
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  waiting: { en: 'Waiting', fr: 'En attente', de: 'Warten', es: 'En espera' },
  tokenRefused: {
    en: 'Token refused',
    fr: 'Jeton refusé',
    de: 'Token abgelehnt',
    es: 'Token rechazado',
  },
  ipRefused: { en: 'IP refused', fr: 'IP refusée', de: 'IP abgelehnt', es: 'IP rechazada' },
  power: { en: 'Power', fr: 'Alimentation', de: 'Stromversorgung', es: 'Alimentación' },
  charging: { en: 'Charging', fr: 'En charge', de: 'Wird geladen', es: 'Cargando' },
  full: { en: 'Fully charged', fr: 'Chargé', de: 'Voll geladen', es: 'Cargado' },
  onBattery: { en: 'On battery', fr: 'Sur batterie', de: 'Akkubetrieb', es: 'Con batería' },
  screensaver: {
    en: 'Screensaver',
    fr: 'Écran de veille',
    de: 'Bildschirmschoner',
    es: 'Salvapantallas',
  },
  shown: { en: 'Shown', fr: 'Affiché', de: 'Angezeigt', es: 'Mostrado' },
  hidden: { en: 'Hidden', fr: 'Masqué', de: 'Ausgeblendet', es: 'Oculto' },
  disabled: { en: 'Kept away', fr: 'Empêché', de: 'Verhindert', es: 'Impedido' },
  blackout: {
    en: 'Blackout screen',
    fr: 'Écran noir',
    de: 'Schwarzer Bildschirm',
    es: 'Pantalla negra',
  },
  on: { en: 'On', fr: 'Activé', de: 'An', es: 'Activada' },
  off: { en: 'Off', fr: 'Désactivé', de: 'Aus', es: 'Desactivada' },
  lastTouch: {
    en: 'Last touch',
    fr: 'Dernier toucher',
    de: 'Letzte Berührung',
    es: 'Último toque',
  },
  justNow: { en: 'Just now', fr: "À l'instant", de: 'Gerade eben', es: 'Ahora mismo' },
  app: { en: 'App', fr: 'Application', de: 'App', es: 'Aplicación' },
  battery: { en: 'Battery', fr: 'Batterie', de: 'Akku', es: 'Batería' },
  refresh: { en: 'Reload', fr: 'Recharger', de: 'Neu laden', es: 'Recargar' },
  home: { en: 'Start page', fr: 'Accueil', de: 'Startseite', es: 'Inicio' },
  wake: { en: 'Wake up', fr: 'Réveiller', de: 'Aufwecken', es: 'Despertar' },
};

/** "12 min ago" / "3 h ago" / "2 d ago", per language. */
export const AGO = {
  en: (n, unit) => `${n} ${unit} ago`,
  fr: (n, unit) => `il y a ${n} ${unit}`,
  de: (n, unit) => `vor ${n} ${unit}`,
  es: (n, unit) => `hace ${n} ${unit}`,
};
const UNITS = {
  en: { min: 'min', h: 'h', d: 'd' },
  fr: { min: 'min', h: 'h', d: 'j' },
  de: { min: 'Min.', h: 'Std.', d: 'Tg.' },
  es: { min: 'min', h: 'h', d: 'd' },
};

export const BUTTONS = [
  { key: 'refresh', icon: 'refresh-cw', call: (client) => client.refresh(), done: 'reload' },
  { key: 'home', icon: 'home', call: (client) => client.home(), done: 'go_home' },
  { key: 'wake', icon: 'sun', call: (client) => client.interact(), done: 'wake_up' },
];

const pick = (text, language) => text[language] ?? text.en;

function ago(ms, language) {
  const minutes = Math.floor(ms / 60000);
  const units = UNITS[language] ?? UNITS.en;
  const say = AGO[language] ?? AGO.en;
  if (minutes < 1) return pick(TEXT.justNow, language);
  if (minutes < 60) return say(minutes, units.min);
  if (minutes < 48 * 60) return say(Math.floor(minutes / 60), units.h);
  return say(Math.floor(minutes / 1440), units.d);
}

function hiddenButtons(settings) {
  const value = settings?.hide_buttons;
  return new Set(Array.isArray(value) ? value : typeof value === 'string' ? [value] : []);
}

export function buildContent(hub, { settings = {}, language = 'en' } = {}) {
  const t = (key) => pick(TEXT[key], language);
  const externalId = settings.device;
  if (!externalId) {
    return { ttl_seconds: 300, components: [{ type: 'text', variant: 'body', text: t('pick') }] };
  }
  const kiosk = hub.describe(externalId);
  if (!kiosk) {
    return {
      ttl_seconds: 300,
      components: [{ type: 'text', variant: 'body', text: t('unknown') }],
    };
  }
  const gladysDevice = (hub.gladys.devices ?? []).find((d) => d.external_id === externalId);
  const components = [
    { type: 'text', variant: 'heading', text: (gladysDevice?.name ?? kiosk.label).slice(0, 40) },
  ];

  const { status, screensaver, blackout } = kiosk.snapshot ?? {};
  const batteryKnown = status?.batteryState && status.batteryState !== 'Unknown';
  if (gladysDevice && batteryKnown) {
    components.push({
      type: 'value',
      label: t('battery'),
      device_feature: kioskIds(hub.gladys, status.deviceId).feature(FEATURE.BATTERY),
      icon: 'battery',
    });
  }

  let connection = { value: t('waiting'), color: WIDGET_COLORS.NEUTRAL };
  if (kiosk.online === true) connection = { value: t('online'), color: WIDGET_COLORS.SUCCESS };
  else if (kiosk.errorCode === 'auth')
    connection = { value: t('tokenRefused'), color: WIDGET_COLORS.DANGER };
  else if (kiosk.errorCode === 'ip_filter')
    connection = { value: t('ipRefused'), color: WIDGET_COLORS.DANGER };
  else if (kiosk.online === false)
    connection = { value: t('offline'), color: WIDGET_COLORS.DANGER };
  const items = [{ label: t('connection'), icon: 'wifi', ...connection }];

  if (status) {
    if (batteryKnown) {
      const power =
        status.batteryState === 'Charging'
          ? t('charging')
          : status.batteryState === 'Fully Charged'
            ? t('full')
            : t('onBattery');
      items.push({ label: t('power'), value: power, icon: 'battery-charging' });
    }
    if (screensaver && typeof screensaver.disabled === 'boolean') {
      const value = screensaver.disabled
        ? t('disabled')
        : screensaver.visible === true
          ? t('shown')
          : t('hidden');
      items.push({ label: t('screensaver'), value, icon: 'moon' });
    }
    if (blackout !== undefined) {
      const on = blackout?.visible === true;
      items.push({
        label: t('blackout'),
        value: on ? t('on') : t('off'),
        icon: 'square',
        color: on ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
      });
    }
    const deviceNow = Date.parse(status.date);
    const touched = Date.parse(status.lastInteraction);
    if (Number.isFinite(touched)) {
      const reference = Number.isFinite(deviceNow) ? deviceNow : kiosk.now;
      items.push({
        label: t('lastTouch'),
        value: ago(Math.max(0, reference - touched), language),
        icon: 'clock',
      });
    }
    const app = [status.appName, status.appVersion].filter(Boolean).join(' ');
    if (app) {
      items.push({ label: t('app'), value: app.slice(0, 40), icon: 'tablet' });
    }
  }
  components.push({ type: 'status', items });

  const hidden = hiddenButtons(settings);
  for (const button of BUTTONS) {
    if (!hidden.has(button.key)) {
      components.push({
        type: 'button',
        label: t(button.key),
        icon: button.icon,
        style: 'secondary',
        action: { key: button.key },
      });
    }
  }
  return { ttl_seconds: 60, components };
}

export const WIDGETS = {
  [WIDGET_KEY]: {
    get: async (hub, request) => buildContent(hub, request),
    action: async (hub, { actionKey, settings = {} }) => {
      const button = BUTTONS.find((candidate) => candidate.key === actionKey);
      if (!button) {
        throw new ActionFailure(ERROR_TEXT.readOnly);
      }
      await hub.command(settings.device, `${button.key} (widget)`, button.call);
      return DONE_TEXT[button.done];
    },
  },
};
