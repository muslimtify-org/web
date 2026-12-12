---
title: "libmuslim C Hijri calendar API reference"
sidebar_label: API reference
sidebar_position: 3
description: "Every public type and function in libmuslim's hijri.h: tabular conversion, new moon and crescent visibility criteria, and the authority registry."
---

# API reference

Every public type and function in `hijri.h` v0.11.0. All angles are in degrees, all distances as noted per field, and all instants are Julian Days unless a name says otherwise.

## Configuration macros

```c
#define HIJRI_IMPLEMENTATION   /* in exactly one translation unit */
#define HIJRI_STATIC           /* optional: every function becomes static */
```

Every function is declared with `HIJRIDEF`, which expands to `extern`, or to `static` when `HIJRI_STATIC` is defined. Define `HIJRIDEF` yourself before including the header to override both.

## Time scales

Julian Day arguments are **UT** unless the parameter name ends in `_tt`. The distinction is not cosmetic: the two differ by `delta T`, which is about 69 seconds today and grows for dates far from the present.

```c
double hijri_delta_t_seconds(double jd);
double hijri_jd_tt_from_ut(double jd_ut);
```

The position functions take TT, the event finders take UT and convert internally.

## Calendar arithmetic

```c
double hijri_jd_from_gregorian(int year, int month, double day);
void   hijri_gregorian_from_jd(double jd, int *year, int *month, double *day_frac);
int    hijri_jd_weekday(double jd);         /* 0 = Sunday ... 6 = Saturday */
double hijri_julian_centuries(double jd);   /* Julian centuries since J2000.0 */
```

`day` is a `double` so a fraction can carry a time of day. Noon on the 27th is `27.5`.

## Tabular calendar

```c
typedef struct {
    int year;
    int month;   /* 1 = Muharram ... 12 = Dhu al-Hijjah */
    int day;     /* 1..30 */
} HijriDate;

double    hijri_tabular_to_jd(HijriDate date);
HijriDate hijri_tabular_from_jd(double jd);
int       hijri_tabular_date_valid(HijriDate date);
```

A fixed 30-year leap cycle with 11 leap years of 355 days, sometimes called the Kuwaiti algorithm. Its epoch is 1 Muharram 1 AH = JD 1948439.5. No astronomy, no observer, and reproducible on any machine. It can differ from an observed calendar by a day or two.

`hijri_tabular_to_jd()` is unchecked arithmetic by design. An out-of-range month or day is not rejected, it produces a plausible wrong Julian Day. Call `hijri_tabular_date_valid()` first if the date came from a user. `hijri_tabular_from_jd()` rejects non-finite and out-of-range input and returns the sentinel `{0, 0, 0}` instead of a garbage date.

Hijri years 1 through 9999 are round tripped in the test suite, along with years -999 through 0. `hijri_tabular_date_valid()` checks the wider representable range, year -999999 to 999999, which is bounded by `int` overflow rather than by what the tests cover.

## Location

```c
typedef struct {
    double latitude_deg;
    double longitude_deg;
    double elevation_m;
    const char *name;   /* optional, for logging */
} HijriLocation;

static const HijriLocation HIJRI_LOCATION_MECCA = {21.4225, 39.8262, 240.0, "Mecca"};
```

Latitude is positive north and longitude positive east. `name` is never read by the library. `HIJRI_LOCATION_MECCA` is a convenience constant, the location the Umm al-Qura criterion uses.

## Sunset conventions

Sunset is not one definition. These pin refraction at the horizon and the solar semidiameter, which together set how far below the geometric horizon the Sun's center sits at the moment called sunset.

```c
typedef struct {
    double refraction_at_horizon_deg;
    double solar_semidiameter_arcsec_at_1au;
} HijriSunsetConvention;
```

| Constant | Refraction | Semidiameter |
| --- | --- | --- |
| `HIJRI_SUNSET_CONVENTION_MUHAMMADIYAH` | 0.575 | 959.63 |
| `HIJRI_SUNSET_CONVENTION_KEMENAG` | 0.575 | 959.63 |
| `HIJRI_SUNSET_CONVENTION_ASTRONOMICAL` | 0.5667 | 959.63 |

The semidiameter is stored at 1 au and divided by the Sun's distance at the sampled instant, so the sunset target varies over the year.

Muhammadiyah and Kemenag are numerically identical today. They are separate constants because they are separate sources, and either could change without the other.

