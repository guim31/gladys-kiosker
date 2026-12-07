// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`): (hub, { fields }) => undefined.
// The keys follow the neighbouring kiosk integrations (FreeKiosk: load_url,
// show_message) so a user finds the same cards. Keys are forever. No outputs:
// a failure throws (the scene logs it in red), a success resolves nothing.
// -----------------------------------------------------------------------------

import { ActionFailure, CLOSE_TEXT, ERROR_TEXT } from './texts.js';

export const MESSAGE_MAX_LENGTH = 500;
export const DEFAULT_MESSAGE_MINUTES = 60;
const MAX_MESSAGE_MINUTES = 24 * 60;

/** A web address Kiosker can open: http(s) with a host. */
export function checkUrl(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new ActionFailure(ERROR_TEXT.badUrl);
  }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
    throw new ActionFailure(ERROR_TEXT.badUrl);
  }
  return url.href;
}

/** The blackout screen that shows a message, closable by a button. */
export function messageBlackout(fields, language) {
  const text = typeof fields.text === 'string' ? fields.text.trim() : '';
  if (!text) {
    throw new ActionFailure(ERROR_TEXT.noText);
  }
  const minutes = Number(fields.duration);
  const duration =
    Number.isFinite(minutes) && minutes >= 1
      ? Math.min(MAX_MESSAGE_MINUTES, Math.round(minutes))
      : DEFAULT_MESSAGE_MINUTES;
  const dismissible = fields.dismissible !== false;
  return {
    text: text.slice(0, MESSAGE_MAX_LENGTH),
    icon: 'info.circle.fill',
    expire: duration * 60,
    dismissible,
    ...(dismissible ? { buttonText: CLOSE_TEXT[language] ?? CLOSE_TEXT.en } : {}),
  };
}

export const SCENE_ACTIONS = {
  load_url: async (hub, { fields }) => {
    const url = checkUrl(fields.url);
    await hub.command(fields.device, 'open a page (scene)', (client) => client.navigateUrl(url));
  },
  reload: async (hub, { fields }) => {
    await hub.command(fields.device, 'reload (scene)', (client) => client.refresh());
  },
  go_home: async (hub, { fields }) => {
    await hub.command(fields.device, 'start page (scene)', (client) => client.home());
  },
  wake_up: async (hub, { fields }) => {
    await hub.command(fields.device, 'wake up (scene)', (client) => client.interact());
  },
  show_message: async (hub, { fields }) => {
    const blackout = messageBlackout(fields, hub.config.language);
    await hub.command(fields.device, 'show a message (scene)', (client) =>
      client.showBlackout(blackout),
    );
  },
  hide_message: async (hub, { fields }) => {
    await hub.command(fields.device, 'hide the message (scene)', (client) => client.hideBlackout());
  },
};
