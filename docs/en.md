# Kiosker

Control your [Kiosker](https://kiosker.io) iPad kiosks from Gladys through the app's local API: battery, screensaver, blackout screen, page to open, messages on screen.

> Developed without the hardware: feedback welcome.

## What it does

- One Gladys device per iPad, with its battery, charging state, screensaver, blackout screen, motion in front of the screen and the time since the last touch.
- Buttons to reload the page, go back to the start page and wake the iPad up.
- Scene actions: open a web page, reload, back to the start page, wake up, show a message, hide the message.
- A scene trigger when a kiosk goes offline or comes back.
- A dashboard widget with the state of a kiosk and its buttons.

## Requirements

- An iPad with **Kiosker Pro** (or a Kiosker subscription): the API is not in the free version.
- The iPad and Gladys on the same local network. Everything stays local: no cloud, no account.

## Setup

1. In Kiosker, open **Settings, API** and enable **API access**.
2. Tap **Generate access token** and copy the token.
3. In Gladys, open the integration's configuration and enter, for **iPad 1**, the IP address of the iPad and the token. Up to four iPads.
4. The address takes a port (`192.168.1.40:8081`, 8081 by default) and `https://` when **TLS** is enabled in Kiosker (the self-signed certificate is accepted).
5. If **IP Filter** is enabled in Kiosker, add the address of the Gladys server to the whitelist.
6. Click **Test the connection**, then add the iPads from the **Discovery** tab.

The **Refresh interval** sets how often each iPad is read (30 seconds by default, 10 seconds to one hour). The **Language** setting names the features of new devices and the Close button of messages.

## Devices and features

| Feature                       | Meaning                                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Battery                       | Battery level, in %                                                                                                                                                       |
| Charging                      | Plugged in (charging or full)                                                                                                                                             |
| Screensaver                   | On: the screensaver may appear as set in Kiosker. Off: Kiosker keeps it away                                                                                              |
| Blackout screen               | Covers the page with a black screen; off removes it (and any message); it lasts 24 hours at most                                                                          |
| Motion in front of the screen | Motion seen by the front camera recently (the last minute, or the last two reads if the interval is longer) (requires **Enable camera sensor** in Kiosker, Settings, API) |
| Time since last touch         | Minutes since someone last touched the screen                                                                                                                             |
| Reload, Start page, Wake up   | Buttons                                                                                                                                                                   |

The device shows a **local** badge while the iPad answers and **unreachable** after two missed reads.

## Scenes

- **Open a web page on a kiosk**: a full address starting with `http://` or `https://`.
- **Show a message on a kiosk**: the text covers the page for the chosen duration (60 minutes by default), with a Close button unless you turn it off. **Hide the message** removes it.
- **Reload**, **Back to the start page**, **Wake a kiosk up**.
- Trigger **Kiosk online / offline**: for example, notify you when the entrance iPad stops answering.
- Idea: with **Time since last touch** above 15, go back to the start page.

## Dashboard widget

The **Kiosker iPad** widget shows the connection, power, screensaver, blackout screen, last touch and app version of a kiosk, with the Reload, Start page and Wake up buttons. Each button can be hidden in the widget settings.

## Limits

- The Kiosker API gives neither the page shown nor the screen brightness, and iPadOS does not let an app turn the screen off: those are not available.
- Gladys reads the iPad; the iPad does not notify Gladys. A change shows at the next read.
- Kiosker must be open on the iPad for the API to answer.
- Without TLS, the token travels in clear on the local network: enable TLS in Kiosker if your network is shared.
- Not affiliated with Kiosker or Top North AB.

## Troubleshooting

- **No answer**: check that the iPad is on, that Kiosker is open and that API access is enabled; check the address and port.
- **Token refused**: a new token was generated in Kiosker; copy it again into Gladys.
- **Address refused**: IP Filter is on; add the address of the Gladys server to the whitelist.
- The motion feature stays empty: enable the camera sensor in Kiosker, Settings, API.