Pass the convention that matches the criterion you are evaluating. Mixing a Kemenag threshold with the astronomical convention gives a number that belongs to neither.

## Sun and Moon positions

```c
typedef struct {
    double apparent_longitude_deg;    /* geocentric ecliptic longitude */
    double right_ascension_deg;
    double declination_deg;
    double distance_au;
    double obliquity_deg;             /* true obliquity of the ecliptic */
} HijriSunPosition;

typedef struct {
    double geocentric_longitude_deg;
    double geocentric_latitude_deg;
    double distance_km;
    double right_ascension_deg;
    double declination_deg;
    double horizontal_parallax_deg;   /* geocentric horizontal parallax */
} HijriMoonPosition;

HijriSunPosition  hijri_sun_position(double jd_tt);
HijriMoonPosition hijri_moon_position(double jd_tt);
void hijri_moon_topocentric(const HijriMoonPosition *geo, double jd_ut,
                            double latitude_deg, double longitude_deg,
                            double elevation_m,
                            double *ra_topo_deg, double *dec_topo_deg);
```

:::note The two bodies are in different frames

`hijri_sun_position()` returns **apparent** coordinates, referred to the true equinox of date, with nutation and aberration applied. `hijri_moon_position()` returns **geometric** coordinates, mean equinox of date, with neither.

This is deliberate and documented in the header. Making the frames consistent was measured and made elongation accuracy slightly worse, because the mismatch partially cancels the solar truncation error. Read the header's `ACCURACY CAVEAT` before acting on this.

:::

Measured against JPL DE440 over 24 epochs spanning 1900 to 2100:

```text
Moon    longitude 0.0051 deg    latitude 0.0006 deg    distance 41.9 km
Sun     longitude 0.0084042 deg
```

The Sun is the dominant term in the error bar, not the Moon.

## Altitudes and event finders

```c
double hijri_sun_altitude(double jd_ut, const HijriLocation *loc);
double hijri_moon_altitude(double jd_ut, const HijriLocation *loc);

HijriEventStatus hijri_find_sunset(double jd_local_midnight_ut,
                                   const HijriLocation *loc,
                                   const HijriSunsetConvention *conv,
                                   double *result_jd);
HijriEventStatus hijri_find_moonset(double jd_after,
                                    const HijriLocation *loc,
                                    const HijriSunsetConvention *conv,
                                    double *result_jd);

HijriEventStatus hijri_find_previous_conjunction(double jd_before, double *result_jd);
HijriEventStatus hijri_find_next_conjunction(double jd_after, double *result_jd);
HijriEventStatus hijri_find_relevant_conjunction(double jd_evening, double *result_jd);
```

There is **no sunrise finder**. Only sunset is solved, because only sunset matters to a lunar calendar. `conv` is documented non-NULL with no runtime check, as `loc` is throughout the header.

```c
typedef enum {
    HIJRI_EVENT_OK = 0,
    HIJRI_EVENT_NEVER_RISES,
    HIJRI_EVENT_NEVER_SETS,
    HIJRI_EVENT_NOT_FOUND
} HijriEventStatus;
```

Always check the status before reading `*result_jd`. On anything other than `HIJRI_EVENT_OK` the out-parameter is left untouched, so an unchecked read gives you whatever was already in your variable. The circumpolar statuses come from the rise and set solvers, and only when the samples support the claim. `HIJRI_EVENT_NOT_FOUND` comes from the conjunction finders, on non-finite input or an empty search window, and from the rise and set solvers whenever the body was seen on both sides of the horizon without a setting the scan could bracket.

:::caution `HIJRI_EVENT_NOT_FOUND` is a normal moonset result

`hijri_find_moonset` scans 24 hours from sunset, and the Moon sets once per 24h 50m, so roughly one evening in thirty holds no moonset at all. That is true at every latitude, Jakarta and Mecca included, and it is not a polar effect: a 24 hour window with no moonset in it is simply not the same thing as a circumpolar Moon. If you switch exhaustively on `HijriEventStatus`, handle `HIJRI_EVENT_NOT_FOUND`.
:::

## Evening parameters

The layer most applications want when they need the numbers. One call computes every quantity the criteria threshold, for one evening at one location.

