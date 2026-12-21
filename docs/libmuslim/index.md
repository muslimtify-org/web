---
title: "libmuslim: offline prayer times API"
sidebar_label: Overview
slug: /libmuslim
description: "libmuslim is a free, open-source prayer times API for C, Rust, Dart and Kotlin. It runs inside your app: no server, no API key, no rate limit, no network."
---

# libmuslim: a prayer times API that runs offline

**libmuslim** is the prayer-time engine behind Muslimtify, published as a library you build into your own program. You give it a date, a latitude, a longitude and a UTC offset, and it returns Fajr, Dhuhr, Asr, Maghrib and Isha, using any of [21 international calculation methods](../calculation-methods.md).

It is a library, not a hosted web service. The calculation happens on the device that runs your code, so there is no endpoint to call, no API key to request, no rate limit and no network access. It keeps working on a plane, behind a firewall, and long after any one web service has gone away.

## Pick your language

| Language | Package | Install | Docs |
| --- | --- | --- | --- |
| C and C++ | Single-file headers | `curl -LO` the header from the [latest release](https://github.com/muslimtify-org/libmuslim/releases/latest) | [Overview](./c/prayer-times-api/overview.md), [quick start](./c/prayer-times-api/quick-start.md) |
| Rust | `libmuslim-rs` on crates.io | `cargo add libmuslim-rs` | [Overview](./rust/prayer-times-api/overview.md), [quick start](./rust/prayer-times-api/quick-start.md) |
| Dart and Flutter | `libmuslim` on pub.dev | `dart pub add libmuslim` | [Overview](./dart/prayer-times-api/overview.md), [quick start](./dart/prayer-times-api/quick-start.md) |
| Kotlin on Android | `org.muslimtify.libmuslim:prayertimes` on Maven Central | `implementation("org.muslimtify.libmuslim:prayertimes:0.1.0")` | [Overview](./kotlin/prayer-times-api/overview.md), [quick start](./kotlin/prayer-times-api/quick-start.md) |

The Rust, Dart and Kotlin packages carry the C sources and compile them as part of your build, so there is no system library to install and no FFI, JNI or NDK code to write.

## A library or a web service

A hosted prayer times API answers one HTTP request with a day's or a month's timetable. That is quick to start with, and it suits a web page that is online anyway. It also means every user depends on the network and on the provider staying up, keeping its key and quota terms, and keeping its calculations stable.

libmuslim moves that work into your app:

| | Hosted web API | libmuslim |
| --- | --- | --- |
| Works offline | No | Yes |
| API key or account | Usually | None |
| Rate limits | Set by the provider | None |
| Sends the user's location to a third party | Yes | No |
| Calculation method | Whatever the provider supports | 21 built-in methods, or your own angles |
| You supply | Coordinates or a city name | Coordinates and a UTC offset |

The UTC offset is the one input a web service usually works out for you. In C, the optional `timezone.h` header resolves an IANA zone name such as `Asia/Jakarta` to the right offset for a date, daylight saving included, and the Rust crate wraps it as `libmuslim::timezone`. The Kotlin library takes a `java.time` zone directly. The Dart package does not wrap `timezone.h` yet, so pass the offset from a package such as [`timezone`](https://pub.dev/packages/timezone).

## What it calculates

- The five daily prayers, as local times for any date and place. Every built-in method carries a reference latitude, so Fajr, Dhuhr, Maghrib and Isha resolve even inside the polar circle.
- Asr by the standard or the Hanafi shadow length.
- Gregorian and Hijri date conversion, with crescent visibility models, through the C [Hijri calendar API](./c/hijri-calendar-api/overview.md).

How each time is derived, from the position of the Sun to the national standards, is explained step by step in the [prayer times blog series](/blog/prayer-times-part-1-what-the-quran-and-sunnah-say).

## License and source

libmuslim and its bindings are released under the [Apache License 2.0](https://github.com/muslimtify-org/libmuslim/blob/main/LICENSE) and are free for open-source and commercial use under its terms. The source is at [github.com/muslimtify-org/libmuslim](https://github.com/muslimtify-org/libmuslim).
