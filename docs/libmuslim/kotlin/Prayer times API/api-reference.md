---
title: "libmuslim Kotlin API reference"
sidebar_label: API reference
sidebar_position: 3
description: "Every public symbol in the libmuslim Kotlin library: PrayerTimes, Prayer, CalculationMethod, CalculationParameters, Isha and the errors they throw."
---

# API reference

Complete reference for the public interface of `org.muslimtify.libmuslim:prayertimes`. Every symbol below is in the package `org.muslimtify.libmuslim.prayertimes`.

Nothing else is public. The JNI calls live in an `internal` object, see [the overview](./overview#the-jni-layer-is-not-public).

## `PrayerTimes`

The five prayer times for one civil day at one location. Instances are immutable and are produced by one of two functions on the companion object. Both are `@JvmStatic`, so Java callers use `PrayerTimes.calculate(...)` directly.

### `PrayerTimes.calculate`

```kotlin
fun calculate(
    date: LocalDate,
    latitude: Double,
    longitude: Double,
    zone: ZoneId,
    parameters: CalculationParameters = CalculationMethod.MWL.parameters,
): PrayerTimes
```

Calculates the five times for `date`.

`zone` is the zone of the location asked about, not the device's. A named zone and a fixed `ZoneOffset` both work. The C library takes one offset per day, so the zone's offset at local noon on `date` is used for the whole day.

Throws `IllegalArgumentException` for a latitude outside -90 to 90, a longitude outside -180 to 180, or a non-finite coordinate. Throws [`PrayerTimesUnavailableException`](#prayertimesunavailableexception) when any prayer has no time.

### `PrayerTimes.today`

```kotlin
fun today(
    latitude: Double,
    longitude: Double,
    zone: ZoneId,
    parameters: CalculationParameters = CalculationMethod.MWL.parameters,
    clock: Clock = Clock.systemUTC(),
): PrayerTimes
```

Today's times. "Today" is the civil date in `zone` according to `clock`, not on the device: a phone in London asking about Jakarta gets Jakarta's today. Same errors as `calculate`.

### Times

Five `ZonedDateTime` properties in `zone`: `fajr`, `dhuhr`, `asr`, `maghrib`, `isha`. The operator `times[prayer]` returns the one for any member of [`Prayer`](#prayer).

Every time carries whole minutes only, so seconds and nanoseconds are always zero.

:::note
Times round **up** to the whole minute. This reproduces the C `format_time_hm()`, whose ceiling convention means a displayed time is never earlier than the calculated one.
:::

A time can fall on the previous or next calendar day. At high latitudes the substitution rules can put Isha after midnight or Fajr before it, and the `ZonedDateTime` carries that date. Read the date from the time itself, never from the date you asked for.

### Other properties

| Property | Type | Meaning |
| --- | --- | --- |
| `date` | `LocalDate` | As passed |
| `latitude` | `Double` | As passed |
| `longitude` | `Double` | As passed |
| `zone` | `ZoneId` | As passed |

### Functions

```kotlin
operator fun get(prayer: Prayer): ZonedDateTime
fun next(at: Instant = Instant.now()): Prayer?
fun timeUntilNext(at: Instant = Instant.now()): Duration?
```

`next` returns the first prayer after `at`, and `timeUntilNext` the `java.time.Duration` until it. Both are null once Isha has passed. They do not wrap to the neighboring day, because these are one day's times. Calculate the next day yourself when you need a rolling view.

## `Prayer`

```kotlin
enum class Prayer { FAJR, DHUHR, ASR, MAGHRIB, ISHA }
```

The five prescribed prayers, in the order they occur in a day. Sunrise is not a prayer and is not a member.

## `CalculationMethod`

The 21 published methods, in the order of the C `CalcMethod` enum.

| Entry | Key | Display name |
| --- | --- | --- |
| `MWL` | `mwl` | Muslim World League |
| `MAKKAH` | `makkah` | Umm al-Qura, Makkah |
| `ISNA` | `isna` | ISNA |
| `EGYPT` | `egypt` | Egyptian General Authority |
| `KARACHI` | `karachi` | Univ. Islamic Sciences, Karachi |
| `TURKEY` | `turkey` | Diyanet, Turkey |
| `SINGAPORE` | `singapore` | MUIS, Singapore |
| `JAKIM` | `jakim` | JAKIM, Malaysia |
| `KEMENAG` | `kemenag` | KEMENAG, Indonesia |
| `FRANCE` | `france` | UOIF, France |
| `RUSSIA` | `russia` | Spiritual Admin., Russia |
| `DUBAI` | `dubai` | GAIAE, Dubai |
| `QATAR` | `qatar` | Min. of Awqaf, Qatar |
| `KUWAIT` | `kuwait` | Min. of Awqaf, Kuwait |
| `JORDAN` | `jordan` | Min. of Awqaf, Jordan |
| `GULF` | `gulf` | Gulf Region |
| `TUNISIA` | `tunisia` | Min. of Religious Affairs, Tunisia |
| `ALGERIA` | `algeria` | Min. of Religious Affairs, Algeria |
| `MOROCCO` | `morocco` | Min. of Habous, Morocco |
| `PORTUGAL` | `portugal` | Comunidade Islamica de Lisboa |
| `MOONSIGHTING` | `moonsighting` | Moonsighting Committee |

| Member | Type | Notes |
| --- | --- | --- |
| `key` | `String` | The canonical lowercase key, for example `kemenag` |
| `displayName` | `String` | The authority's own name, for example `KEMENAG, Indonesia` |
| `parameters` | `CalculationParameters` | The method's published parameters |
| `fromKey(key)` | `CalculationMethod?` | The entry whose key matches, ignoring ASCII case, or null |

`key`, `displayName` and every value in `parameters` are read from the C method table rather than duplicated in Kotlin, so they cannot drift apart. The test suite checks every entry's position against the C enum.

:::note
The C `CALC_CUSTOM` and `CALC_COUNT` have no entry here. A custom method is a [`CalculationParameters`](#calculationparameters) built directly, and `fromKey("custom")` returns null rather than the C fallback, so a typo in a stored key can never become silently wrong parameters.
:::

### Built-in presets

Angles in degrees, minutes for the rest. Every preset uses `AsrSchool.STANDARD`.

| Method | Fajr | Isha | Maghrib delay | Ihtiyat | High latitude |
| --- | --- | --- | --- | --- | --- |
| `MWL` | 18 | angle 17 | 0 | 0 | `ANGLE_BASED`, 45 |
| `MAKKAH` | 18.5 | 90 after Maghrib | 0 | 0 | `ANGLE_BASED`, 45 |
| `ISNA` | 15 | angle 15 | 0 | 0 | `ANGLE_BASED`, 45 |
| `EGYPT` | 19.5 | angle 17.5 | 0 | 0 | `ANGLE_BASED`, 45 |
| `KARACHI` | 18 | angle 18 | 0 | 0 | `ANGLE_BASED`, 45 |
| `TURKEY` | 18 | angle 17 | 0 | 0 | `ANGLE_BASED`, 45 |
| `SINGAPORE` | 20 | angle 18 | 0 | 0 | `ANGLE_BASED`, 45 |
| `JAKIM` | 20 | angle 18 | 0 | 0 | `ANGLE_BASED`, 45 |
| `KEMENAG` | 20 | angle 18 | 0 | 2 | `ANGLE_BASED`, 45 |
| `FRANCE` | 12 | angle 12 | 0 | 0 | `ANGLE_BASED`, 45 |
| `RUSSIA` | 16 | angle 15 | 0 | 0 | `ANGLE_BASED`, 45 |
| `DUBAI` | 18.2 | angle 18.2 | 0 | 0 | `ANGLE_BASED`, 45 |
| `QATAR` | 18 | 90 after Maghrib | 0 | 0 | `ANGLE_BASED`, 45 |
| `KUWAIT` | 18 | angle 17.5 | 0 | 0 | `ANGLE_BASED`, 45 |
| `JORDAN` | 18 | angle 18 | 0 | 5 | `ANGLE_BASED`, 45 |
| `GULF` | 19.5 | 90 after Maghrib | 0 | 0 | `ANGLE_BASED`, 45 |
| `TUNISIA` | 18 | angle 18 | 0 | 0 | `ANGLE_BASED`, 45 |
| `ALGERIA` | 18 | angle 17 | 0 | 0 | `ANGLE_BASED`, 45 |
| `MOROCCO` | 19 | angle 17 | 0 | 0 | `ANGLE_BASED`, 45 |
| `PORTUGAL` | 18 | 77 after Maghrib | 3 | 0 | `ANGLE_BASED`, 45 |
| `MOONSIGHTING` | 18 | angle 18 | 3 | 0 | `ONE_SEVENTH`, 60 |

## `CalculationParameters`

```kotlin
data class CalculationParameters(
    val fajrAngle: Double,
    val isha: Isha,
    val maghribDelayMinutes: Int = 0,
    val asrSchool: AsrSchool = AsrSchool.STANDARD,
    val ihtiyatMinutes: Int = 0,
    val highLatitudeRule: HighLatitudeRule = HighLatitudeRule.ANGLE_BASED,
    val highLatitudeReferenceLatitude: Double = 45.0,
)
```

The parameter set a calculation runs with. Start from a published method and change what you need with `copy()`, or build one directly. Every value is checked when the object is built, and `copy()` builds a new one, so it is checked too.

| Property | Meaning |
| --- | --- |
| `fajrAngle` | Solar depression angle for Fajr, in degrees, 0 to 90 |
| `isha` | How Isha is placed, see [`Isha`](#isha) |
| `maghribDelayMinutes` | Fixed minutes after sunset, 0 or more |
| `asrSchool` | Juristic rule for Asr |
| `ihtiyatMinutes` | Precautionary minutes added to each time, 0 or more |
| `highLatitudeRule` | What to do when the sun never reaches the angle |
| `highLatitudeReferenceLatitude` | The latitude the polar case borrows its night from, 0 to 90. 0 turns the polar fallback off |

Throws `IllegalArgumentException` for an angle that is not finite or is outside 0 to 90 degrees, a negative delay or ihtiyat, or an `Isha` value of 0.

## `Isha`

```kotlin
sealed interface Isha {
    data class Angle(val degrees: Double) : Isha
    data class AfterMaghrib(val minutes: Int) : Isha
}
```

Isha is placed either when the sun is `degrees` below the horizon, or a fixed number of `minutes` after Maghrib. Both must be above 0.

:::caution
In C, an `isha_angle` of 0 silently means "use the interval instead", and an `isha_interval` of 0 means "use the angle". Both zeros are rejected here, so a caller can never switch modes without noticing.
:::

## `AsrSchool`

```kotlin
enum class AsrSchool { STANDARD, HANAFI }
```

The juristic shadow-length rule for Asr: `STANDARD` is one shadow length, `HANAFI` is two. Hanafi always places Asr later.

## `HighLatitudeRule`

```kotlin
enum class HighLatitudeRule { NONE, MIDDLE_OF_NIGHT, ONE_SEVENTH, ANGLE_BASED, NEAREST_LATITUDE }
```

What to do for Fajr and Isha when the sun never reaches the method's angle but a night still exists.

| Entry | Substituted time |
| --- | --- |
| `NONE` | none, the prayer is unavailable |
| `MIDDLE_OF_NIGHT` | half the night |
| `ONE_SEVENTH` | one seventh of the night |
| `ANGLE_BASED` | the twilight angle divided by 60, as a fraction of the night |
| `NEAREST_LATITUDE` | the same fraction of the night as at the reference latitude |

Every rule except `NEAREST_LATITUDE` is measured in units of the night between sunset and sunrise, so none of them can answer inside the polar circle, where that night does not exist. `highLatitudeReferenceLatitude` covers that case.

## `PrayerTimesUnavailableException`

```kotlin
class PrayerTimesUnavailableException(
    val prayers: List<Prayer>,
    val date: LocalDate,
    val latitude: Double,
    val longitude: Double,
) : RuntimeException
```

Thrown when the C library cannot produce a finite time for one or more prayers. The day is all or nothing: no `PrayerTimes` is returned when any prayer is unavailable.

`prayers` lists exactly which ones failed, in `Prayer` order. Every built-in method carries a substitution rule and a reference latitude, so with published parameters this is rare. Asr is the exception: on a few days a year at high latitude, 10 days of 2025 at Murmansk and 4 at Longyearbyen, the sun is visible only by refraction and casts no shadow, so Asr has no time even though the other four resolve.

The message names the prayers, the date and the coordinates:

```text
no fajr, maghrib, isha on 2026-06-21 at latitude 69.6496, longitude 18.956
```

## Errors at a glance

| Condition | Thrown |
| --- | --- |
| Latitude outside -90 to 90, or non-finite | `IllegalArgumentException` |
| Longitude outside -180 to 180, or non-finite | `IllegalArgumentException` |
| An angle outside 0 to 90 degrees, or non-finite | `IllegalArgumentException` |
| `Isha.Angle(0.0)` or `Isha.AfterMaghrib(0)` | `IllegalArgumentException` |
| A negative delay or ihtiyat | `IllegalArgumentException` |
| A calculated time is not finite | `PrayerTimesUnavailableException` |

`IllegalArgumentException` means your input was wrong. `PrayerTimesUnavailableException` means the input was fine and the sky has no answer.

## Relationship to the C API

The binding exposes what `prayertimes.h` exposes and adds no calculation features of its own. The differences are all about contracts the C API documents but cannot enforce.

| C | Kotlin |
| --- | --- |
| `calculate_prayer_times()` takes seven loose scalars | `PrayerTimes.calculate()` takes named arguments, validated before the call |
| Times are `double` decimal hours, possibly below 0 or at or above 24 | Times are `ZonedDateTime` values that keep the day offset |
| The UTC offset is a `double` you look up yourself | A `ZoneId`, resolved for the date asked about |
| `format_time_hm()` writes into a caller-supplied buffer | Not needed, use any `DateTimeFormatter` |
| `method_params_get()` returns a pointer into static storage | `CalculationMethod.parameters` returns an immutable copy |
| `method_from_string()` returns `CALC_CUSTOM` for an unknown name | `CalculationMethod.fromKey()` returns null |
| An `isha_angle` of 0 switches to the interval | `Isha` is one or the other, and 0 is rejected |
| A prayer with no solution yields a non-finite `double` | `PrayerTimesUnavailableException` |
| An out-of-range latitude yields `NaN` | `IllegalArgumentException` |
| `MidnightMode` is a field of `MethodParams` | Not exposed. The header defines a single value and the calculation returns no midnight time |
| The astronomical constants are `#define`s in the header | Not exposed. They are implementation details of the C algorithm |

The C reference for the same header is in the [C API section](../../c/Prayer%20times%20API/api-reference), and the other bindings are in the [Rust](../../rust/Prayer%20times%20API/api-reference) and [Dart](../../dart/Prayer%20times%20API/api-reference) sections.
