---
title: "libmuslim for Kotlin and Android"
sidebar_label: Overview
sidebar_position: 1
description: "libmuslim is the official Kotlin library for prayer times on Android, wrapping the libmuslim C library with java.time results and no NDK setup for apps."
---

# libmuslim Kotlin binding

**libmuslim-kt** is the official Kotlin binding for the libmuslim C library on Android. It wraps `prayertimes.h` in an idiomatic Kotlin API: times come back as `java.time.ZonedDateTime` in the zone of the location you asked about, invalid input throws `IllegalArgumentException`, and no JNI code is required of the caller.

The C sources are compiled by the NDK into the AAR for `arm64-v8a`, `armeabi-v7a`, `x86` and `x86_64`, so an app that depends on it needs no NDK, no CMake and no native setup. Adding the dependency is the whole installation.

## Installing

The library is published on Maven Central as `org.muslimtify.libmuslim:prayertimes`.

```kotlin title="settings.gradle.kts"
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}
```

```kotlin title="build.gradle.kts"
dependencies {
    implementation("org.muslimtify.libmuslim:prayertimes:0.1.0")
}
```

```kotlin
import org.muslimtify.libmuslim.prayertimes.PrayerTimes
```

The minimum Android version is **API 26**, the first with `java.time`, so apps need no core library desugaring.

## Package

| Package | Wraps | Purpose |
| --- | --- | --- |
| `org.muslimtify.libmuslim.prayertimes` | `prayertimes.h` | Pure astronomy. Turns a date, location and time zone into prayer times. |

`hijri.h` and `timezone.h` are not wrapped yet. Time zones come from `java.time` instead, see [Time zones](#time-zones) below.

## What the binding adds over the C API

The binding exposes what `prayertimes.h` exposes and adds no calculation features of its own. What it adds is enforcement of the contracts the C API documents but cannot check.

**Times are zoned date-times, not decimal hours.** The C library returns `double` hours local to the offset you passed. The binding turns each into a `ZonedDateTime` by adding the hours to local midnight, so the values compare, sort and format with `java.time` and no formatting buffer is involved.

**A time on the neighboring day stays on that day.** At high latitudes the C library can return an hour below 0 or at or above 24, meaning the previous or next calendar day. The binding keeps that offset, so Isha at Reykjavik on 7 April 2025 is 00:09 on 8 April, not 00:09 on 7 April.

**Arguments are validated before they reach C.** A latitude of 95, a non-finite longitude or a negative ihtiyat throws `IllegalArgumentException` at the call. In C the same inputs return `NaN` several steps later.

**A prayer with no solution is an exception, not a `NaN`.** Where the sun never reaches the required angle, the binding throws `PrayerTimesUnavailableException` naming which prayers failed, rather than letting a non-finite value reach your formatting code.

**The isha mode cannot be switched by accident.** In C an `isha_angle` of 0 silently means "use the interval instead". In Kotlin, isha is either `Isha.Angle` or `Isha.AfterMaghrib`, and an angle of 0 is rejected.

**The shared method table is never mutated.** A published method's parameters come back as an immutable data class. Changing one with `copy()` makes a new value, and the C table every other caller reads is left untouched.

## The JNI layer is not public

The JNI calls live in an `internal` object, and the C shim behind it passes only numbers and arrays. No C struct is mirrored in Kotlin, so the C compiler owns every struct layout. The only values shared across the boundary are enum numbers, which the shim pins with `_Static_assert` and the test suite checks against the C method table.

The library ships a consumer R8 rule that keeps the native methods, so apps that shrink their code need no extra rule.

## Time zones

`zone` is a `java.time.ZoneId` for the location you are asking about, not the device. A named zone such as `ZoneId.of("Asia/Jakarta")` works, and so does a fixed `ZoneOffset.ofHours(7)`.

The C library takes one UTC offset per day. The binding uses the zone's offset at local noon on the date you ask about, so a named zone that observes daylight saving gets the right offset for that date, and daylight saving changes, which happen at night, do not shift the day's prayers.

## Platform support

The library targets Android, API 26 and newer, on all four Android ABIs. Its unit tests run on the JVM against a host build of the same C shim, and CI builds the release AAR on every pull request. It has not yet been run on a physical device or emulator in CI.

## License

The Kotlin binding is released under the [Apache License 2.0](https://github.com/muslimtify-org/libmuslim-kt/blob/main/LICENSE), the same as the C library it wraps.

Continue to the [Quick start](./quick-start) for a complete working example, or jump to the [API reference](./api-reference) for every type and member.

## Links

- [Source repository](https://github.com/muslimtify-org/libmuslim-kt)
