// -----------------------------------------------------------------------------
// The kiosks: polling, states, availability, commands.
//
// Polling: the devices are published with should_poll: false and the hub
// reads every configured iPad on its own timer (`poll_interval`, 10 s to 1 h):
// Gladys only polls 1 s to 1 min, and a device created without should_poll is
// never polled by Gladys 5.2 (see CLAUDE.md). onPoll stays as a fallback and
// skips a kiosk read less than half a period ago.
//
// Availability: a kiosk is offline after two failed reads in a row (one for a
// refused token or IP address). It shows on the device's transport badge, and
// fires the `tablet_availability_changed` scene trigger on each change.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { ERROR_CODES, KioskerClient, KioskerError } from './kiosker/client.js';
import { buildDevice, buildStates, deviceIdFromExternalId, kioskIds } from './devices.js';
import {
  ActionFailure,
  CONNECTION_TEXT,
  ERROR_TEXT,
  KIOSK_WORD,
  TEST_TEXT,
  fill,
} from './texts.js';

const logger = createLogger({ name: 'kiosker' });

export const AVAILABILITY_TRIGGER = 'tablet_availability_changed';
export const WIDGET_KEY = 'kiosk';
// Unchanged values are re-sent this often, so Gladys never shows "no recent value".
export const HEARTBEAT_MS = 12 * 60 * 60 * 1000;
const FAILURES_BEFORE_OFFLINE = 2;
// After a command, the kiosk is read again this much later to show its real state.
const REREAD_DELAY_MS = 1500;

export class KioskHub {
  /**
   * @param {object} options
   * @param {object} options.gladys GladysIntegration (or the SDK's fake)
   * @param {object} options.store Store or MemoryStore
   * @param {Function} [options.request] HTTP transport of the clients (tests)
   * @param {boolean} [options.timers] false in the tests: no interval, re-reads awaited
   * @param {Function} [options.now] clock
   */
  constructor({ gladys, store, request, timers = true, now = () => Date.now() }) {
    this.gladys = gladys;
    this.store = store;
    this.request = request;
    this.timers = timers;
    this.now = now;
    this.entries = new Map(); // baseUrl -> entry
    this.known = {}; // baseUrl -> { deviceId, model, appName, appVersion } (persisted)
    this.config = undefined;
    this.interval = undefined;
    this.lastConnectionStatus = undefined;
    this.lastDiscovery = undefined;
    this.stopped = false;
  }

  // --- lifecycle --------------------------------------------------------------

  async start(config) {
    this.known = await this.store.load();
    await this.apply(config);
  }

  async reconfigure(config) {
    await this.apply(config);
  }

  /** After a reconnection to Gladys: everything published may have been lost. */
  async resync() {
    this.gladys.forgetPublishedStates();
    this.lastConnectionStatus = undefined;
    this.lastDiscovery = undefined;
    await this.pollAll();
    await this.publishDiscovery();
    await this.publishAllTransports();
  }

  async apply(config) {
    this.config = config;
    const previous = this.entries;
    this.entries = new Map();
    for (const kiosk of config.kiosks) {
      const old = previous.get(kiosk.baseUrl);
      // Same address and token: the very same entry (a read in progress stays its own).
      if (old && old.conf.token === kiosk.token) {
        old.conf = kiosk;
        this.entries.set(kiosk.baseUrl, old);
        continue;
      }
      const entry = {
        conf: kiosk,
        client: new KioskerClient({
          baseUrl: kiosk.baseUrl,
          token: kiosk.token,
          request: this.request,
        }),
        deviceId: this.known[kiosk.baseUrl]?.deviceId,
        online: undefined,
        failures: 0,
        errorCode: undefined,
        lastReadAt: 0,
        snapshot: undefined,
        inFlight: undefined,
        lastTransport: undefined,
      };
      this.entries.set(kiosk.baseUrl, entry);
    }
    // A kiosk removed from the configuration: its device stops looking reachable.
    for (const old of previous.values()) {
      if (!this.isCurrent(old)) {
        await this.releaseDevice(old.deviceId);
      }
    }
    this.lastDiscovery = undefined;
    await this.publishDiscovery();
    await this.pollAll();
    await this.publishDiscovery();
    this.restartTimer();
  }

