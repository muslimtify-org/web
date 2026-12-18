---
title_meta: "Prayer times in Flutter, offline, with libmuslim"
slug: prayer-times-in-flutter-offline-with-libmuslim
title: Prayer times in Flutter, offline, in under 200 lines
description: "Build a next-prayer countdown in Flutter with the libmuslim package: 21 calculation methods computed on the device, plus a test for the countdown after Isha."
image: /img/blog/flutter-next-prayer.jpg
authors:
  - rizukirr
tags: [libmuslim, flutter]
---

<img width="1200" height="630" alt="Next Prayer app on a phone, showing a live countdown to Asr in Jakarta with the KEMENAG method" src="/img/blog/flutter-next-prayer.jpg" style={{height: 'auto'}} />

If you have ever built a Muslim app, you know the first feature request by heart: "when is the next prayer?"

The usual answer is an HTTP call to a prayer-times API. That works until the user is on a plane, in a basement mosque with no signal, or in a country where your API's default method gives Fajr 15 minutes off from what the local mosque announces. Then the one screen your users open five times a day shows a spinner, or the wrong time.

Prayer times are astronomy. The sun's position for a date and a place is a formula, and it runs on the phone itself. You don't need a server for it. The [prayer time calculation series](/blog/prayer-times-part-1-what-the-quran-and-sunnah-say) on this blog walks through that formula from the Quran and Sunnah to the final program.

`libmuslim` is that formula, and it's the same C library that calculates the times in Muslimtify. It ships 21 published calculation methods, from Muslim World League and Umm al-Qura to KEMENAG, JAKIM, Diyanet and ISNA, and its times agree with each authority's published timetables to within 1 or 2 minutes. The [`libmuslim` package](/docs/libmuslim/dart/prayer-times-api/overview) on pub.dev wraps it for Dart and Flutter through FFI.

{/* truncate */}

In this tutorial we'll build **Next Prayer**: pick a city and a method, see today's five times, and watch a live countdown to the next one. It works with no network, and the whole app fits in one `main.dart`.

## What you need

- Flutter 3.44 or newer (native assets are on by default from 3.44)
- A C compiler on your machine for desktop targets: clang or gcc on Linux, Xcode command line tools on macOS, MSVC on Windows. Android and iOS builds use the NDK and Xcode toolchains you already have.

There's no binary to download. The package ships the C source, and a Dart build hook compiles it for whatever target you build. When you run `flutter run`, the C code is built alongside your Dart code.

## Step 1: create the app and add the package

```sh
flutter create next_prayer
cd next_prayer
flutter pub add libmuslim
```

One import gives you everything:

```dart
import 'package:libmuslim/prayertimes.dart';
```

No initialisation call, no API key, no permission prompt.

## Step 2: your first prayer times

Before any UI, here's the core call. This is Jakarta today, using the Indonesian Ministry of Religious Affairs method:

```dart
final times = PrayerTimes.today(
  latitude: -6.2088,
  longitude: 106.8456,
  utcOffset: const Duration(hours: 7),
  parameters: const CalculationParameters.of(CalculationMethod.kemenag),
);

print(times.fajr);     // a UTC DateTime
print(times.next());   // Prayer.asr, or null once Isha has passed
```

Two details in this call will save you bugs later.

`utcOffset` is the offset of the **place you are asking about**, not the phone's. A user in London checking times for their family in Jakarta passes `Duration(hours: 7)` and gets Jakarta's day. The library never reads the device's time zone, because the device and the location have nothing to do with each other.

Every time comes back as a **UTC instant**. You decide how to render it. That makes the values safe to compare, subtract and store, and it moves the display decision to the one place it belongs: your UI.

## Step 3: model the cities

For the tutorial we'll hard-code a few cities. Each one stores its fixed UTC offset, so I picked cities that don't observe daylight saving time:

```dart
class City {
  const City(this.name, this.latitude, this.longitude, this.utcOffset);
  final String name;
  final double latitude;
  final double longitude;
  final Duration utcOffset;
}

const cities = [
  City('Jakarta', -6.2088, 106.8456, Duration(hours: 7)),
  City('Kuala Lumpur', 3.1390, 101.6869, Duration(hours: 8)),
  City('Makkah', 21.4225, 39.8262, Duration(hours: 3)),
  City('Dubai', 25.2048, 55.2708, Duration(hours: 4)),
  City('Karachi', 24.8607, 67.0011, Duration(hours: 5)),
];
```

