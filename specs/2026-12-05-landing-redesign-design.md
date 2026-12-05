---
title: landing-redesign
date: 2026-12-05
status: approved
---

# landing-redesign: Design

## Problem

The homepage presents Muslimtify as a command-line daemon. Muslimtify now ships a desktop app (`muslimtify-gui`) with a sky dial, week, month and range views, and every setting. The page never shows it. The page is also a static list of sections: it does not tell a story or respond to the reader, so it undersells a product whose whole idea is following the sun through a day.

## Goals

1. **Day story.** A section walks through one day, Fajr to Isha. As the reader scrolls it, a sticky stage changes the sky from pre-dawn to night, a sun or moon marker moves along an arc, and the active chapter (prayer name, time, the sun fact from the app, such as "Sun 20° below") changes. Criterion: in a headless browser at 1440x900, scrolling through the section shows each of the five prayers as the active chapter in order, and the stage's sky color differs between Fajr and Isha.
2. **Reminder moment.** Every chapter shows that prayer's Muslimtify notifications arriving: the 30, 15 and 5 minute reminders and the prayer itself, with times derived from the prayer time and the text the daemon writes. They are styled after the real desktop notification and arrive like one: once the reader reaches a notification, it slides in from the right edge of the stage over a fixed duration with an ease-out curve, instead of following the scroll position. Scrolling back slides it out. Only one notification is on screen at a time: each newcomer replaces the previous one in the same place. With reduced motion, each prayer shows only its prayer-time notification. Amended at the user's request. Amended at the user's request: originally only Maghrib had them. Criterion: in each of the five chapters, exactly one notification is visible at a time, a reminder early in the chapter and that prayer's prayer-time notification late in it, and no other prayer's notification is visible.
3. **Desktop app showcase.** A section plays the README demo video (`https://github.com/user-attachments/assets/5616ba47-724f-4d9f-997b-6cc4ec413d5b`) muted, looped and inline inside a window frame. The frame starts tilted and straightens as it scrolls into view, and tilts gently toward the cursor. Criterion: the `<video>` element loads (readyState of at least 2 in the headless check) and its transform changes between two scroll positions.
4. **Cursor response.** The hero sky content shifts slightly with the pointer, and feature cards show a glow that follows the pointer. Criterion: after a synthetic pointer move, the hero layer's transform and a card's glow position change.
5. **Same color tokens.** Every new color comes from the existing `--mt-*` tokens in `src/css/custom.css`, or from colors derived inside the day story's sky gradient keyframes. Criterion: no new hex color outside the sky gradient list, by reading the diff.
6. **Reduced motion.** With `prefers-reduced-motion: reduce`, nothing animates on scroll or pointer, and all story content is readable as a static list. Criterion: the headless check with reduced motion emulated shows all five chapters' text visible without scrolling the stage.
7. **Phone layout.** On a 390x844 viewport, during any chapter, the notifications cover neither the section heading nor the chapter card. Criterion: in the headless check, the bounding boxes of the visible notifications do not intersect those of the heading or the active chapter.
8. **Wide screens.** At 1898x1000, the hills span the full width of the stage. Criterion: the hills' painted box covers the stage from its left edge to its right edge.
9. **Performance and memory.** Requested by the user mid-run. Measured with `/tmp/claude-1000/s/893278550749/scratchpad/perf.mjs`, which scrolls the built homepage top to bottom at 1440x900 with 4x CPU throttling. At BASE (530fe34) it measured 33 to 52 ms of style recalculation over 2967 px, a 4.7 MB JS heap, 0 far reads and 55 long tasks. Criteria, from five runs against HEAD, judged on the median because single runs vary by about 12 ms per 1000 px: (a) `farReads` is 0 in every run: no scroll hook reads the layout of a section more than one viewport away. (b) The median `styleMs` per 1000 px of `scrollPx` is at most 90. The user raised this from 50 to 70 to 80 to 90 as fixes landed and features were added, the last time to leave room for the globe story. (c) The median `heapMB` is at most 5.7, BASE plus 1 MB. (d) The median `longTasksOver50ms` is at most 60, BASE's count plus 5.
10. **Globe story.** Requested by the user mid-run. A section after the day story shows a dotted globe, drawn from public-domain Natural Earth land data. As the reader scrolls, a plane flies Indonesia (Jakarta), Malaysia (Kuala Lumpur), Saudi Arabia (Mecca), United Kingdom (London), United States (New York), Egypt (Cairo) and Pakistan (Karachi), and the globe turns to follow it. The globe sits at the center of the stage. When the plane lands, a popup pops out of that city on the globe, and it closes while the plane is in the air (user request). Each stop's popup shows the method Muslimtify picks for that country (from `src/core/country.c` in muslimtify), its organization, and its Fajr and Isha settings (from `docs/calculation-methods.md`). A finale zooms the globe out, keeps it spinning slowly while on screen, lights every land dot, lifts it to the top, and shows all 21 methods (key, organization, Fajr and Isha) below it as one card each in a row that slides on its own, pauses under the pointer or focus, and can be dragged, swiped or scrolled. The country rail hides in the finale, and stop popups are opaque. It and states 249 countries and 21 methods, the size of the app's country table and method list. Criterion: in a headless browser at 1440x900, scrolling through the section makes the popups active in that country order and then the finale, no popup is visible while the plane is in the air, exactly one is visible after each landing, the finale lists 21 method cards, the card row moves on its own, holds still while hovered and moves when dragged, the rail is hidden in the finale, the active popup's background is opaque, keyboard focus cannot reach the card row while the finale is hidden, the finale globe changes between two frames with no scrolling, and the globe canvas has painted pixels. With reduced motion, every popup is visible without a sticky stage.
11. **Build passes.** `npm run typecheck` and `npm run build` pass.

