---
title: "libmuslim C Hijri calendar library"
sidebar_label: Overview
sidebar_position: 1
description: "hijri.h converts between Gregorian and Hijri dates in C: tabular, astronomical and crescent visibility criteria, plus a registry of authorities."
---

# Hijri calendar API

`hijri.h` converts between Gregorian and Hijri dates. It is a single-file C header with no dependency beyond `<math.h>`, and it is independent of `prayertimes.h`. Neither header includes the other. These pages describe `hijri.h` v0.8.0, shipped in libmuslim release `2026.12.03`.

The Hijri calendar is lunar, so a month begins when the new crescent is first seen. What counts as "seen" is not one rule but several, and different authorities answer it differently. This header does not hide that. It gives you the astronomy, the individual criteria, the raw quantities each criterion thresholds, and a registry of named authorities that records which rule each one is computed from and how well that rule reproduces its calendar. The choice of criterion or authority stays with you.

## Four layers

Pick the lowest layer that answers your question.

| Layer | Use when | Entry point |
| --- | --- | --- |
| **Tabular** | You want a fast, deterministic, offline date and do not need astronomical accuracy | `hijri_tabular_from_jd()` |
| **Authority registry** | You want the calendar a named authority, such as Kemenag, JAKIM, Diyanet or Umm al-Qura, is computed from | `hijri_authority_from_gregorian()` |
| **Local predicates** | You want a date from a named criterion evaluated at one observer location | `hijri_from_gregorian_with_local_predicate()` |
| **Evening parameters** | You want the raw numbers and will apply your own rule | `hijri_compute_evening_parameters()` |

The tabular layer is arithmetic. It applies a fixed 30-year leap cycle and never computes a Moon position, so it is fast and reproducible but can differ from an observed calendar by a day or two.

The authority registry, available since `v0.2.0`, wraps the layers below it. Each entry names a rule, the point it is evaluated at, the dates the library has a source for that rule governing, and how many of the authority's own month starts it reproduces. When you have an authority's announced month starts, `hijri_authority_from_gregorian_announced()` applies them over the registry.

The other two layers compute real Sun and Moon positions.

## A calculation is not a national calendar

This is the most important thing on this page.

`hijri_from_gregorian_with_local_predicate()` evaluates one criterion at one latitude and longitude. It does not aggregate a decision across a country, it does not model an official `itsbat` meeting, and it does not weigh sighting testimony. Real authorities do all three.

A registry entry is the same kind of thing. It is a calculation profile, not the authority. It computes the entry's rule at one reference point, or reads a published table, or searches the globe under a stated global rule, and chains the result month to month. Kemenag rules after an `itsbat` session, Malaysia and Brunei by royal proclamation, Singapore by its Mufti, and each can depart from the calculation.

For Indonesia, the library reproduces the Kemenag calendar on 33 of 37 month starts and never starts a month early. The gap is not an ephemeris error, it is the difference between a calculation and a decision made by people. Against the published calendars of Malaysia, Singapore and Brunei, every month from 2024 to 2026 that each publishes, the same criterion supports every month start and is never a day early: 37 starts for JAKIM, 27 for MUIS and 27 for Brunei.

Use these results to compute, to check, and to explain. Do not present a result as an authority's declaration. Where an authority has announced a month start, pass the announcement to `hijri_authority_from_gregorian_announced()`, which is the only exact answer where a country decides by sighting.

## Criteria included

| Predicate | Rule |
| --- | --- |
| `HIJRI_PREDICATE_MABIMS_1992` | Altitude 2 deg, elongation 3 deg, Moon age 8 hours |
| `HIJRI_PREDICATE_MABIMS_2021` | Altitude 3 deg, topocentric elongation 6.4 deg |
| `HIJRI_PREDICATE_WUJUDUL_HILAL` | Conjunction before sunset and the upper limb above the horizon |
| `HIJRI_PREDICATE_LAG_AT_LEAST_5_MINUTES` | Moonset at least 5 minutes after sunset |
| `HIJRI_PREDICATE_ALTITUDE_5_ELONGATION_8` | Topocentric altitude 5 deg, geocentric elongation 8 deg |
| `HIJRI_PREDICATE_CONJUNCTION_AND_MOONSET` | Conjunction before sunset and moonset after sunset |
| `HIJRI_PREDICATE_GEOCENTRIC_ALTITUDE_5_ELONGATION_8` | Geocentric altitude 5 deg, geocentric elongation 8 deg, as KHGT states them |
| `HIJRI_PREDICATE_EGYPT_DAR_AL_IFTA` | Moonset after sunset, and 15 h 40 min or more from the conjunction to that moonset |