  restartTimer() {
    clearInterval(this.interval);
    this.interval = undefined;
    if (!this.timers || this.stopped || this.entries.size === 0) {
      return;
    }
    this.interval = setInterval(() => {
      this.tick().catch((err) => logger.error('Polling cycle failed', err));
    }, this.config.pollSeconds * 1000);
    this.interval.unref?.();
  }

  /** One timer cycle: read every kiosk not read in the last half period. */
  async tick() {
    await this.pollAll({ minAgeMs: (this.config.pollSeconds * 1000) / 2 });
    await this.publishDiscovery();
  }

  async stop() {
    this.stopped = true;
    clearInterval(this.interval);
    this.interval = undefined;
    await Promise.allSettled([...this.entries.values()].map((entry) => entry.inFlight));
  }

  /** False for an entry replaced or removed by a reconfiguration: its late results are dropped. */
  isCurrent(entry) {
    return !this.stopped && this.entries.get(entry.conf.baseUrl) === entry;
  }

  /** Marks a device no configured kiosk answers for any more as unreachable. */
  async releaseDevice(deviceId) {
    if (!deviceId || !this.isCreated(deviceId)) {
      return;
    }
    if ([...this.entries.values()].some((entry) => entry.deviceId === deviceId)) {
      return;
    }
    await this.gladys
      .publishTransports([
        {
          external_id: kioskIds(this.gladys, deviceId).device,
          transport: DEVICE_TRANSPORTS.UNREACHABLE,
        },
      ])
      .catch((err) => logger.warn(`Transport not published: ${err.message}`));
  }

  // --- reading ----------------------------------------------------------------

  async pollAll({ minAgeMs = 0 } = {}) {
    await Promise.all(
      [...this.entries.values()].map((entry) =>
        this.now() - entry.lastReadAt >= minAgeMs ? this.read(entry) : undefined,
      ),
    );
    await this.updateConnectionStatus();
  }

  /** Reads one kiosk (one read at a time per kiosk); never throws. */
  read(entry) {
    if (!entry.inFlight) {
      entry.inFlight = this.doRead(entry).finally(() => {
        entry.inFlight = undefined;
      });
    }
    return entry.inFlight;
  }

  async doRead(entry) {
    entry.lastReadAt = this.now();
    let status;
    try {
      status = await entry.client.status();
    } catch (err) {
      if (this.isCurrent(entry)) {
        await this.onReadFailure(entry, err);
      }
      return;
    }
    // Secondary reads: a failure only leaves their feature unpublished.
    const [screensaver, blackout] = await Promise.all([
      entry.client.screensaverState().catch((err) => {
        logger.debug(`${entry.conf.label}: screensaver state unavailable: ${err.message}`);
        return undefined;
      }),
      entry.client.blackoutState().catch((err) => {
        logger.debug(`${entry.conf.label}: blackout state unavailable: ${err.message}`);
        return undefined;
      }),
    ]);
    if (!this.isCurrent(entry)) {
      return;
    }
    await this.remember(entry, status);
    entry.snapshot = { status, screensaver, blackout };
    await this.setOnline(entry, true);
    await this.publishSnapshot(entry);
  }

  async remember(entry, status) {
    const info = {
      deviceId: status.deviceId,
      model: typeof status.model === 'string' ? status.model : undefined,
      appName: typeof status.appName === 'string' ? status.appName : undefined,
      appVersion: typeof status.appVersion === 'string' ? status.appVersion : undefined,
    };
    if (entry.deviceId && entry.deviceId !== info.deviceId) {
      // Another iPad (or Kiosker reinstalled) now answers at this address.
      logger.info(`${entry.conf.label}: a different Kiosker device answers at this address`);
      const replaced = entry.deviceId;
      entry.online = undefined;
      entry.lastTransport = undefined;
      entry.deviceId = info.deviceId;
      await this.releaseDevice(replaced);
    }
    entry.deviceId = info.deviceId;
    const before = JSON.stringify(this.known[entry.conf.baseUrl] ?? null);
    if (before !== JSON.stringify(info)) {
      this.known[entry.conf.baseUrl] = info;
      await this.store.save(this.known);
    }
  }