## Non-goals

- Changing the docs or blog pages, the navbar, the footer, or the color tokens themselves.
- Adding any npm dependency.
- Changing the install and community sections beyond spacing and the reveal animation.
- Hosting the video in `static/`.

## Constraints

- Files touched: `src/pages/index.tsx`, `src/pages/index.module.css`, and new files under `src/components/`. The user is the maintainer and approved `src/` edits. `static/`, config and package files stay untouched.
- No new dependency: motion uses React, `requestAnimationFrame`, `IntersectionObserver` and CSS.
- The page must render server-side: no `window` access during render.
- The existing `NightSky` WebGL hero stays.
- Plain text rules: sentence-case headings, American English.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

## Approach

Pushback outcome: no simpler framing. Install and community stay. Hero, story, app showcase and features are rebuilt.

Recommended and chosen: a small in-house scroll hook plus CSS custom properties. One hook, `useScrollProgress(ref)`, returns the 0 to 1 progress of an element through the viewport, updated in one `requestAnimationFrame` per scroll. Components write the progress into a CSS variable (`--p`) and CSS does the rest with `calc()`. A second hook, `usePointer(ref)`, writes the pointer position into `--mx` and `--my` on the element. Both do nothing under reduced motion.

Page story, top to bottom:

1. **Hero.** NightSky, headline, a subtitle that names the desktop app and the command, download and docs buttons. The text block parallaxes with the pointer and fades and lifts as the reader scrolls away.
2. **A day, told by the sun.** A tall section (about 500vh) with a sticky full-height stage. Stage: a sky whose gradient interpolates through dawn, day, afternoon, dusk and night colors, a horizon with hills, an arc with the five prayer points, and a moving sun marker. Beside it, the active chapter: prayer name, time, the sun fact and one sentence of story. The Maghrib chapter shows the reminder notifications stacking in. Sample times come from the existing `PRAYERS` constant.
3. **Meet the desktop app.** The demo video in a window frame, a scroll-driven straightening tilt, a cursor tilt, and four short captions: Today (sky dial), Week and month, Preferences, Test with adhan.
4. **Everything else it does.** The existing six features as cards with a pointer-following glow and a reveal on enter.
5. **Install** and **Community**, kept, with a reveal on enter.

Components: `src/components/motion.ts` (the two hooks and a `Reveal` wrapper), `src/components/DayStory/` (the story section), `src/components/AppShowcase/` (the video section). `index.tsx` keeps the data, the hero, features, install and community.

## Alternatives considered

- **CSS scroll-driven animations only** (`animation-timeline: view()`). Laziest, no JavaScript. Rejected as the sole mechanism because Firefox support is incomplete, and the story needs discrete chapter state for accessible text, which CSS alone cannot expose.
- **GSAP ScrollTrigger or Motion.** Easiest pinning and timelines, but it adds a runtime dependency, which the spec forbids and which is a one-way door.

## Testing

- `npm run typecheck` and `npm run build`.
- A Playwright script outside the repo (scratchpad) serves the build, then at 1440x900: scrolls through the day story and records the active chapter name and the stage background at each step, checks the video readyState and frame transform at two scroll positions, dispatches pointer moves and reads the hero and card CSS variables, and repeats with reduced motion emulated. It saves screenshots for review.

## Open questions

N/A: the run answers questions by `decide` and logs them.