MABIMS is the shared criterion of Brunei, Indonesia, Malaysia and Singapore. Wujudul Hilal is the Muhammadiyah rule through the end of 1446 AH. From 1447 AH Muhammadiyah follows KHGT (Kalender Hijriah Global Tunggal), which the registry carries as `HIJRI_AUTHORITY_MUHAMMADIYAH_KHGT`. Selecting Wujudul Hilal for a later date computes the criterion Muhammadiyah used before, not the one it uses now.

`HIJRI_PREDICATE_EGYPT_DAR_AL_IFTA` is the astronomical half of Dar al-Ifta al-Misriyya's fatwa 12825 of 16 June 2016. The fatwa also requires the crescent to be seen, which no calculation can supply.

`HIJRI_PREDICATE_LAG_AT_LEAST_5_MINUTES`, `HIJRI_PREDICATE_ALTITUDE_5_ELONGATION_8` and `HIJRI_PREDICATE_CONJUNCTION_AND_MOONSET` are neutrally named on purpose. They claim no authority and are there for research and comparison.

There is also `hijri_umm_al_qura_from_gregorian()`, a dedicated Mecca-based policy backed by the published Umm al-Qura table, and standalone implementations of the **Yallop** and **Odeh** visibility models, which grade visibility into zones rather than returning a yes or no.

## Authorities included

| Authority | Rule | Reference point | Checked against |
| --- | --- | --- | --- |
| `HIJRI_AUTHORITY_KEMENAG` | MABIMS 2021 | Sabang | 33 of 37 official calendar months |
| `HIJRI_AUTHORITY_JAKIM` | MABIMS 2021 | Kuala Lumpur | 37 of 37 official calendar months |
| `HIJRI_AUTHORITY_MUIS` | MABIMS 2021 | Singapore | 27 of 27 official calendar months |
| `HIJRI_AUTHORITY_BRUNEI_KHEU` | MABIMS 2021 | Kuala Lumpur | 27 of 27 official calendar months |
| `HIJRI_AUTHORITY_UMM_AL_QURA` | Published table | none | 198 of 198 months |
| `HIJRI_AUTHORITY_MUHAMMADIYAH_WUJUDUL_HILAL` | Wujudul Hilal | Yogyakarta | 12 of 12 announced starts, through 1446 AH |
| `HIJRI_AUTHORITY_DIYANET` | Global rule, 5 deg altitude and 8 deg elongation | none | 184 of 186 official calendar months |
| `HIJRI_AUTHORITY_MUHAMMADIYAH_KHGT` | Published table for 1447 to 1492 AH, then a global rule with geocentric 5 deg altitude and 8 deg elongation | none | 552 of 552 published months from the table, 496 of 552 from the rule alone |
| `HIJRI_AUTHORITY_EGYPT_DAR_AL_IFTA` | Conjunction before sunset and moonset after sunset | Cairo | 93 of 94 announced starts, 13 of them a day early |

Brunei is evaluated at Kuala Lumpur because its Taqwim follows the regional calendar, and Bandar Seri Begawan misses two months of that shared calendar.

`HIJRI_AUTHORITY_DIYANET` computes the 2016 Istanbul rule Diyanet states in its own bulletin. Day D begins a month when the crescent reaches 5 deg of altitude and 8 deg of elongation somewhere on Earth with sunset before 00:00 UT of D, or on the Americas mainland provided the conjunction falls before dawn in Wellington. Because it searches the globe, a conversion costs about 9 ms.

`HIJRI_AUTHORITY_MUHAMMADIYAH_KHGT` reads Muhammadiyah's published calendar from 2025-06-26 to 2070-02-11. Outside those dates it computes the rule the calendar states, the same global search with a geocentric altitude, at about 9 ms a conversion. The rule alone reproduces 496 of the 552 published months, and why the calendar departs from its stated rule is not known, so treat a date past the table as right about nine times in ten.