  async onReadFailure(entry, err) {
    const code = err instanceof KioskerError ? err.code : ERROR_CODES.INVALID;
    entry.failures += 1;
    if (entry.errorCode !== code) {
      // One line at the first failure (and when its cause changes), not one per attempt.
      logger.warn(`${entry.conf.label}: ${err.message}`);
    }
    entry.errorCode = code;
    const immediate = code === ERROR_CODES.AUTH || code === ERROR_CODES.IP_FILTER;
    if (immediate || entry.failures >= FAILURES_BEFORE_OFFLINE) {
      await this.setOnline(entry, false);
    }
  }

  isCreated(deviceId) {
    if (!deviceId) {
      return false;
    }
    const externalId = kioskIds(this.gladys, deviceId).device;
    return (this.gladys.devices ?? []).some((device) => device.external_id === externalId);
  }

  async publishSnapshot(entry, { force = false } = {}) {
    if (!entry.snapshot || !this.isCreated(entry.deviceId)) {
      return; // a state on a device not created is dropped by Gladys anyway
    }
    const states = buildStates(this.gladys, entry.snapshot, {
      now: this.now(),
      motionWindowMs: Math.max(60000, this.config.pollSeconds * 2000),
    });
    try {
      if (force) {
        this.gladys.forgetPublishedStates(kioskIds(this.gladys, entry.deviceId).device);
      }
      await this.gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      logger.warn(`${entry.conf.label}: states not published: ${err.message}`);
    }
  }

  // --- availability -----------------------------------------------------------

  async setOnline(entry, online) {
    const previous = entry.online;
    if (online) {
      entry.failures = 0;
      if (entry.errorCode !== undefined) {
        logger.info(`${entry.conf.label}: answering again`);
      }
      entry.errorCode = undefined;
    }
    if (previous === online) {
      if (!online) {
        await this.publishTransport(entry); // the reason may have changed (token, IP filter)
      }
      return;
    }
    if (!entry.deviceId) {
      return; // never reached: no device to report on, nothing to compare with later
    }
    entry.online = online;
    await this.publishTransport(entry);
    if (previous !== undefined) {
      // A change, not the first observation after a start.
      logger.info(`${entry.conf.label}: ${online ? 'online' : 'offline'}`);
      await this.gladys
        .publishSceneEvent(AVAILABILITY_TRIGGER, {
          device: kioskIds(this.gladys, entry.deviceId).device,
          status: online ? 'online' : 'offline',
        })
        .catch((err) => logger.warn(`Scene event not published: ${err.message}`));
    }
    this.gladys.requestWidgetRefresh(WIDGET_KEY);
  }

  transportOf(entry) {
    const transport = {
      external_id: kioskIds(this.gladys, entry.deviceId).device,
      transport: entry.online ? DEVICE_TRANSPORTS.LOCAL : DEVICE_TRANSPORTS.UNREACHABLE,
    };
    if (!entry.online && entry.errorCode === ERROR_CODES.AUTH) {
      transport.degraded = true;
      transport.message = ERROR_TEXT.auth;
    } else if (!entry.online && entry.errorCode === ERROR_CODES.IP_FILTER) {
      transport.degraded = true;
      transport.message = ERROR_TEXT.ipFilter;
    }
    return transport;
  }

  /** Publishes the badge of a kiosk when it changed (or always with `force`). */
  async publishTransport(entry, { force = false } = {}) {
    if (!this.isCreated(entry.deviceId) || entry.online === undefined) {
      return;
    }
    const transport = this.transportOf(entry);
    const signature = JSON.stringify(transport);
    if (!force && signature === entry.lastTransport) {
      return;
    }
    try {
      await this.gladys.publishTransports([transport]);
      entry.lastTransport = signature;
    } catch (err) {
      logger.warn(`Transport not published: ${err.message}`);
    }
  }

