---
title: Privacy policy
sidebar_position: 7
description: "Muslimtify has no accounts, ads or telemetry. Prayer times are calculated on your computer. What stays local and what reaches the network."
---

# Privacy policy

_Last updated: December 5, 2026_

This policy covers the Muslimtify app on Linux and Windows: the `muslimtify` command, the desktop app `muslimtify-gui` and the background service. A separate section at the end covers this website.

Muslimtify has no accounts, no ads, no telemetry and no crash reporting. The developers do not run a server for the app and do not receive any data from it.

## What stays on your computer

Prayer times are calculated on your computer. Your settings and location are saved only in local files:

| Platform | Settings | Cache |
| --- | --- | --- |
| Linux | `~/.config/muslimtify/` | `~/.cache/muslimtify/` |
| Windows | `%APPDATA%\muslimtify\` | `%LOCALAPPDATA%\muslimtify\` |

These files hold your coordinates, timezone, optional city and country labels, your calculation method and your notification preferences. Nothing in them is sent anywhere. Uninstalling the app on Windows removes the cache, and you can delete either folder at any time.

## Location detection

Muslimtify needs your approximate location to calculate prayer times. It gets it in one of three ways:

| Source | What happens |
| --- | --- |
| IP lookup (the default) | The app sends a request to [ipinfo.io](https://ipinfo.io). Like any website, ipinfo.io sees your IP address and returns an approximate latitude, longitude, timezone and country. The lookup is repeated every 12 hours by default. ipinfo.io handles that request under its own [privacy policy](https://ipinfo.io/privacy-policy). |
| GPS (off by default) | When you turn it on with `muslimtify location gps on`, the app reads coordinates from a GPS receiver on your computer: `gpsd` on Linux or Windows location services on Windows. The coordinates are not sent anywhere. |
| Manual | When you set coordinates yourself with `muslimtify location set --lat=<latitude> --long=<longitude>`, the app makes no location request at all. |

To stop all network requests, set your location by hand, or turn off the periodic re-check with `muslimtify location set --refresh-interval=0`. See [`muslimtify location`](./command.md#muslimtify-location) for details.

## Notifications

Notifications are shown by your operating system: libnotify on Linux and Windows notifications on Windows. Muslimtify does not send them through any outside service.

## Children

Muslimtify does not collect personal information from anyone, including children.

## This website

muslimtify.org is hosted on Vercel and uses Vercel Web Analytics to count page views. Vercel Web Analytics does not use cookies and reports only totals, such as page views and countries. When you use the site search, your search text is sent to Algolia to find results. Links to GitHub, Discord and other sites lead to services with their own privacy policies.

## Changes to this policy

When this policy changes, the new version is published on this page with a new date at the top.

## Contact

Ask questions about this policy in [GitHub issues](https://github.com/muslimtify-org/muslimtify/issues).
