---
title_meta: "Prayer times on Android, offline, with Kotlin and libmuslim"
slug: prayer-times-on-android-offline-with-libmuslim
title: Prayer times on Android, offline, with Kotlin and Compose
description: "Build a next-prayer countdown in Jetpack Compose with the libmuslim Kotlin library: 21 calculation methods on the device, java.time results, and a UI test for the countdown after Isha."
image: /img/blog/android-next-prayer.jpg
authors:
  - rizukirr
tags: [libmuslim, android]
---

<img width="1200" height="630" alt="Next Prayer Android app on a phone, showing a countdown to Isha in Makkah" src="/img/blog/android-next-prayer.jpg" style={{height: 'auto'}} />

If you've built a Muslim app for Android, the first screen was probably "time until the next prayer", and the first version probably fetched it from a prayer-times API.

That works until the user is underground on the metro, on a flight, or out of mobile data on the last day of the month. It also hands the answer to a server whose default method may put Fajr 15 minutes away from what the local mosque announces.

Prayer times are astronomy: the sun's position for a date and a place. The formula runs fine on a phone. The [prayer time calculation series](/blog/prayer-times-part-1-what-the-quran-and-sunnah-say) on this blog walks through it, from the Quran and Sunnah to the final program.

`libmuslim` is that formula as a C library, and it's what calculates the times in Muslimtify. It ships 21 published calculation methods, from Muslim World League and Umm al-Qura to KEMENAG, JAKIM, Diyanet and ISNA, and its times agree with each authority's published timetables to within 1 or 2 minutes. The [Kotlin library](/docs/libmuslim/kotlin/prayer-times-api/overview) on Maven Central wraps it for Android, with a `java.time` API and the C already compiled into the AAR.

{/* truncate */}

In this tutorial we'll build **Next Prayer** in Jetpack Compose: pick a city and a method, see today's five times, and watch a live countdown to the next one. It works offline, and the app is one Kotlin file.

<img width="540" height="1200" alt="Next Prayer screen: city and method pickers, a countdown to Isha in Makkah, and today's five prayer times with Isha highlighted" src="/img/blog/android-next-prayer-screenshot.jpg" style={{height: 'auto', maxWidth: '320px'}} />

## What you need

- An Android project with `minSdk` 26 or higher
- `mavenCentral()` in your repositories, which every new project already has

You don't need the NDK. The AAR contains the compiled C for all four Android ABIs, so there's no JNI code to write and no CMake file to maintain.

## Step 1: add the dependency

Create an Empty Activity project in Android Studio, then add one line to `app/build.gradle.kts`:

```kotlin
dependencies {
    implementation("org.muslimtify.libmuslim:prayertimes:0.1.0")
}
```

## Step 2: your first prayer times

Here's Jakarta on 12 July 2026, with the Indonesian Ministry of Religious Affairs method:

```kotlin
val times = PrayerTimes.calculate(
    date = LocalDate.of(2026, 7, 12),
    latitude = -6.2088,
    longitude = 106.8456,
    zone = ZoneId.of("Asia/Jakarta"),
    parameters = CalculationMethod.KEMENAG.parameters,
)

times.fajr   // 2026-07-12T04:44+07:00[Asia/Jakarta]
times.isha   // 2026-07-12T19:09+07:00[Asia/Jakarta]
```

Two details in this call will save you bugs.

`zone` is the zone of the **place you're asking about**, not the phone's. A user in London checking times for their parents in Jakarta passes `Asia/Jakarta` and gets Jakarta's day. A named zone also takes care of daylight saving: the library uses the zone's offset on the date you ask about, so London in July gets UTC+1 without you doing anything.

Every result is a `ZonedDateTime`. You can compare it, subtract it, and format it with any `DateTimeFormatter`, including a localized one.

## Step 3: model the cities