`HIJRI_AUTHORITY_EGYPT_DAR_AL_IFTA`, added in `v0.8.0`, computes `HIJRI_PREDICATE_CONJUNCTION_AND_MOONSET` at Cairo, the part of the fatwa Dar al-Ifta's announcements bear out. Against the 94 month starts it announced from Ramadan 1436 to Jumada al-Akhira 1448, the entry gives the announced day on 80, starts 13 a day early and 1 a day late. Dar al-Ifta decides each month by sighting, so pass its announcements to `hijri_authority_from_gregorian_announced()` for the dates they cover.

### Which entry a country uses

The header maps countries to entries as follows.

| Country | Entry |
| --- | --- |
| Indonesia | `HIJRI_AUTHORITY_KEMENAG` for the government calendar, `HIJRI_AUTHORITY_MUHAMMADIYAH_KHGT` for Muhammadiyah |
| Malaysia | `HIJRI_AUTHORITY_JAKIM` |
| Singapore | `HIJRI_AUTHORITY_MUIS` |
| Brunei | `HIJRI_AUTHORITY_BRUNEI_KHEU` |
| Saudi Arabia | `HIJRI_AUTHORITY_UMM_AL_QURA` |
| Turkey | `HIJRI_AUTHORITY_DIYANET` |
| Egypt | `HIJRI_AUTHORITY_EGYPT_DAR_AL_IFTA` |
| UAE, Qatar, Kuwait, Bahrain | `HIJRI_AUTHORITY_UMM_AL_QURA`. They follow the Saudi Supreme Court, which now and then starts a month a day after the table |
| Nigeria, Iraq | `HIJRI_AUTHORITY_UMM_AL_QURA`. Both follow the Saudi Supreme Court. For Iraq, this is the Sunni Endowment |
| Oman, Jordan | No entry. Measured, and neither Saudi calendar fits |
| Pakistan, Bangladesh, Afghanistan | No entry. Measured against every calendar in the header, and none fits well enough to recommend |