In a real app you'd swap this list for the device's GPS position and a time zone lookup.

## Step 4: find the next prayer, even after Isha

`PrayerTimes` holds one civil day. Once Isha has passed, `next()` returns `null` instead of guessing about tomorrow. That's deliberate, and it's easy to handle: build tomorrow's day and take its Fajr.

```dart
/// One civil day of prayer times for [city], [days] after the city's today.
PrayerTimes dayOf(City city, CalculationMethod method, DateTime now,
        [int days = 0]) =>
    PrayerTimes.forDate(
      now.toUtc().add(city.utcOffset).add(Duration(days: days)),
      latitude: city.latitude,
      longitude: city.longitude,
      utcOffset: city.utcOffset,
      parameters: CalculationParameters.of(method),
    );

/// The next prayer and when it starts, rolling over to tomorrow's Fajr.
({Prayer prayer, DateTime at}) nextPrayer(
    City city, CalculationMethod method, DateTime now) {
  final today = dayOf(city, method, now);
  final prayer = today.next(now);
  if (prayer != null) return (prayer: prayer, at: today.timeOf(prayer));
  return (prayer: Prayer.fajr, at: dayOf(city, method, now, 1).fajr);
}
```

`now.toUtc().add(city.utcOffset)` gives the calendar date *in that city*. At 23:30 in Jakarta it's still 16:30 UTC on the same day, and `forDate` only reads the year, month and day.

`next(now)` takes the instant as an argument. That one parameter makes the whole thing testable, as you'll see in step 7.

## Step 5: format times in the city's clock

Since every value is UTC, showing it in the city's clock is one `add`:

```dart
String hhmm(DateTime utc, City city) {
  final t = utc.toUtc().add(city.utcOffset);
  return '${t.hour.toString().padLeft(2, '0')}:'
      '${t.minute.toString().padLeft(2, '0')}';
}

String countdown(Duration d) {
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(d.inHours)}:${two(d.inMinutes % 60)}:${two(d.inSeconds % 60)}';
}
```

If you'd rather show times in the phone's own zone, call `.toLocal()` instead. You choose per screen.

## Step 6: the screen

The UI is a `StatefulWidget` with two dropdowns, a countdown and five rows. A one-second `Timer` triggers a rebuild, and each rebuild recalculates. That's cheap enough to do every second because the work is a few trig functions in C.

The method dropdown comes for free. Every `CalculationMethod` carries its authority's own name, read from the C table:

```dart
DropdownButtonFormField<CalculationMethod>(
  initialValue: method,
  isExpanded: true,
  decoration: const InputDecoration(labelText: 'Method'),
  items: [
    for (final m in CalculationMethod.values)
      DropdownMenuItem(value: m, child: Text(m.displayName)),
  ],
  onChanged: (m) => setState(() => method = m!),
),
```

That gives your users all 21 methods, labelled "Muslim World League", "Umm al-Qura, Makkah", "KEMENAG, Indonesia" and so on, with no strings to maintain.

The build method ties it together:

```dart
@override
Widget build(BuildContext context) {
  final now = widget.clock();
  final today = dayOf(city, method, now);
  final next = nextPrayer(city, method, now);
  final text = Theme.of(context).textTheme;

  return Scaffold(
    appBar: AppBar(title: const Text('Next Prayer')),
    body: ListView(
      padding: const EdgeInsets.all(24),
      children: [
        // city dropdown, method dropdown ...
        Text(label(next.prayer), key: const Key('next-name'),
            style: text.headlineMedium, textAlign: TextAlign.center),
        Text(countdown(next.at.difference(now)), key: const Key('countdown'),
            style: text.displayMedium, textAlign: TextAlign.center),
        Text('at ${hhmm(next.at, city)}', style: text.titleMedium,
            textAlign: TextAlign.center),
        for (final p in Prayer.values)
          ListTile(
            title: Text(label(p)),
            trailing: Text(hhmm(today.timeOf(p), city), style: text.titleLarge),
          ),
      ],
    ),
  );
}
```

