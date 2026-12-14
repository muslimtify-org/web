---
title: "Configuration: location, method, reminders"
sidebar_label: Configuration
sidebar_position: 2
description: "Configure Muslimtify from the CLI or config.json: location, calculation method, madzhab, reminders, Adhan sound and per-prayer time offsets."
---

# Configuration

Muslimtify can be configured with CLI commands or by editing `config.json` directly. Validation runs automatically every time the config is loaded.

## Config file location

| Platform | Config | Cache |
| --- | --- | --- |
| Linux | `~/.config/muslimtify/config.json` | `~/.cache/muslimtify` |
| Windows | `%APPDATA%\muslimtify\config.json` | `%LOCALAPPDATA%\muslimtify` |

To reset everything, delete `config.json`. Muslimtify falls back to built-in defaults when the file is missing and rewrites it the next time you change a
setting.

## Location

Muslimtify needs your coordinates and timezone to calculate prayer times.

```bash
muslimtify location set --auto                       # detect from your IP
muslimtify location set --auto --city=Mansoura       # auto-detect, custom city label
muslimtify location set --lat=-6.175 --long=106.82   # set manually (uses system timezone)
muslimtify location set --timezone=Asia/Jakarta      # override the timezone
muslimtify location set --city=Jakarta               # add a city label
muslimtify location set --refresh-interval=43200     # re-check every 12 hours
muslimtify location                                  # show current location
```

The first time you set a location by hand, pass both `--lat` and `--long`. After that either can be changed alone. Coordinates are stored to six decimal places, about a tenth of a metre, which is far finer than prayer times can resolve.

If the machine is in a different region than the coordinates you set, override the timezone explicitly with `--timezone=<iana>`. The name has to be one the host system can actually resolve. An unknown zone is rejected at the point you set it, instead of being saved and silently treated as UTC.

The stored `timezone_offset` is only a fallback. When a valid IANA `timezone` is present, the offset used to compute prayer times is derived from that name for the date being calculated, so daylight saving and historical zone changes are applied automatically. `muslimtify location` reports the offset in effect today for the same reason.

On Linux the zone is read from the system tz database. On Windows, IANA names are translated through the full CLDR `windowsZones` mapping, which covers 449 zone names, so common IANA identifiers resolve rather than falling back to UTC.

## GPS location source

By default Muslimtify resolves your coordinates over the network with `ipinfo.io`. If the machine has a GPS receiver, you can read them locally instead.

```bash
muslimtify location gps        # show the current state
muslimtify location gps on     # probe the receiver and enable it
muslimtify location gps off    # go back to ipinfo lookup
```

This maps to a single `use_gps` boolean in the `location` block of `config.json`, which defaults to `false`.

On Linux the coordinates come from a running `gpsd`, read over a local socket on `127.0.0.1:2947`. There is no build-time dependency on `libgps`, so the same binary picks up GPS whenever `gpsd` is running, with no rebuild. On Windows they come from the WinRT Geolocator, which requires location access to be enabled in Settings.

Behaviour worth knowing:

- **Enabling is validated.** `gps on` probes the receiver first and refuses to save the setting if none is reachable. See [`muslimtify location gps`](./command.md#muslimtify-location-gps) for each failure message.
- **`ipinfo.io` remains the fallback.** Whenever a GPS read does not produce a fix, the network lookup runs instead, so you always get a location.
- **A structural failure disables GPS.** If the receiver or daemon disappears after you enabled it, Muslimtify warns once and clears `use_gps` so it stops retrying on every cycle.
- **A denied permission does not.** On Windows a refused location request leaves `use_gps` set, because granting access in Settings is enough to make the next attempt succeed.
- **A missing fix is silent.** No warning is printed while a device is present but has not locked on yet.
- **GPS carries no timezone.** Only latitude and longitude come from the receiver. The timezone is read from the host system, and the country is left untouched, so `method --auto` keeps working from whatever country you already have.
- **GPS is part of automatic location.** Since **v0.4.4**, `gps on` also sets `auto_detect` to `true`, so coordinates you had entered by hand are replaced at the next refresh. Setting `--lat` / `--long` turns GPS off again, and a hand-edited `config.json` with `use_gps` true and `auto_detect` false is corrected on load.

## Location auto-refresh

When your location is auto-detected (`location set --auto`), the background daemon re-checks it once the saved location is older than `refresh_interval` seconds. That
way a machine that moves picks up its new location without you re-running detection. The default is `43200` (12 hours).

Each re-check is a request to `ipinfo.io`, the same service `--auto` uses. At the default interval that is at most two requests per day.

```bash
muslimtify location set --refresh-interval=21600   # re-check every 6 hours
muslimtify location set --refresh-interval=3600    # re-check hourly (the minimum)
muslimtify location set --refresh-interval=0       # disable auto-refresh entirely
muslimtify location                                # shows the current interval
```

Rules worth knowing:

- **`0` disables it.** Your location is still detected once when it is first needed, then never re-checked automatically. You can always refresh on demand with
  `muslimtify location set --auto`.
- **The minimum is `3600` (1 hour).** Values between `1` and `3599` are rejected, and a hand-edited `config.json` below the floor is raised to `3600` on load. This keeps Muslimtify within the limits of the free `ipinfo.io` endpoint.
- **Manual locations are never re-checked.** Setting `--lat` / `--long` turns auto-detection off, which disables refreshing regardless of the interval.
- **A failed refresh is harmless.** If the network is unavailable, Muslimtify keeps your last known coordinates and tries again ten minutes later, rather than on every one-minute cycle.
- **A successful refresh takes effect at once.** When the location changes, today's remaining notifications are rebuilt for the new coordinates instead of waiting for midnight.

The `updated_at` key in `config.json` records when the location was last fetched successfully (Unix seconds, `0` means never). Muslimtify maintains it for you.

## Calculation method and madzhab

```bash
muslimtify method --auto     # select the method for your detected country
muslimtify method --list     # list all available methods
muslimtify method mwl        # set a method by key
muslimtify madzhab hanafi    # set madzhab (shafi or hanafi)
```

The full list of methods and their regions is in the [Command reference](./command.md#muslimtify-method). The default method is `kemenag` and the
default madzhab is `shafi`.

You can also define a **custom method** by setting `"method": "custom"` in `config.json` with your own `fajr_angle` and `isha_angle` values.

## Time format

Choose whether times are printed on a 24-hour clock (`17:52`, the default) or a 12-hour clock (`05:52 PM`). Available from **v0.4.3**.

```bash
muslimtify timeformat 12       # use the 12-hour clock
muslimtify timeformat 24       # back to the 24-hour clock
muslimtify timeformat          # show the current setting
```

The choice applies to every clock time Muslimtify prints, including `--json`, `--headless`, and the text of desktop notifications. It is stored in its own `display` block:

```json
"display": {
  "time_format": 24
}
```

Only `12` and `24` are valid. Any other value in a hand-edited file is treated as `24` when the config loads.

A config file from an earlier version has no `display` block, and that is fine: it loads with the 24-hour default, so output is exactly what it was before upgrading. The block is written into the file the next time a setting is saved. No migration step is needed.

## Prayers and offsets

Each of the five prescribed prayers can be enabled or disabled, and given a per-prayer time `offset` (in minutes, `-60` to `60`) to match your local mosque. Set it with [`muslimtify offset`](./command.md#muslimtify-offset) rather than editing the file. All five are enabled by default. `sunrise` and `dhuha` were configurable until `prayertimes.h` `v0.2.0` removed them, and a config file that still carries either block keeps loading, but the block has no effect.

```json
"asr": {
  "enabled": true,
  "adhan": "",
  "adhan_enabled": true,
  "reminders": [30, 15, 5],
  "after_reminders": [],
  "offset": 0
}
```

## Notifications and reminders

Reminders are the minutes-before-Adhan nudges, up to 10 per prayer. After-reminders fire a number of minutes after the Adhan, for example to leave for the congregation, also up to 10 per prayer and empty by default. Configure either per prayer or for all prayers at once:

```bash
muslimtify notification --reminder --all 30 15 5   # set reminders for every prayer
muslimtify notification --reminder fajr 30 15 5    # set reminders for a single prayer
muslimtify notification --after dhuhr 10           # remind 10 minutes after the Dhuhr adhan
muslimtify notification                            # show current notification settings
muslimtify notification test                       # send a test notification now
```

They are stored per prayer as `reminders` and `after_reminders`. See [Reminders after the Adhan](./command.md#reminders-after-the-adhan) for how after-reminders behave.

`notification test` sends the notification for the next upcoming prayer straight away, using its real time, urgency and sound, so you can confirm your setup works without waiting. See [Send a test notification](./command.md#send-a-test-notification).

The `notification` block also controls the toast `timeout`, `urgency`, sounds, and
icon:

```json
"notification": {
  "timeout": 5000,
  "urgency": "critical",
  "sound": "adhan",
  "sound_alarm": "alarm",
  "sound_reminder": "reminder",
  "icon": "muslimtify"
}
```

## Adhan and sounds

Each prayer can play a full Adhan or a gentle reminder chime. Toggle audio per prayer with `adhan_enabled`, and point `adhan` at a custom sound file to override the default for that prayer. An empty `adhan` uses the Adhan bundled with Muslimtify. The global `sound`, `sound_alarm`, and `sound_reminder` keys in the `notification` block set the defaults. `sound_reminder` applies to reminders both before and after the Adhan.

```bash
muslimtify notification --adhan enable maghrib          # play the adhan for Maghrib
muslimtify notification --adhan set /path/to/adhan.mp3  # use a custom file for all five prayers
muslimtify notification --adhan stop                    # stop an adhan that is playing
muslimtify notification test --adhan                    # hear it without waiting for a prayer
```

`--adhan set` writes the same file into every prayer's `adhan` key. For a different file per prayer, edit those keys in `config.json` directly.

## Full default config.json

<details>
<summary>Default config.json</summary>

```json
{
  "location": {
    "latitude": 0.0,
    "longitude": 0.0,
    "timezone": "UTC",
    "timezone_offset": 0.0,
    "auto_detect": true,
    "use_gps": false,
    "updated_at": 0,
    "refresh_interval": 43200,
    "city": "",
    "country": ""
  },
  "prayers": {
    "fajr":    { "enabled": true,  "adhan": "", "adhan_enabled": true,  "reminders": [30, 15, 5], "after_reminders": [], "offset": 0 },
    "dhuhr":   { "enabled": true,  "adhan": "", "adhan_enabled": true,  "reminders": [30, 15, 5], "after_reminders": [], "offset": 0 },
    "asr":     { "enabled": true,  "adhan": "", "adhan_enabled": true,  "reminders": [30, 15, 5], "after_reminders": [], "offset": 0 },
    "maghrib": { "enabled": true,  "adhan": "", "adhan_enabled": true,  "reminders": [30, 15, 5], "after_reminders": [], "offset": 0 },
    "isha":    { "enabled": true,  "adhan": "", "adhan_enabled": true,  "reminders": [30, 15, 5], "after_reminders": [], "offset": 0 }
  },
  "notification": {
    "timeout": 5000,
    "urgency": "critical",
    "sound": "adhan",
    "sound_alarm": "alarm",
    "sound_reminder": "reminder",
    "icon": "muslimtify"
  },
  "calculation": {
    "method": "kemenag",
    "madhab": "shafi"
  },
  "display": {
    "time_format": 24
  }
}
```

</details>