For any country, its own announced month starts passed to `hijri_authority_from_gregorian_announced()` take precedence over the entry. The scores behind this mapping are in the libmuslim [README](https://github.com/muslimtify-org/libmuslim/blob/main/README.md).

## Supported range

Four things bound this header, and they bind in different places. Since `v0.1.1` the range is a measured contract rather than a description of whatever the tests happened to cover.

| Bound | Range | What sits outside it |
| --- | --- | --- |
| **Validated** | 1900 to 2100 | Nothing is checked against an independent ephemeris, so the error bar below stops being measured |
| **Umm al-Qura table** | 1882-11-12 to 2174-11-25 | `hijri_umm_al_qura_from_gregorian()` falls back to reconstruction. `hijri_umm_al_qura_covers()` tells the two apart |
| **Delta T model** | adequate 1600 to 2200 | Worst case 0.005 deg of lunar longitude, below the 0.0051 deg the lunar series itself carries, so this is never the binding constraint |

Use the header freely from 1600 to 2200. Treat 1882 to 2174 as the range where Umm al-Qura is a published table rather than a reconstruction. Each registry entry also carries the period its rule is sourced as governing, covered in the [API reference](./api-reference#authority-registry).

### The real limit is the margin, not the date

Every criterion here thresholds a continuous quantity, so an evening whose value sits inside the error bar of its threshold has an answer the library cannot stand behind. Counting evenings at Mecca under MABIMS 2021 where a term sits within 0.0070 deg of its threshold, which is the worst topocentric elongation error measured against JPL DE440, the answer is between 4 and 10 per century, and it is flat: the 1600s and the 2300s both show 4.

There is no sign of the calculation degrading with distance from J2000. What degrades outside 1900 to 2100 is confidence in the error bar itself, because it stops being measured. Expect a handful of evenings per century where the verdict is a coin toss the arithmetic cannot settle, at any epoch including the present one.

### Latitude: nothing breaks, things stop existing

Ten years of evenings, 2020 to 2029, longitude 0, MABIMS 2021, counting what a caller actually gets back:

| Latitude | Verdict | No sunset | No moonset |
| --- | --- | --- | --- |
| 0 | 96.58% | 0.00% | 3.42% |
| 40 | 96.69% | 0.00% | 3.31% |
| 60 | 96.82% | 0.00% | 3.18% |
| 63 | 88.20% | 0.00% | 11.80% |
| 66 | 67.12% | 4.76% | 28.11% |
| 70 | 34.08% | 33.97% | 31.95% |
| 80 | 6.71% | 71.20% | 22.09% |
| 89 | 0.05% | 97.24% | 2.71% |

Flat to 60, then the verdict rate collapses. Nothing is wrong in that collapse. Above the polar circles the Sun genuinely does not set for part of the year, and a criterion thresholding the Moon's altitude at sunset has nothing to threshold. The statuses say so.

The accuracy margin does not vary with latitude at all: between 0 and 2 evenings per 3653 sit inside the error bar, at every latitude from 0 to 89, with no trend. The geographic limit is availability, not accuracy.

:::note The 3.4% at the equator is not a latitude effect

It is the Moon's own period. `hijri_find_moonset()` scans 24 hours from sunset and the Moon sets once per 24h 50m, so roughly one evening in thirty holds no moonset anywhere on Earth, Jakarta and Mecca included. That comes back as `HIJRI_EVENT_NOT_FOUND`, which is a normal result rather than a reserved one.
:::

So: use the header freely to latitude 60, where better than 96 percent of evenings yield a verdict and the rest are the Moon's period rather than anything geographic. Between 60 and the polar circles expect a growing share of evenings with no answer. Above them expect most evenings to have none, check the status before the value, and decide at the application level what a calendar does when its criterion cannot be evaluated. That last question is open, and it is the same one [libmuslim#51](https://github.com/muslimtify-org/libmuslim/issues/51) asks for prayer times.

### Longitude and elevation

Longitude is safe, and it is worth knowing why it is only almost safe. This header carries no time zone database and derives local midnight from longitude as mean solar time, so "the evening of date D" is the solar-day evening rather than the civil-day one. Measured over every evening of 2025 at the five zones furthest from their solar meridian, Kashgar, Adak, Vigo, Urumqi and Anchorage, with gaps up to 2.93 hours, zero evenings land on another civil day. Sunset sits far enough from midnight that a three hour offset never crosses a date boundary. If you need civil-day semantics, resolve the offset yourself and use the JD-based entry points.

`loc->elevation_m` is carried but very nearly inert. It does not lower the sunset target and does not correct parallax. Both omissions are deliberate and both were measured: each correction made agreement with published calendars worse.

## Adding it to your project

Header-only, so there is nothing to build or link beyond the system math library:

```bash
curl -LO https://github.com/muslimtify-org/libmuslim/releases/latest/download/hijri.h
```

Pin the tag rather than `main`. `main` moves, and a header that silently changes under a vendored copy is the failure this convention exists to avoid. The header's own version, v0.8.0, is separate from the release tag: use the version for compatibility and the tag to pin a download.

Define the implementation macro in **exactly one** translation unit:

```c
#define HIJRI_IMPLEMENTATION
#include "hijri.h"
```

:::caution That file must reach the header once

The include guard suppresses the declarations on a repeat include, but the implementation block sits outside it. If the file defining `HIJRI_IMPLEMENTATION` also includes another header that pulls in `hijri.h`, the implementation expands twice and you get `redefinition of 'hijri__norm_deg'`.

The reliable pattern is a dedicated translation unit that includes nothing else:

```c
// hijri.c
#define HIJRI_IMPLEMENTATION
#include "hijri.h"
```

:::

Then compile, linking the math library:

```bash
cc your_app.c hijri.c -lm -o your_app
```

Define `HIJRI_STATIC` before including the header to make every function `static` instead of externally linked, which suits a single translation unit project that exports no symbols.

The whole public interface is wrapped in `extern "C"`, so the header works from C++ as well as C.

## License

The [Apache License 2.0](https://github.com/muslimtify-org/libmuslim/blob/main/LICENSE), the same as the rest of libmuslim. Free for open-source and commercial use under the license's terms. The source lives at [github.com/muslimtify-org/libmuslim](https://github.com/muslimtify-org/libmuslim).

Continue to the [Quick start](./quick-start), or jump to the [API reference](./api-reference).
