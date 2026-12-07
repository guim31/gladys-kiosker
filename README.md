# Kiosker for Gladys Assistant

Control your [Kiosker](https://kiosker.io) iPad kiosks from
[Gladys Assistant](https://gladysassistant.com) through the app's local REST
API: battery, screensaver, blackout screen, page to open, messages on screen.

> Developed without the hardware: feedback welcome. The integration was built
> and tested against a simulated Kiosker app that follows the official API
> specification (v1.3), not against a real iPad.

## Features

- Up to four iPads, each with its address and API token.
- One Gladys device per iPad: battery level, charging, screensaver (allowed
  or kept away), blackout screen, motion in front of the screen (camera
  sensor), time since the last touch, and the Reload, Start page and Wake up
  buttons.
- A local / unreachable badge on each device, and a **Kiosk online / offline**
  scene trigger.
- Scene actions: open a web page, reload, back to the start page, wake up,
  show a message (duration, Close button), hide the message. The keys follow
  the other kiosk integrations of the store (FreeKiosk) where they overlap.
- A **Kiosker iPad** dashboard widget with the state of a kiosk and its
  buttons (each one can be hidden).
- A **Test the connection** button that tells a wrong token, an IP filter and
  an iPad that does not answer apart.
- English, French, German and Spanish.

## Requirements

- Gladys Assistant 5.1.0 or later.
- An iPad with **Kiosker Pro** (or a Kiosker subscription), API access enabled
  in the app (Settings, API) and an access token generated there.
- The iPad reachable from Gladys on the local network (port 8081 by default).
  No cloud, no account.

## Installation

In Gladys, open **Integrations → Install from GitHub** and enter
`https://github.com/guim31/gladys-kiosker`. Then enter the address and token of
each iPad in the configuration, click **Test the connection** and add the iPads
from the **Discovery** tab. The user documentation is in
[`docs/en.md`](docs/en.md) (also in [French](docs/fr.md),
[German](docs/de.md) and [Spanish](docs/es.md)).

## How it works

The container reads every configured iPad on its own timer (`GET
/api/v1/status`, `/screensaver/state` and `/blackout/state`, 30 seconds by
default, 10 seconds to one hour) and publishes only the values that changed,
plus a heartbeat every 12 hours. Devices are published with
`should_poll: false`. An iPad is reported offline after two missed reads, at
once for a refused token or IP address.

External ids use the `deviceId` Kiosker reports, so an iPad whose address
changes keeps its device once the new address is entered. The last
`deviceId` seen at each address is kept in `/data/kiosks.json` (never the
token), so an iPad that is off when Gladys starts stays listed and is reported
offline.

With TLS enabled in Kiosker (`https://` in the address), the self-signed
certificate imported in the app is accepted: the token is encrypted, the
server is not authenticated.

## Limitations

- The Kiosker API exposes neither the page currently shown nor the screen
  brightness, and iPadOS does not let an app turn the screen off: none of them
  can be offered.
- Kiosker must be running on the iPad for the API to answer.
- Motion needs **Enable camera sensor** in Kiosker; the feature stays empty
  otherwise. The front camera is then active.
- Without TLS, the token travels in clear on the local network.
- Automatic discovery (Kiosker announces `_kiosker._tcp` over mDNS) is not
  used: the token has to be entered anyway, so the address is too.

## Development

Node.js 22+, ESM, no build step. The only runtime dependency is
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js).

```bash
npm install
npm test              # node --test: fake Gladys (SDK) + fake Kiosker app
npm run lint
npm run format:check
npx github:GladysAssistant/integration-store .   # store validator
```

```
index.js                   SDK wiring (src/app.js registers the handlers)
src/app.js                 handlers, feature commands
src/hub.js                 polling timer, states, availability, commands
src/devices.js             Kiosker status -> Gladys device and states
src/kiosker/client.js      HTTP(S) client of the Kiosker API v1
src/scenes.js              scene actions
src/widgets.js             "Kiosker iPad" dashboard widget
src/config.js, store.js    configuration slots, /data/kiosks.json
test/helpers/fake-kiosker.js  Kiosker app simulated from the OpenAPI spec
```

Releases are made by the **Release** workflow (Actions → Release); never edit
the versions by hand. A hand-pushed `vX.Y.Z` tag also builds the image and the
GitHub Release, but then `version` in `package.json` and in the manifest (with
the `docker_image` tag) must be bumped and committed before tagging. See
[`CLAUDE.md`](CLAUDE.md) for the project rules.

## Credits

- The [Kiosker API specification](https://swagger.kiosker.io) and
  [documentation](https://docs.kiosker.io/#/api) by Top North AB: paths,
  bodies, answers and error codes of the simulated app in the tests.
- [kiosker-python-api](https://github.com/Top-North/kiosker-python) (MIT,
  Top North AB) and Home Assistant's
  [`kiosker`](https://github.com/home-assistant/core/tree/dev/homeassistant/components/kiosker)
  integration (Apache-2.0): the status fields used, the screensaver and
  blackout handling.
- [gladys-freekiosk](https://github.com/quentinlegay/gladys-freekiosk) and
  [gladys-fullykiosk](https://github.com/vincentBesseau/gladys-fullykiosk): the
  names of the scene actions and trigger.

- Cover: the official Kiosker logo, from [kiosker.io](https://kiosker.io),
  on the colors of the app icon.

## Disclaimer

Not affiliated with, endorsed by or connected to Kiosker or Top North AB.
Kiosker is a trademark of its owner.

## License

[Apache-2.0](LICENSE)