```c
HijriEveningParameters hijri_compute_evening_parameters(
    int gy, int gm, int gd,
    const HijriLocation *loc,
    const HijriSunsetConvention *conv);
```

| Field | Meaning |
| --- | --- |
| `jd_sunset_ut` | Sunset instant |
| `jd_moonset_ut` | Moonset instant |
| `jd_relevant_conjunction_ut` | The conjunction this evening is judged against |
| `sunset_status`, `moonset_status` | Check these first |
| `sun_center_geometric_altitude_deg` | Sun center, geometric |
| `moon_center_geometric_altitude_deg` | Moon center, topocentric and unrefracted |
| `moon_upper_limb_apparent_altitude_deg` | Moon upper limb, apparent |
| `moon_center_geocentric_altitude_deg` | Moon center, geocentric and unrefracted |
| `geocentric_elongation_deg` | Sun to Moon separation, geocentric |
| `topocentric_elongation_deg` | Same, corrected for parallax at the observer |
| `moon_age_hours` | Signed hours from conjunction to sunset |
| `lag_time_minutes` | Moonset minus sunset |
| `conjunction_before_sunset` | 0 or 1 |
| `moonset_after_sunset` | 0 or 1 |
| `yallop_q` | Yallop's q at his best time, since `v0.9.0` |

When `sunset_status` is not `HIJRI_EVENT_OK` the struct comes back early, with the remaining fields left at `NAN` or 0.

`yallop_q` is computed from this call's own sunset and moonset, at sunset plus 4/9 of the lag. It equals the `q` of `hijri_yallop_evaluate_evening()` when `conv` is `HIJRI_SUNSET_CONVENTION_ASTRONOMICAL`, and it is `NAN` unless both `sunset_status` and `moonset_status` are `HIJRI_EVENT_OK`.

The altitude fields differ in ways that matter. A criterion written for the upper limb cannot be evaluated with the center altitude and vice versa. The gap is about 0.83 deg, since it carries the Moon's semidiameter, refraction at the horizon and parallax together, which is larger than several of the thresholds below. Measured at Jakarta on one evening, the center sits at -1.70 deg while the upper limb sits at -0.87 deg.

"Geometric" in `moon_center_geometric_altitude_deg` means unrefracted, not geocentric: it is the topocentric value MABIMS 2021 thresholds at 3 deg. `moon_center_geocentric_altitude_deg` is the Moon's center without the parallax correction, the quantity `HIJRI_PREDICATE_GEOCENTRIC_ALTITUDE_5_ELONGATION_8` thresholds at 5 deg.

Elongation comes in both geocentric and topocentric forms. MABIMS 2021 uses the topocentric value. Kemenag's own published announcements use the geocentric one, which the library established by matching a published figure to within 0.43 arcmin.

## Predicates

```c
typedef enum {
    HIJRI_PREDICATE_MABIMS_1992,
    HIJRI_PREDICATE_MABIMS_2021,
    HIJRI_PREDICATE_WUJUDUL_HILAL,
    HIJRI_PREDICATE_LAG_AT_LEAST_5_MINUTES,
    HIJRI_PREDICATE_ALTITUDE_5_ELONGATION_8,
    HIJRI_PREDICATE_CONJUNCTION_AND_MOONSET,
    HIJRI_PREDICATE_GEOCENTRIC_ALTITUDE_5_ELONGATION_8,
    HIJRI_PREDICATE_EGYPT_DAR_AL_IFTA,
    HIJRI_PREDICATE_YALLOP_A,
    HIJRI_PREDICATE_YALLOP_A_OR_B
} HijriLocalPredicate;

int hijri_local_predicate_evaluate(HijriLocalPredicate predicate,
                                   const HijriEveningParameters *p);
```

Returns 1 if the criterion passes. The published thresholds are exposed as macros, because they are part of each criterion's definition:

```c
#define HIJRI_MABIMS_1992_ALTITUDE_DEG     2.0
#define HIJRI_MABIMS_1992_ELONGATION_DEG   3.0
#define HIJRI_MABIMS_1992_AGE_HOURS        8.0
#define HIJRI_MABIMS_2021_ALTITUDE_DEG     3.0
#define HIJRI_MABIMS_2021_ELONGATION_DEG   6.4
#define HIJRI_WUJUDUL_HILAL_LIMB_DEG       0.0
#define HIJRI_LAG_THRESHOLD_MINUTES        5.0
#define HIJRI_RESEARCH_ALTITUDE_DEG        5.0
#define HIJRI_RESEARCH_ELONGATION_DEG      8.0
#define HIJRI_EGYPT_LAG_MINUTES            0.0
#define HIJRI_EGYPT_AGE_AT_MOONSET_HOURS   (15.0 + 40.0 / 60.0)
#define HIJRI_YALLOP_ZONE_A_Q              0.216
#define HIJRI_YALLOP_ZONE_B_Q              (-0.014)
```

