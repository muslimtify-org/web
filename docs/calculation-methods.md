---
title: Calculation methods
sidebar_position: 4
description: "The 21 prayer time calculation methods Muslimtify supports, their Fajr and Isha angles, Asr madzhab, and how times are kept at high latitudes."
---

# Calculation methods

Muslimtify derives prayer times from your coordinates, date, and timezone using
established astronomical algorithms, entirely on your machine. A **calculation
method** is the set of parameters a religious authority uses to define the edges of
each prayer window, mainly the twilight angles for Fajr and Isha.

Set your method with [`muslimtify method`](./command.md#muslimtify-method), the
default is `kemenag`.

## How a method is defined

Each built-in method sets a handful of parameters:

- **Fajr / Isha angle**: how far the sun sits below the horizon (in degrees) at the
  start of Fajr and the start of Isha. A larger angle means an earlier Fajr and a
  later Isha.
- **Isha interval**: some authorities (Umm al-Qura, Qatar, Gulf, Portugal) define
  Isha as a fixed number of minutes after Maghrib instead of an angle.
- **Maghrib offset**: a small number of minutes added after sunset. Only Portugal
  and the Moonsighting Committee use one (3 minutes).
- **Ihtiyat**: a precautionary margin added to every prayer time. Only Kemenag (+2 min) and Jordan (+5 min) apply one, every other method uses 0.

The Asr time is **not** part of the method. It is controlled separately by your
madzhab and applies identically across every method, see
[Asr and madzhab](#asr-and-madzhab).

## Which method for your country

`muslimtify method --auto` picks the method from your detected country:

| Country | Method |
| --- | --- |
| Indonesia | `kemenag` |
| Malaysia, Brunei | `jakim` |
| Singapore | `singapore` |
| Pakistan, India, Bangladesh, Afghanistan | `karachi` |
| Saudi Arabia, Yemen | `makkah` |
| United Arab Emirates | `dubai` |
| Qatar | `qatar` |
| Kuwait | `kuwait` |
| Bahrain, Oman | `gulf` |
| Jordan, Palestine | `jordan` |
| Egypt, Libya, Sudan | `egypt` |
| Tunisia | `tunisia` |
| Algeria | `algeria` |
| Morocco | `morocco` |
| Turkey | `turkey` |
| France | `france` |
| Portugal | `portugal` |
| Russia | `russia` |
| United States, Canada | `isna` |
| Everywhere else | `mwl` |

These are starting points. If your mosque publishes a timetable, compare it with
`muslimtify show` and pick the method that matches, for example with
`muslimtify method isna`.

## Method parameters

All angles are in degrees. "Isha interval" is minutes after Maghrib, used when the method is not angle-based. "Ihtiyat" is the precautionary margin added to each prayer.

| Key | Organization | Fajr | Isha angle | Isha interval | Maghrib offset | Ihtiyat |
| --- | --- | --- | --- | --- | --- | --- |
| `mwl` | Muslim World League | 18.0 | 17.0 | — | 0 | 0 |
| `makkah` | Umm al-Qura, Makkah | 18.5 | — | 90 min | 0 | 0 |
| `isna` | ISNA (North America) | 15.0 | 15.0 | — | 0 | 0 |
| `egypt` | Egyptian General Authority | 19.5 | 17.5 | — | 0 | 0 |
| `karachi` | Univ. of Islamic Sciences, Karachi | 18.0 | 18.0 | — | 0 | 0 |
| `turkey` | Diyanet, Turkey | 18.0 | 17.0 | — | 0 | 0 |
| `singapore` | MUIS, Singapore | 20.0 | 18.0 | — | 0 | 0 |
| `jakim` | JAKIM, Malaysia | 20.0 | 18.0 | — | 0 | 0 |
| `kemenag` | Kemenag, Indonesia (default) | 20.0 | 18.0 | — | 0 | +2 |
| `france` | UOIF, France | 12.0 | 12.0 | — | 0 | 0 |
| `russia` | Spiritual Administration, Russia | 16.0 | 15.0 | — | 0 | 0 |
| `dubai` | GAIAE, Dubai | 18.2 | 18.2 | — | 0 | 0 |
| `qatar` | Ministry of Awqaf, Qatar | 18.0 | — | 90 min | 0 | 0 |
| `kuwait` | Ministry of Awqaf, Kuwait | 18.0 | 17.5 | — | 0 | 0 |
| `jordan` | Ministry of Awqaf, Jordan | 18.0 | 18.0 | — | 0 | +5 |
| `gulf` | Gulf Region (general) | 19.5 | — | 90 min | 0 | 0 |
| `tunisia` | Ministry of Religious Affairs | 18.0 | 18.0 | — | 0 | 0 |
| `algeria` | Ministry of Religious Affairs | 18.0 | 17.0 | — | 0 | 0 |
| `morocco` | Ministry of Habous, Morocco | 19.0 | 17.0 | — | 0 | 0 |
| `portugal` | Comunidade Islamica de Lisboa | 18.0 | — | 77 min | 3 min | 0 |
| `moonsighting` | Moonsighting Committee | 18.0 | 18.0 | — | 3 min | 0 |

All computed times are rounded **up** to the next whole minute (the Kemenag
convention), for every method.

## Simplifications to be aware of

Muslimtify implements each method from its core angle/interval parameters. A few
authorities apply extra, calendar- or location-specific adjustments in their
official schedules that Muslimtify intentionally does **not** replicate:

- **Umm al-Qura (`makkah`)**: Isha is a fixed **90 minutes** after Maghrib all year.
  The official Saudi calendar switches to 120 minutes during Ramadan and advances the
  printed times by ~3 minutes, Muslimtify does neither.
- **Diyanet (`turkey`)**: the official Turkish times add a *temkin* margin to some
  prayers, which Muslimtify does not apply. In Diyanet's 2026 calendar for Istanbul,
  Dhuhr is about 5 minutes later than Muslimtify's, Asr about 4 and Maghrib about 7.
  Fajr and Isha match. To follow the official times, set a per-prayer
  [offset](./configuration.md#prayers-and-offsets).
- **Dubai (`dubai`)**: Muslimtify uses the plain 18.2°/18.2° angles. The small
  per-prayer rounding offsets seen in some official UAE tables are not applied.
- **Moonsighting (`moonsighting`)**: Muslimtify treats this as a fixed 18° baseline
  angle plus a 3-minute Maghrib offset. The committee's real method uses seasonal,
  latitude-dependent curve-fit functions and multiple *shafaq* modes, those are not
  implemented.
- **Morocco (`morocco`)**: official times are adjusted manually per city by the
  Ministry of Habous. Muslimtify approximates with the 19.0°/17.0° angles only.

Where these differences matter for your local mosque, use the per-prayer
[offset](./configuration.md#prayers-and-offsets) to line the times up exactly.

## Notable per-method details (as implemented)

- **Kemenag (`kemenag`, default)**: applies an *ihtiyat* precaution of +2 minutes to every prayer. See [Kemenag, the default](#kemenag-the-default).
- **Jordan (`jordan`)**: applies a +5 minute *ihtiyat* to every prayer. This is a whole-schedule margin, not a Maghrib-only offset.
- **Portugal (`portugal`)**: Isha is a fixed 77-minute interval after Maghrib, and
  Maghrib itself is set 3 minutes after sunset.
- **Moonsighting (`moonsighting`)**: Maghrib is set 3 minutes after sunset, Fajr and
  Isha use the 18° angle.

## Asr and madzhab

The madzhab you choose affects only the **Asr** calculation, through the shadow
factor `n`. It is applied the same way regardless of which calculation method is
active.

| Madzhab | Shadow factor | Rule |
| --- | --- | --- |
| Standard (Shafi'i, Maliki, Hanbali) | 1 | Shadow = object height + noon shadow |
| Hanafi | 2 | Shadow = 2× object height + noon shadow |

Set it with [`muslimtify madzhab shafi`](./command.md#muslimtify-madzhab) or
`hanafi`. The default is `shafi` (Standard).

## Kemenag, the default

Kemenag (the Indonesian Ministry of Religious Affairs) is the default because
Muslimtify originated in Indonesia and Kemenag is a well-validated, widely-used
standard there. Its parameters:

- Fajr angle **20°**, Isha angle **18°** (shared with JAKIM and MUIS).
- **Ihtiyat**: +2 minutes on all prayer times.
- **Rounding**: always rounds up (ceiling) to the next minute.

Academic comparisons of calculation against observation in Indonesia find
differences of only 0–3 minutes, which is considered within acceptable limits.

## Accuracy and tolerance

No major authority publishes a formal, quantified accuracy standard. In practice:

- The general jurisprudential consensus is that **±5 minutes** from the "true" time
  is acceptable.
- A few methods carry a small precautionary *ihtiyat* buffer (Kemenag +2 minutes, Jordan +5),
  most apply none.
- Muslimtify's sunset, which is Maghrib, agrees with a solver validated against NASA JPL's DE440 ephemeris to within **7 seconds** everywhere between 60° N and 60° S, measured over every day of 2025. Closer to the polar circles the sun meets the horizon at a shallow angle, so a tiny difference in its position becomes a larger difference in time, up to about 2 minutes. Either way, the choice of method (its Fajr/Isha angles) has far more effect on the result than the algorithm itself.

If your calculated times differ slightly from a local mosque's printed schedule,
that is expected: mosques often apply their own offsets. You can match them with the
per-prayer **offset** in [Configuration](./configuration.md#prayers-and-offsets).

## High latitudes

At high latitudes (roughly above 48–50° N/S) the sun may never reach the required depression angle in summer, so the standard Fajr/Isha formula has no solution. When that happens, and a real night still exists, Muslimtify falls back to the **angle-based** approximation: it treats the twilight angle as a fraction of the night and places Fajr and Isha that fraction before sunrise / after sunset. Moonsighting uses one seventh of the night instead, as its committee publishes. If you live at a high latitude and see unusual Fajr or Isha times around the solstices, this is why.

Inside the polar circle there is no sunrise or sunset at all, so there is no night to take a fraction of and the approximation above is undefined. Since **v0.5.0**, every method answers that case. All but one divide the day the way it is divided at **latitude 45°**. Moonsighting keeps the rule its committee publishes: one seventh of the night, anchored at latitude 60°. That latitude comes from the Islamic Fiqh Council of the Muslim World League, ninth session (Rajab 1406 AH), which pins it for the zone beyond 66°.

Most calculation authorities publish no rule for the polar case, so the 45° is Muslimtify's choice, not theirs. Scholars give two rules for it, both reasoning from the hadith of al-Dajjal, where the instruction is to estimate the prayer times:

- **Follow the nearest land** where the prayer times can be told apart (*ittiba' aqrab al-bilad*). This is the majority position, given by the Permanent Committee for Scholarly Research and Ifta in fatwa 2769. The Fiqh Council's 45° is one way of pinning that land down.
- **Follow the timings of Makkah**, given by Dar al-Ifta al-Misriyyah in fatwa 2806 of 2010.

Sources on both sides call the choice between them *ijtihad* rather than one being correct, and AMJA fatwa 21730 leaves it to local religious authorities. If your community follows a different rule, use its timetable.

## Custom method

If none of the built-in methods fits, set a custom one directly in `config.json`:

```json
"calculation": {
  "method": "custom",
  "madhab": "shafi"
}
```

Then provide your own `fajr_angle` and `isha_angle` values (in degrees). See
[Configuration](./configuration.md#calculation-method-and-madzhab).