  async publishAllTransports() {
    for (const entry of this.entries.values()) {
      await this.publishTransport(entry, { force: true });
    }
  }

  // --- discovery and Gladys events -----------------------------------------------

  async publishDiscovery() {
    const devices = [];
    const seen = new Set();
    for (const entry of this.entries.values()) {
      const info = this.known[entry.conf.baseUrl];
      if (!entry.deviceId || !info || seen.has(entry.deviceId)) {
        continue;
      }
      seen.add(entry.deviceId);
      devices.push(
        buildDevice(this.gladys, { ...info, label: entry.conf.label }, this.config.language),
      );
    }
    const signature = JSON.stringify(devices);
    if (signature === this.lastDiscovery) {
      return;
    }
    try {
      await this.gladys.publishDiscoveredDevices(devices);
      this.lastDiscovery = signature;
    } catch (err) {
      logger.warn(`Discovered devices not published: ${err.message}`);
    }
  }

  async rediscover() {
    await this.pollAll();
    this.lastDiscovery = undefined;
    await this.publishDiscovery();
  }

  /** The user added the kiosk in Gladys: publish everything, the states sent before were dropped. */
  async onDeviceCreated(device) {
    const entry = this.entryOf(device.external_id);
    if (entry) {
      await this.publishSnapshot(entry, { force: true });
      await this.publishTransport(entry, { force: true });
    }
    this.gladys.requestWidgetRefresh(WIDGET_KEY);
  }

  /** Fallback of the hub's own timer. */
  async poll(device) {
    const entry = this.entryOf(device.external_id);
    if (!entry) {
      return;
    }
    if (this.now() - entry.lastReadAt >= (this.config.pollSeconds * 1000) / 2) {
      await this.read(entry);
    }
  }

  async updateConnectionStatus() {
    const { kiosks, invalid, missingToken } = this.config;
    const slotsOf = (code) =>
      [...this.entries.values()]
        .filter((entry) => entry.errorCode === code)
        .map((entry) => entry.conf.slot);
    let status = { connected: true };
    if (invalid.length > 0) {
      status = {
        connected: false,
        message: fill(CONNECTION_TEXT.invalid, { slots: invalid.join(', ') }),
      };
    } else if (missingToken.length > 0) {
      status = {
        connected: false,
        message: fill(CONNECTION_TEXT.missingToken, { slots: missingToken.join(', ') }),
      };
    } else if (kiosks.length === 0) {
      status = { connected: false, message: CONNECTION_TEXT.noKiosk };
    } else if (slotsOf(ERROR_CODES.AUTH).length > 0) {
      status = {
        connected: false,
        message: fill(CONNECTION_TEXT.auth, { slots: slotsOf(ERROR_CODES.AUTH).join(', ') }),
      };
    } else if (slotsOf(ERROR_CODES.IP_FILTER).length > 0) {
      status = {
        connected: false,
        message: fill(CONNECTION_TEXT.ipFilter, {
          slots: slotsOf(ERROR_CODES.IP_FILTER).join(', '),
        }),
      };
    }
    const signature = JSON.stringify(status);
    if (signature === this.lastConnectionStatus) {
      return;
    }
    try {
      await this.gladys.setConnectionStatus(status.connected, status.message);
      this.lastConnectionStatus = signature;
    } catch (err) {
      logger.warn(`Connection status not published: ${err.message}`);
    }
  }

  // --- commands ---------------------------------------------------------------

  entryOf(externalId) {
    const deviceId = deviceIdFromExternalId(this.gladys, externalId);
    if (!deviceId) {
      return undefined;
    }
    return [...this.entries.values()].find((entry) => entry.deviceId === deviceId);
  }

  /** The kiosk of a device external id, or an ActionFailure. */
  requireEntry(externalId) {
    if (!externalId) {
      throw new ActionFailure(ERROR_TEXT.noDevice);
    }
    const entry = this.entryOf(externalId);
    if (!entry) {
      throw new ActionFailure(ERROR_TEXT.unknownKiosk);
    }
    return entry;
  }