`HIJRI_PREDICATE_GEOCENTRIC_ALTITUDE_5_ELONGATION_8` applies the research thresholds with a geocentric altitude, as KHGT states them. `HIJRI_PREDICATE_ALTITUDE_5_ELONGATION_8` is the same pair of thresholds with a topocentric altitude. Both read the geocentric elongation.

`HIJRI_PREDICATE_EGYPT_DAR_AL_IFTA` is Dar al-Ifta al-Misriyya's condition for accepting a sighting in Egypt, from fatwa 12825 of 16 June 2016: the Moon sets after the Sun, and that moonset falls 15 hours 40 minutes or more after the conjunction. The fatwa also requires the crescent to be seen, which no calculation can supply, so this is the astronomical half of the rule only.

`HIJRI_PREDICATE_YALLOP_A` passes when `yallop_q` is above `HIJRI_YALLOP_ZONE_A_Q`, Yallop's zone A, easily visible. `HIJRI_PREDICATE_YALLOP_A_OR_B` passes when it is above `HIJRI_YALLOP_ZONE_B_Q`, zone A or B, visible in perfect conditions or better. Both comparisons are strict, and both fail when `yallop_q` is `NAN`.

## Decision margins

```c
HijriDecisionMargins hijri_predicate_margins(HijriLocalPredicate predicate,
                                             const HijriEveningParameters *p);

typedef enum {
    HIJRI_UNIT_DEGREES,
    HIJRI_UNIT_HOURS,
    HIJRI_UNIT_MINUTES,
    HIJRI_UNIT_NONE      /* a dimensionless value, such as Yallop's q */
} HijriUnit;

typedef enum {
    HIJRI_TERM_MOON_CENTER_ALTITUDE,
    HIJRI_TERM_MOON_UPPER_LIMB_ALTITUDE,
    HIJRI_TERM_GEOCENTRIC_ELONGATION,
    HIJRI_TERM_TOPOCENTRIC_ELONGATION,
    HIJRI_TERM_MOON_AGE,
    HIJRI_TERM_LAG_TIME,
    HIJRI_TERM_MOON_GEOCENTRIC_ALTITUDE,
    HIJRI_TERM_MOON_AGE_AT_MOONSET,
    HIJRI_TERM_YALLOP_Q
} HijriDecisionTerm;

typedef struct {
    HijriDecisionTerm term;
    HijriUnit unit;
    double value;
    double threshold;
    double margin;       /* value - threshold */
    int strict;          /* 1 if the criterion uses >, 0 if >= */
    int passes;
} HijriDecisionTermMargin;

#define HIJRI_MAX_DECISION_TERMS 3

typedef struct {
    int count;   /* never exceeds HIJRI_MAX_DECISION_TERMS */
    HijriDecisionTermMargin terms[HIJRI_MAX_DECISION_TERMS];
} HijriDecisionMargins;
```

Reports how far each term sits from its own threshold and nothing else. It combines nothing, converts nothing between units, and labels nothing as "near". Terms come in the order the criterion states them. `value` and `margin` are `NAN` when the solver that produces the value did not succeed, and `passes` is then 0.

`HIJRI_TERM_MOON_AGE_AT_MOONSET` is the hours from the relevant conjunction to moonset, `moon_age_hours` plus `lag_time_minutes / 60`. It is `NAN` whenever either input is.

`HIJRI_TERM_YALLOP_Q` is the single term of the two Yallop predicates. Its unit is `HIJRI_UNIT_NONE`.

`strict` is per term rather than global because whether a value exactly on the threshold passes is a convention each criterion states, not a measurement. Singapore's MUIS, for instance, words the MABIMS 2021 thresholds as *exceed*, a strict `>`, while the library evaluates `>=`. That difference only bites at exact equality, but if you need MUIS wording, this field is how you implement it.