```kotlin
/** A city and its IANA zone. The zone, not the phone's, decides the times. */
data class City(val name: String, val latitude: Double, val longitude: Double, val zone: ZoneId)

val cities = listOf(
    City("Jakarta", -6.2088, 106.8456, ZoneId.of("Asia/Jakarta")),
    City("Kuala Lumpur", 3.1390, 101.6869, ZoneId.of("Asia/Kuala_Lumpur")),
    City("Makkah", 21.4225, 39.8262, ZoneId.of("Asia/Riyadh")),
    City("Dubai", 25.2048, 55.2708, ZoneId.of("Asia/Dubai")),
    City("Karachi", 24.8607, 67.0011, ZoneId.of("Asia/Karachi")),
)
```

In a real app you'd use the device's location and look up its zone.

## Step 4: find the next prayer, even after Isha

`PrayerTimes` holds one civil day. Its `next(at)` returns the first prayer after an instant, and returns `null` once Isha has passed rather than guessing about tomorrow. Handling that is a few lines: calculate tomorrow and take its Fajr.

```kotlin
/** One civil day of prayer times for [city], [days] after the city's today. */
fun dayOf(city: City, method: CalculationMethod, now: Instant, days: Long = 0): PrayerTimes =
    PrayerTimes.calculate(
        date = now.atZone(city.zone).toLocalDate().plusDays(days),
        latitude = city.latitude,
        longitude = city.longitude,
        zone = city.zone,
        parameters = method.parameters,
    )

/** The next prayer and when it starts, rolling over to tomorrow's Fajr after Isha. */
fun nextPrayer(city: City, method: CalculationMethod, now: Instant): Pair<Prayer, ZonedDateTime> {
    val today = dayOf(city, method, now)
    today.next(now)?.let { return it to today[it] }
    return Prayer.FAJR to dayOf(city, method, now, days = 1).fajr
}
```

`now.atZone(city.zone).toLocalDate()` is the date **in that city**. At 23:00 in Jakarta, a phone in London still shows 16:00 on the same date, and at 05:00 in Jakarta the London phone is still on yesterday. Taking the date from the city's zone is what keeps the list on the right day.

Every function takes `now` as a parameter instead of calling `Instant.now()` itself. That pays off in step 6.

## Step 5: the screen

A `LaunchedEffect` updates `now` once a second, and each recomposition recalculates. Recalculating every second is fine, because the work is a few trig functions in C.

```kotlin
@Composable
fun HomeScreen(clock: () -> Instant) {
    var city by remember { mutableStateOf(cities.first()) }
    var method by remember { mutableStateOf(CalculationMethod.KEMENAG) }
    var now by remember { mutableStateOf(clock()) }

    LaunchedEffect(Unit) {
        while (true) {
            delay(1_000)
            now = clock()
        }
    }

    val today = dayOf(city, method, now)
    val (next, at) = nextPrayer(city, method, now)
    // pickers, the countdown card and the list ...
}
```

The method picker needs no strings of your own. `CalculationMethod.entries` is all 21 methods, and each carries its authority's name, read from the C table:

```kotlin
Picker("Method", method.displayName, CalculationMethod.entries, { it.displayName }) {
    method = it
}
```

That gives your users "Muslim World League", "Umm al-Qura, Makkah", "KEMENAG, Indonesia" and the rest. `Picker` is a small wrapper around Material 3's `ExposedDropdownMenuBox`, which you'll find in the full source.

The countdown and the list:

```kotlin
Text(label(next), Modifier.testTag("next-name"), style = MaterialTheme.typography.displaySmall)
Text(
    countdown(Duration.between(now, at.toInstant())),
    Modifier.testTag("countdown"),
    style = MaterialTheme.typography.headlineMedium.copy(fontFeatureSettings = "tnum"),
)
Text("at ${at.format(hhmm)}")

for (prayer in Prayer.entries) {
    ListItem(
        headlineContent = { Text(label(prayer)) },
        trailingContent = { Text(today[prayer].format(hhmm)) },
    )
}
```

`Prayer.entries` is exactly the five prescribed prayers in order, and `today[prayer]` returns each one's time. `fontFeatureSettings = "tnum"` gives the digits equal widths, so the countdown doesn't wobble as it ticks.

