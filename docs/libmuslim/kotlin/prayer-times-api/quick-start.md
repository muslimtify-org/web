---
title: "libmuslim Kotlin quick start: prayer times on Android"
sidebar_label: Quick start
sidebar_position: 2
description: "Calculate prayer times in Kotlin on Android with org.muslimtify.libmuslim:prayertimes from Maven Central: a complete example for Jakarta with the KEMENAG method."
---

# Quick start

This example calculates the prayer times for Jakarta on 12 July 2026 using the KEMENAG (Indonesia) method and prints each time as `HH:mm`.

## Add the dependency

```kotlin title="build.gradle.kts"
dependencies {
    implementation("org.muslimtify.libmuslim:prayertimes:0.1.0")
}
```

`mavenCentral()` must be in your repositories, which it is in every new Android project. The AAR already contains the compiled C, so nothing else is installed and nothing is linked by hand. Your app's `minSdk` must be 26 or higher.

## The program

```kotlin title="PrayerTimesExample.kt"
import org.muslimtify.libmuslim.prayertimes.CalculationMethod
import org.muslimtify.libmuslim.prayertimes.Prayer
import org.muslimtify.libmuslim.prayertimes.PrayerTimes
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter

fun main() {
    val times = PrayerTimes.calculate(
        date = LocalDate.of(2026, 7, 12),
        latitude = -6.2088,
        longitude = 106.8456,
        zone = ZoneId.of("Asia/Jakarta"),
        parameters = CalculationMethod.KEMENAG.parameters,
    )

    val hm = DateTimeFormatter.ofPattern("HH:mm")
    for (prayer in Prayer.entries) {
        val name = prayer.name.lowercase().replaceFirstChar { it.uppercase() }
        println("${name.padEnd(8)} ${times[prayer].format(hm)}")
    }
}
```

## Output

```text title="Output"
Fajr     04:44
Dhuhr    12:01
Asr      15:23
Maghrib  17:54
Isha     19:09
```

Each time is a `ZonedDateTime` in the zone you passed, so `times.fajr` prints as `2026-07-12T04:44+07:00[Asia/Jakarta]`. Format it with any `DateTimeFormatter`, including a localized one for your UI.

:::note
Times depend on the calculation method, the location and the zone. Change any of them and the output changes.
:::

## Today's times

`PrayerTimes.today` uses the civil date in the zone you pass, not on the device, so a phone in London asking about Jakarta gets Jakarta's today.

```kotlin
val times = PrayerTimes.today(
    latitude = -6.2088,
    longitude = 106.8456,
    zone = ZoneId.of("Asia/Jakarta"),
    parameters = CalculationMethod.KEMENAG.parameters,
)
```

`parameters` is optional and defaults to the Muslim World League method, so the three location arguments are enough on their own. `today` also takes an optional `clock: Clock`, which is how tests pin the date.

## What is next, and when

`next` returns the first prayer after an instant, and `timeUntilNext` how long until it. Both are null once Isha has passed, because one `PrayerTimes` holds one day.

```kotlin
val upcoming = times.next()            // Prayer.ASR, say
val wait = times.timeUntilNext()       // java.time.Duration, or null after Isha

if (upcoming != null && wait != null) {
    println("$upcoming in ${wait.toMinutes()} minutes")
}
```

Pass an instant to ask about a moment other than now:

```kotlin
val at = ZonedDateTime.of(2026, 7, 12, 13, 0, 0, 0, ZoneId.of("Asia/Jakarta")).toInstant()
println(times.next(at))            // ASR
println(times.timeUntilNext(at))   // PT2H23M
```

## Adjusting a method

Every published method's parameters are a data class, so change what you need with `copy()`:

```kotlin
val hanafi = CalculationMethod.KEMENAG.parameters.copy(
    asrSchool = AsrSchool.HANAFI,
    ihtiyatMinutes = 3,
)
```

For a method that is not in the table at all, build one from scratch. Isha is either an angle or a fixed interval after Maghrib:

```kotlin
val custom = CalculationParameters(
    fajrAngle = 18.0,
    isha = Isha.AfterMaghrib(minutes = 90),
)
```

An app that stores the user's choice as a string can turn it back into a method with `CalculationMethod.fromKey("kemenag")`, which returns null for an unknown key.

## Handling errors

Bad arguments throw `IllegalArgumentException` at the call, before any calculation runs:

```kotlin
try {
    PrayerTimes.calculate(LocalDate.of(2026, 7, 12), 95.0, 106.8456, ZoneId.of("Asia/Jakarta"))
} catch (e: IllegalArgumentException) {
    println(e.message)
    // latitude must be a finite value between -90 and 90 degrees, was 95.0
}
```

A location where a prayer has no solution throws `PrayerTimesUnavailableException`, which names the prayers that failed rather than handing you a `NaN`. Every built-in method substitutes a time at high latitudes, so this example turns both fallbacks off to show the case:

```kotlin
val noFallback = CalculationMethod.MWL.parameters.copy(
    highLatitudeRule = HighLatitudeRule.NONE,
    highLatitudeReferenceLatitude = 0.0,
)
try {
    PrayerTimes.calculate(
        LocalDate.of(2026, 6, 21),
        latitude = 69.6496,      // Tromsø, midsummer
        longitude = 18.9560,
        zone = ZoneId.of("Europe/Oslo"),
        parameters = noFallback,
    )
} catch (e: PrayerTimesUnavailableException) {
    println(e.prayers)
    // [FAJR, MAGHRIB, ISHA]
    println(e.message)
    // no fajr, maghrib, isha on 2026-06-21 at latitude 69.6496, longitude 18.956
}
```

With the method's own parameters the same call succeeds: under MWL, Tromsø gets Fajr at 02:24 and Isha at 22:55 that day. Which prayers fail depends on the date and the method, so read `prayers` rather than assuming.

Catch `IllegalArgumentException` and `PrayerTimesUnavailableException` separately, because the first means your input was wrong, and the second means the input was fine and the sky did not cooperate.

See the [API reference](./api-reference) for the full list of types and members.
