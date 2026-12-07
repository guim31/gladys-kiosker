# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-07

### Added

- Kiosker iPad kiosks in Gladys through the app's local API (Kiosker Pro): up
  to four iPads, each with its address and API token, read every 30 seconds by
  default (10 seconds to one hour), TLS and custom ports supported.
- One device per iPad: battery, charging, screensaver (allowed or kept away),
  blackout screen, motion in front of the screen (camera sensor), time since
  the last touch, and the Reload, Start page and Wake up buttons.
- Local / unreachable badge on each device, and a "Kiosk online / offline"
  scene trigger.
- Scene actions: open a web page, reload, back to the start page, wake up,
  show a message (duration, Close button), hide the message.
- "Kiosker iPad" dashboard widget: connection, power, screensaver, blackout,
  last touch, app version, and the three buttons (each one can be hidden).
- "Test the connection" button, telling a wrong token, an IP filter and an
  iPad that does not answer apart.
- English, French, German and Spanish everywhere.

[Unreleased]: https://github.com/guim31/gladys-kiosker/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-kiosker/releases/tag/v1.0.0