Read a margin against the **right side** of the error bar. The solar residual is biased rather than symmetric, measured at mean 0.0020391 deg, minimum -0.0024953 deg and maximum 0.0084042 deg, so a symmetric tolerance is the wrong comparison.

## Calendar conversion

```c
typedef struct {
    int month_starts_next_day;
    HijriEveningParameters parameters;
} HijriMonthDecision;

HijriMonthDecision hijri_evaluate_evening(int gy, int gm, int gd,
                                          const HijriLocation *loc,
                                          HijriLocalPredicate predicate);

int hijri_from_gregorian_with_local_predicate(int gy, int gm, int gd,
                                              const HijriLocation *loc,
                                              HijriLocalPredicate predicate,
                                              HijriDate *out);
```

`hijri_evaluate_evening()` picks the sunset convention from the predicate, evaluates one evening and returns the verdict together with every intermediate number.

The conversion requires an observer location. That is a deliberate API decision, not an inconvenience: a predicate-derived Hijri date does not exist without one. It builds a calendar from one local predicate at one location, which is not, by itself, a national or global authority policy.

Returns 0 on failure, leaving `*out` untouched.

## Umm al-Qura

```c
int hijri_umm_al_qura_from_gregorian(int gy, int gm, int gd, HijriDate *out);
int hijri_umm_al_qura_covers(int gy, int gm, int gd);
```

Backed by the published Umm al-Qura table rather than recomputed. This is deliberate. Astronomical reconstruction reached 183 of 198 month starts, and 198 of 198 was proven unreachable from the published rule, because for seven months in the window the official table departs from its own stated criterion.

The table covers 1882-11-12 to 2174-11-25, Hijri 1300 to 1600. Inside that range the answer comes from the table and the return value is 1. Outside it the answer comes from the astronomical reconstruction, the same calculation `hijri_from_gregorian_with_local_predicate()` does at Mecca with `HIJRI_PREDICATE_CONJUNCTION_AND_MOONSET`. The reconstruction can fail, in which case the return value is 0 and `*out` is not filled. A return of 1 does not by itself say which algorithm answered, so call `hijri_umm_al_qura_covers()` when you need to know.

## Authority registry

Since `v0.2.0`. Which rule a named authority's calendar is computed from, at which reference point, for which dates, and what that was checked against.

```c
typedef enum {
    HIJRI_AUTHORITY_KEMENAG = 0,
    HIJRI_AUTHORITY_JAKIM,
    HIJRI_AUTHORITY_MUIS,
    HIJRI_AUTHORITY_BRUNEI_KHEU,
    HIJRI_AUTHORITY_UMM_AL_QURA,
    HIJRI_AUTHORITY_MUHAMMADIYAH_WUJUDUL_HILAL,
    HIJRI_AUTHORITY_DIYANET,
    HIJRI_AUTHORITY_MUHAMMADIYAH_KHGT,
    HIJRI_AUTHORITY_EGYPT_DAR_AL_IFTA,
    HIJRI_AUTHORITY_PAKISTAN_RUET_E_HILAL,
    HIJRI_AUTHORITY_BANGLADESH_MOON_SIGHTING,
    HIJRI_AUTHORITY_MOROCCO_HABOUS,
    HIJRI_AUTHORITY_GHANA_CHIEF_IMAM,
    HIJRI_AUTHORITY_COUNT
} HijriAuthority;

const HijriAuthorityEntry *hijri_authority_get(HijriAuthority authority);

HijriAuthorityStatus hijri_authority_from_gregorian(HijriAuthority authority,
                                                    int gy, int gm, int gd,
                                                    HijriDate *out);
```

`hijri_authority_get()` returns the entry for `authority`, or a null pointer if it is out of range. The pointer is to constant storage and stays valid for the program's life. `hijri_authority_from_gregorian()` converts a date under the entry's rule. `out` is documented non-NULL with no runtime check.

:::caution An entry is a calculation profile, not the authority

`hijri_authority_from_gregorian()` computes the entry's rule and chains it month to month. It is not the authority's decision. Kemenag rules after an `itsbat` session, Malaysia and Brunei by royal proclamation, Singapore by its Mufti, and each can depart from the calculation. For Kemenag the computed date differs from the official calendar by a day in 4 of the 37 months checked.
:::

Only authorities with a fixture in the test suite have an entry. An authority missing here is missing because no rule and reference record for it has been admitted, not because it was overlooked.