<img width="645" height="1000" alt="Next Prayer screen: city and method pickers, the countdown to Asr, and today's five prayer times" src="/img/blog/flutter-next-prayer-screenshot.jpg" style={{height: 'auto', maxWidth: '320px'}} />

`Prayer.values` is exactly the five prescribed prayers, and `timeOf` maps each to its time, so the list is a plain `for` loop.

Notice `widget.clock()` instead of `DateTime.now()`. The app takes the clock as a constructor parameter that defaults to `DateTime.now`:

```dart
class NextPrayerApp extends StatelessWidget {
  const NextPrayerApp({super.key, this.clock = DateTime.now});
  final DateTime Function() clock;
  // ...
}
```

## Step 7: test the hard case

The bug every prayer app ships at least once is the one after Isha, when the countdown goes negative or shows yesterday's Fajr. With an injectable clock, you can test it without waiting until midnight:

```dart
testWidgets("after Isha the countdown rolls into tomorrow's Fajr",
    (tester) async {
  // 16:00 UTC is 23:00 in Jakarta.
  await tester.pumpWidget(
    NextPrayerApp(clock: () => DateTime.utc(2026, 12, 18, 16)),
  );
  expect(tester.widget<Text>(find.byKey(const Key('next-name'))).data, 'Fajr');
  final cd = tester.widget<Text>(find.byKey(const Key('countdown'))).data!;
  expect(cd, matches(RegExp(r'^0[4-6]:\d{2}:\d{2}$')));
});
```

```
$ flutter test
00:00 +2: All tests passed!
```

The C library runs inside `flutter test` too. Your tests check real prayer times, with no mocks.

## Going further

A few things the package handles that this tutorial left out:

**Asr school and precaution minutes.** Many communities follow the Hanafi Asr or add a few minutes of *ihtiyat* to every time. Both layer on top of a published method:

```dart
const CalculationParameters.of(
  CalculationMethod.karachi,
  asrSchool: AsrSchool.hanafi,
  ihtiyat: 2,
);
```

**High latitudes.** In Oslo or Reykjavik in June, the sun never sinks far enough for Fajr and Isha to have a true solution. [Part 7 of the series](/blog/prayer-times-part-7-the-far-north-the-clock-and-the-whole-program) explains why. Each method carries its authority's own substitution rule by default. If you turn substitution off and a time doesn't exist, you get a [`PrayerTimesUnavailable`](/docs/libmuslim/dart/prayer-times-api/api-reference#prayertimesunavailable) exception that names the missing prayers, instead of a silent wrong value.

**Your own method.** `CalculationParameters.custom(fajrAngle: 18.0, ishaInterval: 90)` covers the mosque down the road whose timetable no published method matches.

## Where it runs

The build hook compiles the C source for Android, iOS, Linux, macOS and Windows. Web isn't supported, since there's no C runtime to compile into. I built and ran this app on Linux desktop. The package README is upfront that Linux x64 is the only target its test suite has run on so far, so if you try Android, iOS, macOS or Windows, an issue on GitHub with your result would help.

## Try it

```sh
flutter pub add libmuslim
```

- Package: [pub.dev/packages/libmuslim](https://pub.dev/packages/libmuslim)
- Docs: [quick start](/docs/libmuslim/dart/prayer-times-api/quick-start) and [API reference](/docs/libmuslim/dart/prayer-times-api/api-reference)
- Which method to pick: [calculation methods](/docs/calculation-methods)
- Dart bindings: [github.com/muslimtify-org/libmuslim-dart](https://github.com/muslimtify-org/libmuslim-dart)
- The C library and the method research: [github.com/muslimtify-org/libmuslim](https://github.com/muslimtify-org/libmuslim)
- Full source of Next Prayer: [github.com/muslimtify-org/next-prayer](https://github.com/muslimtify-org/next-prayer)

If your city's mosque publishes a timetable that disagrees with one of the 21 methods by more than two minutes, open an issue with the timetable. That's the most useful bug report this project can get.