  /**
   * Runs one API call on a kiosk, turns its failure into a readable
   * ActionFailure, then reads the kiosk again to show its new state.
   */
  async command(externalId, label, call) {
    const entry = this.requireEntry(externalId);
    logger.info(`${entry.conf.label}: ${label}`);
    try {
      await call(entry.client);
    } catch (err) {
      throw commandFailure(err);
    }
    if (this.timers) {
      const timer = setTimeout(() => this.read(entry), REREAD_DELAY_MS);
      timer.unref?.();
    } else {
      await this.read(entry);
    }
  }

  /** The "Test the connection" button: one line per kiosk; red when one fails. */
  async testConnection() {
    if (this.config.kiosks.length === 0) {
      throw new ActionFailure(
        this.config.invalid.length > 0
          ? fill(CONNECTION_TEXT.invalid, { slots: this.config.invalid.join(', ') })
          : this.config.missingToken.length > 0
            ? fill(CONNECTION_TEXT.missingToken, { slots: this.config.missingToken.join(', ') })
            : CONNECTION_TEXT.noKiosk,
      );
    }
    await this.rediscover();
    const entries = [...this.entries.values()];
    const { invalid, missingToken } = this.config;
    const report = Object.fromEntries(
      Object.entries(TEST_TEXT).map(([lang, text]) => [
        lang,
        entries
          .map((entry) => {
            const name = `${KIOSK_WORD[lang]} ${entry.conf.slot} (${entry.conf.label})`;
            if (entry.errorCode === undefined && entry.snapshot) {
              const { status } = entry.snapshot;
              const app =
                [status.appName, status.appVersion].filter(Boolean).join(' ') || 'Kiosker';
              const known = status.batteryState && status.batteryState !== 'Unknown';
              return text.ok(name, app, known ? text.battery(status.batteryLevel) : '');
            }
            if (entry.errorCode === ERROR_CODES.AUTH) return text.auth(name);
            if (entry.errorCode === ERROR_CODES.IP_FILTER) return text.ipFilter(name);
            if (entry.errorCode === ERROR_CODES.UNREACHABLE) return text.unreachable(name);
            return text.other(name);
          })
          .concat(invalid.map((slot) => text.invalid(`${KIOSK_WORD[lang]} ${slot}`)))
          .concat(missingToken.map((slot) => text.noToken(`${KIOSK_WORD[lang]} ${slot}`)))
          .join(' · '),
      ]),
    );
    if (
      invalid.length > 0 ||
      missingToken.length > 0 ||
      entries.some((entry) => entry.errorCode !== undefined || !entry.snapshot)
    ) {
      throw new ActionFailure(report);
    }
    return report;
  }

  /** Everything the widget shows about one kiosk. */
  describe(externalId) {
    const entry = this.entryOf(externalId);
    if (!entry) {
      return undefined;
    }
    return {
      label: entry.conf.label,
      online: entry.online,
      errorCode: entry.errorCode,
      snapshot: entry.snapshot,
      info: this.known[entry.conf.baseUrl],
      now: this.now(),
    };
  }
}

/** A failed API call, as the red message the user reads. */
export function commandFailure(err) {
  if (err instanceof ActionFailure) {
    return err;
  }
  switch (err?.code) {
    case ERROR_CODES.UNREACHABLE:
      return new ActionFailure(ERROR_TEXT.unreachable);
    case ERROR_CODES.AUTH:
      return new ActionFailure(ERROR_TEXT.auth);
    case ERROR_CODES.IP_FILTER:
      return new ActionFailure(ERROR_TEXT.ipFilter);
    case ERROR_CODES.REFUSED:
      return new ActionFailure(
        fill(ERROR_TEXT.refused, { reason: String(err.reason ?? err.message).slice(0, 120) }),
      );
    default:
      return new ActionFailure(ERROR_TEXT.invalidAnswer);
  }
}