### Entries

| Authority | Basis | Predicate | Reference | Rule period |
| --- | --- | --- | --- | --- |
| `HIJRI_AUTHORITY_KEMENAG` | Local predicate | MABIMS 2021 | Sabang | from 2022-04-03 |
| `HIJRI_AUTHORITY_JAKIM` | Local predicate | MABIMS 2021 | Kuala Lumpur | from 2021-11-25 |
| `HIJRI_AUTHORITY_MUIS` | Local predicate | MABIMS 2021 | Singapore | from 2022-05-02 |
| `HIJRI_AUTHORITY_BRUNEI_KHEU` | Local predicate | MABIMS 2021 | Kuala Lumpur | from 2024-03-12 |
| `HIJRI_AUTHORITY_UMM_AL_QURA` | Published table | Conjunction and moonset, outside the table | Mecca, not read | 1882-11-12 to 2174-11-25 |
| `HIJRI_AUTHORITY_MUHAMMADIYAH_WUJUDUL_HILAL` | Local predicate | Wujudul Hilal | Yogyakarta | until 2025-06-25 |
| `HIJRI_AUTHORITY_DIYANET` | Global rule | Altitude 5, elongation 8 | Ankara, not read | from 2021-01-14 |
| `HIJRI_AUTHORITY_MUHAMMADIYAH_KHGT` | Published table | Geocentric altitude 5, elongation 8, outside the table | Yogyakarta, not read | from 2025-06-26 |
| `HIJRI_AUTHORITY_EGYPT_DAR_AL_IFTA` | Local predicate | Conjunction and moonset | Cairo | from 2015-06-18 |
| `HIJRI_AUTHORITY_PAKISTAN_RUET_E_HILAL` | Local predicate | Yallop zone A or B | Islamabad | from 2015-06-19 |
| `HIJRI_AUTHORITY_BANGLADESH_MOON_SIGHTING` | Local predicate | Yallop zone A | Dhaka | from 2015-06-19 |
| `HIJRI_AUTHORITY_MOROCCO_HABOUS` | Local predicate | Yallop zone A or B | Agadir | from 2015-06-18 |
| `HIJRI_AUTHORITY_GHANA_CHIEF_IMAM` | Local predicate | MABIMS 2021 | Accra | from 2015-07-18 |

Brunei is evaluated at Kuala Lumpur, which reproduces Brunei's regional calendar where Bandar Seri Begawan does not. A global-rule entry searches the whole Earth for a point where its predicate passes, so a Diyanet conversion, and a KHGT conversion outside its table, costs about 9 ms. See the [overview](./overview#authorities-included) for what each entry was checked against and which entry each country uses.

### The entry

```c
typedef enum {
    HIJRI_BASIS_LOCAL_PREDICATE,   /* a predicate at the reference point */
    HIJRI_BASIS_PUBLISHED_TABLE,   /* Umm al-Qura's table, or KHGT's */
    HIJRI_BASIS_GLOBAL_RULE        /* a predicate searched for anywhere on Earth */
} HijriAuthorityBasis;

typedef enum {
    HIJRI_VALIDATION_OFFICIAL_CALENDAR_MONTHS,   /* every month of a published calendar */
    HIJRI_VALIDATION_ANNOUNCED_MONTH_STARTS,     /* individually announced starts */
    HIJRI_VALIDATION_PUBLISHED_TABLE             /* the entry is a published table */
} HijriAuthorityValidation;

typedef struct {
    int year;    /* year == 0 means "no bound on this side" */
    int month;
    int day;
} HijriGregorianDate;

typedef struct {
    const char *name;                     /* never NULL */
    HijriAuthorityBasis basis;
    HijriLocalPredicate predicate;
    HijriLocation reference;
    HijriGregorianDate rule_from;
    HijriGregorianDate rule_until;
    HijriAuthorityValidation validation;
    int validated_supported;
    int validated_total;
} HijriAuthorityEntry;
```

`predicate` is what a local-predicate or global-rule entry evaluates. For Umm al-Qura it names the predicate the reconstruction outside the table uses, and for KHGT what the global rule evaluates outside the table. `reference` is the single point the predicate is evaluated at. For Umm al-Qura, Diyanet and KHGT the conversion reads no reference point.