The clock comes in as a parameter with a default:

```kotlin
@Composable
fun NextPrayerApp(clock: () -> Instant = Instant::now) {
    MaterialTheme(colorScheme = colors) { HomeScreen(clock) }
}
```

## Step 6: test the hard case

The bug every prayer app ships at least once is the one after Isha, when the countdown goes negative or points at a Fajr that already happened. With the clock as a parameter, a Compose UI test can pin it:

```kotlin
@Test
fun afterIshaTheCountdownIsToTomorrowsFajr() {
    // 16:00 UTC is 23:00 in Jakarta, after Isha.
    compose.setContent { NextPrayerApp(clock = { Instant.parse("2026-07-12T16:00:00Z") }) }
    compose.onNodeWithTag("next-name").assertTextEquals("Fajr")

    val node = compose.onNodeWithTag("countdown").fetchSemanticsNode()
    val text = node.config[SemanticsProperties.Text].first().text
    assertTrue(text, Regex("""0[4-6]:\d{2}:\d{2}""").matches(text))
}
```

Run it with `./gradlew connectedDebugAndroidTest`. Both tests in the project pass, this one and a morning check that Dhuhr comes next.

This is an instrumented test, so it runs on a device or emulator. The library's native code is built for Android ABIs, so a plain JVM unit test can't load it. The upside is that the test runs the real C calculation, with nothing mocked.

## Going further

**Asr school and precaution minutes.** Every method's parameters are a data class, so `copy()` changes what your community follows:

```kotlin
val params = CalculationMethod.KARACHI.parameters.copy(
    asrSchool = AsrSchool.HANAFI,
    ihtiyatMinutes = 2,
)
```

**Your own method.** For a mosque whose timetable matches no published method, build the parameters directly. Isha is either an angle or a fixed interval after Maghrib, and the type makes you pick one:

```kotlin
val custom = CalculationParameters(fajrAngle = 18.0, isha = Isha.AfterMaghrib(minutes = 90))
```

**High latitudes.** Far north in summer, the sun may never sink far enough for Fajr and Isha. [Part 7 of the series](/blog/prayer-times-part-7-the-far-north-the-clock-and-the-whole-program) explains why. Every built-in method carries a substitution rule, and you can choose another with `highLatitudeRule`. If a time still has no solution, you get a [`PrayerTimesUnavailableException`](/docs/libmuslim/kotlin/prayer-times-api/api-reference#prayertimesunavailableexception) that names the missing prayers, instead of a wrong time.

**A stored setting.** Save `method.key` in DataStore and read it back with `CalculationMethod.fromKey(key)`, which returns `null` for an unknown key instead of silently picking a default.

## Where it runs

The library supports Android 8.0 (API 26) and newer on arm64-v8a, armeabi-v7a, x86 and x86_64. I ran this app and its tests on an Android 16 x86_64 emulator. The library's docs say its CI hasn't run it on a device or emulator yet, so if you try it on a physical phone, an issue on GitHub with your result would help.

## Try it

```kotlin
implementation("org.muslimtify.libmuslim:prayertimes:0.1.0")
```

- Library: [Maven Central](https://central.sonatype.com/artifact/org.muslimtify.libmuslim/prayertimes)
- Docs: [quick start](/docs/libmuslim/kotlin/prayer-times-api/quick-start) and [API reference](/docs/libmuslim/kotlin/prayer-times-api/api-reference)
- Which method to pick: [calculation methods](/docs/calculation-methods)
- Kotlin bindings: [github.com/muslimtify-org/libmuslim-kt](https://github.com/muslimtify-org/libmuslim-kt)
- The C library and the method research: [github.com/muslimtify-org/libmuslim](https://github.com/muslimtify-org/libmuslim)
- Full source of Next Prayer: [github.com/muslimtify-org/next-prayer-android](https://github.com/muslimtify-org/next-prayer-android)

If your city's mosque publishes a timetable that disagrees with one of the 21 methods by more than two minutes, open an issue with the timetable. That's the most useful bug report this project can get.