`rule_from` and `rule_until` are the first and last Gregorian dates, inclusive, the library has a source for the rule governing. They err narrow: a date outside them may still have been governed by the rule, and a bound is never guessed.

`validated_supported` of `validated_total` month starts in the validation record are reproduced. For a local-predicate entry that means supported: the rule allows the month to begin by that day, so a start it reaches a day early counts too. The test suite recomputes both from the fixtures and asserts they equal these fields, so they cannot drift from the tests. A high ratio over a short record is still a short record, so read `validated_total` before trusting the ratio. For KHGT, `HIJRI_VALIDATION_PUBLISHED_TABLE` means the table is checked against its fixture, parsed from the same publisher's calendars, which guards against parse errors only.

### Status

```c
typedef enum {
    HIJRI_AUTHORITY_UNRESOLVED = 0,
    HIJRI_AUTHORITY_IN_RULE_PERIOD = 1,
    HIJRI_AUTHORITY_OUTSIDE_RULE_PERIOD = 2
} HijriAuthorityStatus;
```

Nonzero means `*out` was filled, matching the `int` the other calendar functions return. Compare against `HIJRI_AUTHORITY_IN_RULE_PERIOD` for the strict reading.

`HIJRI_AUTHORITY_UNRESOLVED` means there is no entry for that authority, or the underlying calculation failed, and `*out` is untouched. `HIJRI_AUTHORITY_OUTSIDE_RULE_PERIOD` means the rule was computed anyway, but the library has no source for it governing that date. For Muhammadiyah's Wujudul Hilal entry after 1446 AH that is the criterion Muhammadiyah used before, not the one it uses now. For Umm al-Qura it is the reconstruction, not the table. For KHGT before 1447 AH it is the rule before Muhammadiyah adopted it.

## Announced month starts

Since `v0.3.0`. An authority's ruling, applied over the registry's calculation.

```c
typedef struct {
    HijriGregorianDate start;   /* the Gregorian date of day 1 */
    int hijri_year;
    int hijri_month;            /* 1 = Muharram ... 12 = Dhu al-Hijjah */
} HijriAnnouncedStart;

typedef enum {
    HIJRI_ANNOUNCED_INVALID_LIST = -1,
    HIJRI_ANNOUNCED_UNRESOLVED = 0,
    HIJRI_ANNOUNCED_COMPUTED_IN_RULE_PERIOD = 1,
    HIJRI_ANNOUNCED_COMPUTED_OUTSIDE_RULE_PERIOD = 2,
    HIJRI_ANNOUNCED_FROM_ANNOUNCEMENT = 3
} HijriAnnouncedStatus;

HijriAnnouncedStatus hijri_authority_from_gregorian_announced(
    HijriAuthority authority, const HijriAnnouncedStart *starts, int count,
    int gy, int gm, int gd, HijriDate *out);
```

The caller supplies every announced start. The header ships none and never decides whether an announcement is valid: a consistent list is applied as given. Where to get announcements, and whether to trust them, is the application's decision.

The function finds the last announced start on or before the date and walks forward a month at a time. Each month starts on the caller's announced start for it if there is one. Otherwise it starts on the computed start, held to 29 or 30 days after the month before, so a month moved by an announcement never makes the next one 28 or 31 days long. Once a month start agrees with the computed calendar on both the day and the Hijri month, the walk stops and the registry's own answer is used.

The first announced start after the date holds the months before it the same way, so the day before an announced start is always the last day of the month before it. This applies to dates before every entry too, and can move such a date into the neighboring month. That behavior is in place since `v0.7.0`.

With `count == 0` the result is exactly `hijri_authority_from_gregorian()`'s, and so is any date whose month the next entry's window does not move. `starts` must be in ascending date order. It may be a null pointer when `count` is 0, and is otherwise documented non-NULL with no runtime check, as is `out`.

A positive status means `*out` was filled. 1 and 2 mean exactly what `HIJRI_AUTHORITY_IN_RULE_PERIOD` and `HIJRI_AUTHORITY_OUTSIDE_RULE_PERIOD` mean, and are returned only when no announcement affects the date. `HIJRI_ANNOUNCED_FROM_ANNOUNCEMENT` means an announcement decided the date, either directly or by shifting a month before or after it. `HIJRI_ANNOUNCED_UNRESOLVED` means there is no entry for the authority or the calculation failed, and `*out` is untouched.

`HIJRI_ANNOUNCED_INVALID_LIST` means the list is inconsistent, and `*out` is untouched. That covers a list out of date order, a month outside 1 to 12, an invalid Gregorian date, two entries whose gap does not fit 29 to 30 days per Hijri month between them, and an entry in effect, or the next entry, whose month the calculation does not place within two days of its date. Only the entries around the requested date are checked against the calculation, so a list can be accepted for an earlier date and rejected for a later one.

The cost grows with the months between the last announced start and the date, until the walk rejoins the computed calendar. A date before an announced start costs up to three registry conversions more.

## Visibility models

Unlike the predicates, these grade visibility into zones rather than returning a yes or no.

```c
double          hijri_yallop_q(double arcv_deg, double crescent_width_arcmin);
HijriYallopZone hijri_yallop_classify(double arcv_deg, double crescent_width_arcmin);
HijriYallopResult hijri_yallop_evaluate_evening(int gy, int gm, int gd,
                                                const HijriLocation *loc);

double        hijri_odeh_v(double arcv_deg, double crescent_width_arcmin);
HijriOdehZone hijri_odeh_classify(double arcv_deg, double crescent_width_arcmin);
HijriOdehResult hijri_odeh_evaluate_evening(int gy, int gm, int gd,
                                            const HijriLocation *loc);
```

```c
typedef enum {
    HIJRI_YALLOP_A_EASILY_VISIBLE,
    HIJRI_YALLOP_B_VISIBLE_PERFECT_CONDITIONS,
    HIJRI_YALLOP_C_MAY_NEED_OPTICAL_AID,
    HIJRI_YALLOP_D_NEEDS_OPTICAL_AID,
    HIJRI_YALLOP_E_NOT_VISIBLE_TELESCOPE,
    HIJRI_YALLOP_F_NOT_VISIBLE_BELOW_LIMIT
} HijriYallopZone;

typedef enum {
    HIJRI_ODEH_NOT_VISIBLE = 0,
    HIJRI_ODEH_VISIBLE_WITH_OPTICAL_AID_ONLY,
    HIJRI_ODEH_VISIBLE_WITH_OPTICAL_AID_COULD_BE_NAKED_EYE,
    HIJRI_ODEH_VISIBLE_NAKED_EYE
} HijriOdehZone;
```

The `_evaluate_evening` functions compute one evening at one location and return the intermediate quantities alongside the zone, so you can show the working:

```c
typedef struct {
    double jd_best_time_ut;
    double arcv_deg;
    double crescent_width_arcmin;
    double q;
    HijriYallopZone zone;
} HijriYallopResult;

typedef struct {
    double jd_best_time_ut;
    double arcv_deg;
    double crescent_width_arcmin;
    double v;
    HijriOdehZone zone;
} HijriOdehResult;
```

**Yallop is validated against observations.** All 271 evening observations in Technical Note 69 Table 4 are checked, with a maximum q residual of 0.053577. His coefficients have not been checked against HMNAO's own statement of them.

**Odeh is validated against its own Table VI.** Its coefficients and thresholds are verified verbatim against the primary source. The table is image-only and was transcribed with OCR into a fixture of 578 rows, 522 of them evening. Over the 469 evening rows that pass every transcription gate, the library differs from Odeh's printed ARCV by a mean absolute 0.048 deg, worst 0.510, and from the printed crescent width by a mean absolute 0.005 arcmin, worst 0.018. Both sit within the precision Table VI prints to.

Both fixtures are frozen regression baselines. The comparison against the published values ran once, and CI checks the committed fixtures for byte-exact regression.

A zone is not a date. Turning a graded zone into a calendar decision needs an application policy that these functions deliberately do not supply. `HIJRI_PREDICATE_YALLOP_A` and `HIJRI_PREDICATE_YALLOP_A_OR_B` apply one such policy, where a month starts the day after an evening in the zone.

## What this header will not do

- It does not aggregate a decision across a territory. Each registry entry uses one reference point, a published table, or a stated global rule
- It does not model an official `itsbat` meeting or sighting testimony
- It ships no announced month starts and never judges whether one is valid
- It does not decide religious validity
- It has no general policy abstraction. The authority registry is a set of calculation profiles, not that abstraction

See the [ROADMAP](https://github.com/muslimtify-org/libmuslim/blob/main/ROADMAP.md) for what is planned and what is deliberately not.
