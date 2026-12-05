# landing-redesign: Implementation Plan

**Spec:** specs/2026-12-05-landing-redesign-design.md
**Goal:** Rebuild the homepage as a scroll story of one prayer day, add a desktop app showcase, and make the page respond to scroll and pointer, using the existing `--mt-*` tokens.
**Architecture:** A small motion module (`src/components/motion.tsx`) gives two hooks that write scroll progress (`--p`) and pointer position (`--mx`, `--my`) into CSS variables, plus a `Reveal` wrapper. Two new sections, `DayStory` and `AppShowcase`, live in their own component folders. `src/pages/index.tsx` composes hero, story, showcase, feature cards, install and community.

## Global constraints

- Files touched: `src/pages/index.tsx`, `src/pages/index.module.css`, and new files under `src/components/`. `static/`, config and package files stay untouched.
- No new dependency: motion uses React, `requestAnimationFrame`, `IntersectionObserver` and CSS.
- The page must render server-side: no `window` access during render.
- The existing `NightSky` WebGL hero stays.
- Every new color comes from the `--mt-*` tokens in `src/css/custom.css`, except the day story's sky gradient stops.
- Under `prefers-reduced-motion: reduce`, nothing animates on scroll or pointer, and all story content is readable.
- Sentence-case headings, American English.
- Run limits: at most 3 verify rounds, at most $0 on paid runs.

### Task 1: Motion module → verify: `npm run typecheck` exits 0

**Blocked by:** none

**Files:**
- Create: `src/components/motion.tsx`
- Create: `src/components/motion.module.css`

- [x] Step 1: Create `src/components/motion.tsx`:

```tsx
import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';
import clsx from 'clsx';
import styles from './motion.module.css';

const REDUCE = '(prefers-reduced-motion: reduce)';

/** True when the reader asked the system for less motion. False during SSR. */
export function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(REDUCE);
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return reduce;
}

/**
 * through: 0 when the element's top reaches the viewport top, 1 when its
 * bottom reaches the viewport bottom. For tall sections with a sticky stage.
 * enter: 0 when its top enters at the viewport bottom, 1 once its top is 30%
 * from the viewport top.
 * exit: 0 while its top is at the viewport top, 1 once it has scrolled
 * fully out above.
 */
export type ProgressMode = 'through' | 'enter' | 'exit';

export function progressOf(top: number, height: number, vh: number, mode: ProgressMode): number {
  let raw: number;
  if (mode === 'through') raw = -top / Math.max(1, height - vh);
  else if (mode === 'enter') raw = (vh - top) / (vh * 0.7);
  else raw = -top / Math.max(1, height);
  return Math.min(1, Math.max(0, raw));
}

/**
 * Writes the element's scroll progress into its `--p` CSS variable once per
 * frame and reports it to `onProgress`. Under reduced motion it does nothing,
 * so CSS falls back to each rule's default.
 */
export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  mode: ProgressMode,
  onProgress?: (p: number) => void,
): void {
  const callback = useRef(onProgress);
  useEffect(() => {
    callback.current = onProgress;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia(REDUCE).matches) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = progressOf(r.top, r.height, window.innerHeight, mode);
      el.style.setProperty('--p', p.toFixed(4));
      callback.current?.(p);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [ref, mode]);
}

/**
 * Writes the pointer position over the element, 0 to 1 on each axis, into
 * `--mx` and `--my`, and recenters when the pointer leaves. Does nothing
 * under reduced motion or without a fine pointer.
 */
export function usePointer(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      window.matchMedia(REDUCE).matches ||
      !window.matchMedia('(pointer: fine)').matches
    )
      return undefined;
    let frame = 0;
    let x = 0.5;
    let y = 0.5;
    const apply = () => {
      frame = 0;
      el.style.setProperty('--mx', x.toFixed(4));
      el.style.setProperty('--my', y.toFixed(4));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x = (e.clientX - r.left) / r.width;
      y = (e.clientY - r.top) / r.height;
      schedule();
    };
    const onLeave = () => {
      x = 0.5;
      y = 0.5;
      schedule();
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [ref]);
}

/** Fades and lifts its children in the first time they scroll into view. */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          el.dataset.shown = 'true';
          io.disconnect();
        }
      },
      {rootMargin: '0px 0px -10% 0px'},
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={clsx(styles.reveal, className)}
      style={{'--d': `${delay}ms`} as CSSProperties}>
      {children}
    </div>
  );
}
```

- [x] Step 2: Create `src/components/motion.module.css`:

```css
.reveal {
  opacity: 0;
  transform: translateY(28px);
  transition:
    opacity 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) var(--d, 0ms),
    transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) var(--d, 0ms);
}
.reveal[data-shown='true'] {
  opacity: 1;
  transform: none;
}
@media (prefers-reduced-motion: reduce) {
  .reveal {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
```

- [x] Step 3: Run `npm run typecheck`
- [x] Step 4: Commit: `feat: add scroll and pointer motion helpers for the landing page`

### Task 2: Day story section → verify: `npm run typecheck` exits 0

**Blocked by:** Task 1

**Files:**
- Create: `src/components/DayStory/index.tsx`
- Create: `src/components/DayStory/styles.module.css`

- [x] Step 1: Create `src/components/DayStory/index.tsx`:

```tsx
import {useCallback, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import Heading from '@theme/Heading';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {useScrollProgress} from '@site/src/components/motion';
import styles from './styles.module.css';

// Sample day from the `muslimtify show` example in docs/command.md.
const PRAYERS = [
  {
    name: 'Fajr',
    time: '04:31',
    fact: "Sun below the horizon, at your method's angle",
    story:
      'Before the sky turns pale, a quiet reminder. Muslimtify finds true dawn from how far the sun sits below the horizon, using the method your country follows.',
  },
  {
    name: 'Dhuhr',
    time: '11:50',
    fact: 'Sun crosses the meridian',
    story:
      'Midday, in the middle of work. The notification slides in over whatever you are doing, then gets out of the way.',
  },
  {
    name: 'Asr',
    time: '15:04',
    fact: 'A shadow matches its length, plus its noon shadow',
    story:
      "The afternoon stretches. Shafi'i or Hanafi, Muslimtify follows the shadow rule of your madzhab.",
  },
  {
    name: 'Maghrib',
    time: '17:52',
    fact: 'Sunset',
    story:
      'Thirty, fifteen, then five minutes ahead, the reminders arrive. At sunset, the Adhan plays.',
  },
  {
    name: 'Isha',
    time: '19:01',
    fact: 'Twilight has faded',
    story:
      'Night falls. The daemon keeps counting quietly in the background, and tomorrow begins again.',
  },
] as const;

const MAGHRIB = 3;

// Notification text as the daemon writes it (include/notification.h in muslimtify).
const TOASTS = [
  {at: '17:22', title: 'Prayer Reminder: Maghrib', body: 'Maghrib prayer in 30 minutes'},
  {at: '17:37', title: 'Prayer Reminder: Maghrib', body: 'Maghrib prayer in 15 minutes'},
  {at: '17:47', title: 'Prayer Reminder: Maghrib', body: 'Maghrib prayer in 5 minutes'},
  {at: '17:52', title: 'Prayer Time: Maghrib', body: "It's time for Maghrib prayer"},
];

// The sun's height over the day, drawn as one cosine around solar noon.
const SKY = {w: 960, h: 420, horizon: 300, amp: 200, noon: 11.8};
const END_HOUR = 21;
const toHour = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h + m / 60;
};
const HOURS = PRAYERS.map((p) => toHour(p.time));
const altitude = (hour: number) => Math.cos(((hour - SKY.noon) / 24) * 2 * Math.PI);
const skyX = (hour: number) => (hour / 24) * SKY.w;
const skyY = (hour: number) => SKY.horizon - SKY.amp * altitude(hour);
const ARC_PATH = Array.from({length: 73}, (_, i) => 3 + i / 4)
  .map((hour, i) => `${i ? 'L' : 'M'}${skyX(hour).toFixed(1)} ${skyY(hour).toFixed(1)}`)
  .join(' ');
const HILL_BACK =
  'M0 300 C 120 270 220 290 320 280 S 520 255 640 278 S 860 268 960 285 L960 420 L0 420 Z';
const HILL_FRONT =
  'M0 330 C 140 300 260 325 380 312 S 620 300 740 318 S 900 305 960 315 L960 420 L0 420 Z';

// Sky colors through the day as [hour, top, bottom]. These are the only
// colors on the landing page outside the --mt-* tokens.
const SKY_STOPS: [number, string, string][] = [
  [4.0, '#050a17', '#0a1730'],
  [5.6, '#13254a', '#8a6f7d'],
  [7.5, '#1d4a7c', '#a9c6d4'],
  [12.0, '#1c5a94', '#79b6c9'],
  [15.5, '#2a5c8c', '#c9c3a4'],
  [17.6, '#2b2f5e', '#e39a5a'],
  [18.4, '#141c3d', '#5b3f5a'],
  [19.5, '#050a17', '#0b1a2e'],
];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const ca = rgb(a);
  const cb = rgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(' ')})`;
};

function skyAt(hour: number): [string, string] {
  const first = SKY_STOPS[0];
  const last = SKY_STOPS[SKY_STOPS.length - 1];
  if (hour <= first[0]) return [first[1], first[2]];
  if (hour >= last[0]) return [last[1], last[2]];
  const i = SKY_STOPS.findIndex(([h]) => h > hour);
  const [h0, top0, bottom0] = SKY_STOPS[i - 1];
  const [h1, top1, bottom1] = SKY_STOPS[i];
  const t = (hour - h0) / (h1 - h0);
  return [mix(top0, top1, t), mix(bottom0, bottom1, t)];
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Splits story progress into five equal chapters. The sun rests on each
 * prayer for the first part of its chapter, then travels to the next. */
export function sunAt(p: number): {chapter: number; local: number; hour: number} {
  const scaled = Math.min(clamp01(p) * PRAYERS.length, PRAYERS.length - 1e-6);
  const chapter = Math.floor(scaled);
  const local = scaled - chapter;
  const from = HOURS[chapter];
  const to = chapter + 1 < HOURS.length ? HOURS[chapter + 1] : END_HOUR;
  return {chapter, local, hour: from + (to - from) * smoothstep(0.55, 1, local)};
}

const sunTransform = (hour: number) =>
  `translate(${skyX(hour).toFixed(1)} ${skyY(hour).toFixed(1)})`;

export default function DayStory(): ReactNode {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sunRef = useRef<SVGGElement>(null);
  const [chapter, setChapter] = useState(0);
  const logo = useBaseUrl('/img/logo.svg');

  const onProgress = useCallback((p: number) => {
    const s = sunAt(p);
    setChapter(s.chapter);
    const stage = stageRef.current;
    const sun = sunRef.current;
    if (!stage || !sun) return;
    const [top, bottom] = skyAt(s.hour);
    stage.style.setProperty('--sky-top', top);
    stage.style.setProperty('--sky-bottom', bottom);
    stage.style.setProperty('--night', clamp01((-altitude(s.hour) - 0.05) * 4).toFixed(3));
    stage.style.setProperty('--local', s.local.toFixed(3));
    sun.setAttribute('transform', sunTransform(s.hour));
  }, []);
  useScrollProgress(sectionRef, 'through', onProgress);

  return (
    <section ref={sectionRef} className={styles.story} id="day" aria-labelledby="day-title">
      <div ref={stageRef} className={styles.stage} data-chapter={chapter}>
        <svg
          className={styles.sky}
          viewBox={`0 0 ${SKY.w} ${SKY.h}`}
          preserveAspectRatio="xMidYMax meet"
          aria-hidden="true">
          <path className={styles.arc} d={ARC_PATH} />
          {PRAYERS.map((p, i) => (
            <circle
              key={p.name}
              className={styles.mark}
              data-active={i === chapter}
              cx={skyX(HOURS[i])}
              cy={skyY(HOURS[i])}
              r="5"
            />
          ))}
          <g ref={sunRef} transform={sunTransform(HOURS[0])}>
            <circle className={styles.sunGlow} r="46" />
            <circle className={styles.sun} r="13" />
          </g>
          <path className={styles.hillBack} d={HILL_BACK} />
          <path className={styles.hillFront} d={HILL_FRONT} />
        </svg>

        <div className={styles.overlay}>
          <header>
            <p className={styles.eyebrow}>A day with Muslimtify</p>
            <Heading as="h2" id="day-title" className={styles.title}>
              Five prayers, told by the sun
            </Heading>
          </header>
          <ol className={styles.chapters}>
            {PRAYERS.map((p, i) => (
              <li
                key={p.name}
                className={styles.chapter}
                data-active={i === chapter}
                aria-current={i === chapter ? 'step' : undefined}>
                <p className={styles.fact}>{p.fact}</p>
                <h3>
                  {p.name} <time>{p.time}</time>
                </h3>
                <p>{p.story}</p>
              </li>
            ))}
          </ol>
          <div>
            <ol className={styles.rail} aria-hidden="true">
              {PRAYERS.map((p, i) => (
                <li key={p.name} data-active={i === chapter}>
                  {p.name}
                </li>
              ))}
            </ol>
            <p className={styles.caption}>
              A sample day from <code>muslimtify show</code>. Your times depend on your location
              and calculation method.
            </p>
          </div>
        </div>

        <div className={styles.toasts} data-show={chapter === MAGHRIB}>
          {TOASTS.map((t, k) => (
            <div key={t.at} className={styles.toast} style={{'--k': k} as CSSProperties}>
              <img src={logo} alt="" width={36} height={36} />
              <div>
                <strong>{t.title}</strong>
                <span>{t.body}</span>
                <span>Time: {PRAYERS[MAGHRIB].time}</span>
              </div>
              <time>{t.at}</time>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [x] Step 2: Create `src/components/DayStory/styles.module.css`:

```css
/* The story section is five viewport heights tall. Its stage sticks to the
   viewport while the reader scrolls through the day. */
.story {
  position: relative;
  height: 500vh;
  background: var(--mt-abyss);
}
.stage {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  overflow: hidden;
  background: linear-gradient(
    to bottom,
    var(--sky-top, var(--mt-abyss)),
    var(--sky-bottom, var(--mt-deep))
  );
}
/* Stars, fading out as the sun rises. */
.stage::before {
  content: '';
  position: absolute;
  inset: 0 0 35% 0;
  pointer-events: none;
  opacity: var(--night, 1);
  background:
    radial-gradient(1px 1px at 8% 22%, var(--mt-star), transparent),
    radial-gradient(1px 1px at 18% 64%, var(--mt-star), transparent),
    radial-gradient(1.4px 1.4px at 27% 12%, var(--mt-moon), transparent),
    radial-gradient(1px 1px at 39% 41%, var(--mt-star), transparent),
    radial-gradient(1px 1px at 52% 18%, var(--mt-star), transparent),
    radial-gradient(1.2px 1.2px at 61% 57%, var(--mt-gold-soft), transparent),
    radial-gradient(1px 1px at 72% 9%, var(--mt-star), transparent),
    radial-gradient(1px 1px at 81% 36%, var(--mt-star), transparent),
    radial-gradient(1.4px 1.4px at 90% 20%, var(--mt-moon), transparent),
    radial-gradient(1px 1px at 95% 62%, var(--mt-star), transparent);
}

.sky {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 78%;
  display: block;
}
.arc {
  fill: none;
  stroke: var(--mt-moon);
  stroke-opacity: 0.4;
  stroke-width: 1.5;
  stroke-dasharray: 4 6;
  vector-effect: non-scaling-stroke;
}
.mark {
  fill: var(--mt-abyss);
  stroke: var(--mt-gold);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
  transition: fill 0.4s;
}
.mark[data-active='true'] {
  fill: var(--mt-gold);
}
.sun {
  fill: var(--mt-moon);
}
.sunGlow {
  fill: var(--mt-gold);
  opacity: 0.3;
  filter: blur(14px);
}
.hillBack {
  fill: var(--mt-deep);
}
.hillFront {
  fill: var(--mt-abyss);
}

.overlay {
  position: relative;
  z-index: 2;
  height: 100%;
  max-width: var(--maxw, 1160px);
  margin: 0 auto;
  padding: 96px 24px 28px;
  display: grid;
  grid-template-rows: auto 1fr auto;
  gap: 24px;
}
.eyebrow {
  margin: 0 0 10px;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mt-gold);
}
.title {
  font-size: var(--fs-h2, 2.4rem);
  line-height: 1.12;
  margin: 0;
  max-width: 14em;
  text-shadow: 0 2px 24px rgba(5, 10, 23, 0.5);
}

.chapters {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
  align-self: center;
  max-width: 26rem;
  min-height: 15rem;
}
.chapter {
  position: absolute;
  inset: 0 auto auto 0;
  padding: 22px 24px;
  border-radius: 16px;
  background: rgba(5, 10, 23, 0.6);
  border: 1px solid var(--mt-card-line);
  backdrop-filter: blur(12px);
  opacity: 0;
  visibility: hidden;
  transform: translateY(16px);
  transition:
    opacity 0.5s ease,
    transform 0.5s ease,
    visibility 0s linear 0.5s;
}
.chapter[data-active='true'] {
  opacity: 1;
  visibility: visible;
  transform: none;
  transition:
    opacity 0.5s ease,
    transform 0.5s ease;
}
.chapter h3 {
  display: flex;
  align-items: baseline;
  gap: 14px;
  font-size: 2rem;
  margin: 6px 0 10px;
}
.chapter time {
  font-family: var(--ifm-font-family-base);
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--mt-gold);
  font-variant-numeric: tabular-nums;
}
.chapter p {
  margin: 0;
  color: var(--mt-star);
}
.chapter .fact {
  font-size: 0.82rem;
  letter-spacing: 0.04em;
  color: var(--mt-foam);
}

.rail {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  gap: 8px;
}
.rail li {
  flex: 1;
  padding-top: 10px;
  border-top: 2px solid var(--mt-line);
  font-size: 0.82rem;
  color: var(--mt-muted);
  transition:
    color 0.4s,
    border-color 0.4s;
}
.rail li[data-active='true'] {
  color: var(--mt-heading);
  border-top-color: var(--mt-gold);
}
.caption {
  margin: 12px 0 0;
  font-size: 0.78rem;
  color: var(--mt-muted);
}
.caption code {
  background: transparent;
  border: 0;
  padding: 0;
  color: var(--mt-star);
  font-size: inherit;
}

.toasts {
  position: absolute;
  z-index: 3;
  top: 88px;
  right: 24px;
  width: min(360px, calc(100% - 48px));
  display: grid;
  gap: 10px;
  transition:
    opacity 0.4s,
    visibility 0s linear 0.4s;
}
.toasts[data-show='false'] {
  opacity: 0;
  visibility: hidden;
}
.toasts[data-show='true'] {
  transition: opacity 0.4s;
}
/* Each notification slides in at its own point in the Maghrib chapter. */
.toast {
  --show: clamp(0, calc((var(--local, 1) - 0.08 - var(--k) * 0.16) * 10), 1);
  display: grid;
  grid-template-columns: 36px 1fr auto;
  gap: 12px;
  align-items: start;
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--mt-abyss);
  border: 1px solid var(--mt-card-line);
  box-shadow: 0 12px 32px rgba(5, 10, 23, 0.45);
  font-family: var(--ifm-font-family-monospace);
  font-size: 0.8rem;
  color: var(--mt-star);
  opacity: var(--show);
  transform: translateX(calc((1 - var(--show)) * 48px));
}
.toast:last-child {
  border-color: var(--mt-gold);
}
.toast strong {
  display: block;
  color: var(--mt-heading);
}
.toast span {
  display: block;
}
.toast time {
  font-size: 0.72rem;
  color: var(--mt-muted);
}

@media (max-width: 760px) {
  .chapters {
    align-self: end;
  }
  .chapter h3 {
    font-size: 1.6rem;
  }
  .toasts {
    top: 180px;
    font-size: 0.74rem;
  }
  .rail li {
    font-size: 0.7rem;
  }
}

/* Reduced motion: no sticky stage. The day reads as a plain list. */
@media (prefers-reduced-motion: reduce) {
  .story {
    height: auto;
  }
  .stage {
    position: relative;
    height: auto;
    min-height: 100vh;
  }
  .overlay {
    height: auto;
  }
  .chapters {
    display: grid;
    gap: 16px;
    max-width: 40rem;
    min-height: 0;
  }
  .chapter {
    position: static;
    opacity: 1;
    visibility: visible;
    transform: none;
    transition: none;
  }
  .rail {
    display: none;
  }
  .toasts,
  .toasts[data-show] {
    position: relative;
    top: auto;
    right: auto;
    margin: 0 auto 32px;
    padding: 0 24px;
    width: min(408px, 100%);
    opacity: 1;
    visibility: visible;
  }
  .toast {
    --show: 1;
  }
}
```

- [x] Step 3: Run `npm run typecheck`
- [x] Step 4: Commit: `feat: add the day story section to the landing page`

### Task 3: Desktop app showcase → verify: `npm run typecheck` exits 0

**Blocked by:** Task 1

**Files:**
- Create: `src/components/AppShowcase/index.tsx`
- Create: `src/components/AppShowcase/styles.module.css`

- [x] Step 1: Create `src/components/AppShowcase/index.tsx`:

```tsx
import {useEffect, useRef, type ReactNode} from 'react';
import Heading from '@theme/Heading';
import {
  usePointer,
  usePrefersReducedMotion,
  useScrollProgress,
} from '@site/src/components/motion';
import styles from './styles.module.css';

// The demo from the Muslimtify README, hosted by GitHub. 1898 x 1022.
const VIDEO = 'https://github.com/user-attachments/assets/5616ba47-724f-4d9f-997b-6cc4ec413d5b';

const VIEWS = [
  {
    title: 'Today',
    desc: 'Your five prayers on a sky dial that follows the sun, with their reminders at a glance.',
  },
  {
    title: 'Week, month or any range',
    desc: 'Every prayer time for the days ahead, on a 12 or 24 hour clock.',
  },
  {
    title: 'Preferences',
    desc: 'Reminders, sound, location and calculation method: everything the command can change.',
  },
  {
    title: 'Light and dark',
    desc: 'A daytime sky over green hills, or a night sky with a slow spiral of stars.',
  },
];

export default function AppShowcase(): ReactNode {
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduce = usePrefersReducedMotion();
  useScrollProgress(sectionRef, 'enter');
  usePointer(frameRef);

  // Play only while on screen, and never on its own under reduced motion.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || reduce) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      {threshold: 0.25},
    );
    io.observe(video);
    return () => io.disconnect();
  }, [reduce]);

  return (
    <section ref={sectionRef} className={styles.showcase} id="app" aria-labelledby="app-title">
      <div className={styles.wrap}>
        <header className={styles.head}>
          <p className={styles.eyebrow}>New: the desktop app</p>
          <Heading as="h2" id="app-title">
            Every setting, one window
          </Heading>
          <p>
            Prefer clicking to typing? Open <code>muslimtify-gui</code> to see today on a sky
            dial, browse the week or month, and change every setting the command has.
          </p>
        </header>
        <div className={styles.stage}>
          <div ref={frameRef} className={styles.frame}>
            <div className={styles.bar} aria-hidden="true">
              <i />
              <i />
              <i />
              <span>Muslimtify</span>
            </div>
            <video
              ref={videoRef}
              className={styles.video}
              src={VIDEO}
              muted
              loop
              playsInline
              preload="metadata"
              controls={reduce}
              width={1898}
              height={1022}
              aria-label="Screen recording of the Muslimtify desktop app: the Today sky dial, the week and month tables, and the preferences."
            />
          </div>
        </div>
        <ul className={styles.views}>
          {VIEWS.map((v) => (
            <li key={v.title}>
              <strong>{v.title}</strong>
              <span>{v.desc}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
```

- [x] Step 2: Create `src/components/AppShowcase/styles.module.css`:

```css
.showcase {
  position: relative;
  padding: 120px 0 96px;
  overflow: hidden;
  background:
    radial-gradient(80% 60% at 50% 45%, rgba(233, 200, 119, 0.08), transparent 70%),
    var(--mt-abyss);
}
.wrap {
  max-width: var(--maxw, 1160px);
  margin: 0 auto;
  padding: 0 24px;
}
.head {
  max-width: 640px;
  margin: 0 auto 56px;
  text-align: center;
}
.eyebrow {
  margin: 0 0 10px;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mt-gold);
}
.head h2 {
  font-size: var(--fs-h2, 2.4rem);
  line-height: 1.12;
  margin: 0;
}
.head p {
  margin: 14px 0 0;
  font-size: 1.05rem;
  color: var(--mt-muted);
}
.head code {
  background: transparent;
  border: 0;
  padding: 0;
  font-size: 0.95em;
  color: var(--mt-gold-soft);
}

/* The window starts tilted back and straightens as --p goes from 0 to 1,
   then leans a few degrees toward the pointer. */
.stage {
  perspective: 1800px;
}
.frame {
  --tilt: calc((1 - var(--p, 1)) * 32deg);
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid var(--mt-card-line);
  background: var(--mt-deep);
  box-shadow:
    0 40px 120px rgba(5, 10, 23, 0.7),
    0 0 80px rgba(233, 200, 119, calc(var(--p, 1) * 0.12));
  transform-origin: 50% 100%;
  transform: rotateX(calc(var(--tilt) + (0.5 - var(--my, 0.5)) * 5deg))
    rotateY(calc((var(--mx, 0.5) - 0.5) * 7deg)) scale(calc(0.84 + var(--p, 1) * 0.16));
  transition: transform 0.25s ease-out;
  will-change: transform;
}
.bar {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 10px 14px;
  background: var(--mt-abyss);
  border-bottom: 1px solid var(--mt-card-line);
  font-size: 0.78rem;
  color: var(--mt-muted);
}
.bar i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--mt-line);
}
.bar span {
  margin-left: 8px;
}
.video {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1898 / 1022;
  background: var(--mt-deep);
}

.views {
  list-style: none;
  margin: 56px 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 28px;
}
.views li {
  display: grid;
  align-content: start;
  gap: 6px;
  padding-top: 16px;
  border-top: 1px solid var(--mt-line);
  font-size: 0.94rem;
  color: var(--mt-muted);
}
.views strong {
  font-family: var(--ifm-heading-font-family);
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--mt-heading);
}
@media (max-width: 860px) {
  .views {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 520px) {
  .views {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .frame {
    transform: none;
    transition: none;
  }
}
```

- [x] Step 3: Run `npm run typecheck`
- [x] Step 4: Commit: `feat: add the desktop app showcase to the landing page`

### Task 4: Compose the new landing page → verify: `npm run typecheck` exits 0, `npm run build` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0

**Blocked by:** Task 2, Task 3

**Files:**
- Modify: `src/pages/index.tsx` (whole file)
- Modify: `src/pages/index.module.css` (hero rules, and the three `FEATURES` blocks)
- Create (outside the repo): `/tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`

- [x] Step 1: In `src/pages/index.tsx`, replace everything from the top of the file down to, not including, the line `const WAYS = [` (the imports, `FEATURES`, `PRAYERS`, `LEAD` and the `SKY` helpers) with:

```tsx
import {useRef, useState, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import NightSky from '@site/src/components/NightSky';
import DayStory from '@site/src/components/DayStory';
import AppShowcase from '@site/src/components/AppShowcase';
import {Reveal, usePointer, useScrollProgress} from '@site/src/components/motion';

import styles from './index.module.css';

type Feature = {title: string; desc: ReactNode};

const FEATURES: Feature[] = [
  {
    title: 'Runs offline',
    desc: 'Every prayer time is calculated on your machine, with no accounts and no tracking. The only network request is an optional location lookup.',
  },
  {
    title: '21 calculation methods',
    desc: (
      <>
        MWL, Umm al-Qura, ISNA, Egyptian, Kemenag, JAKIM, Diyanet and 14 more, for every
        madzhab.{' '}
        <Link className={styles.textLink} to="/docs/calculation-methods">
          See all methods
        </Link>
      </>
    ),
  },
  {
    title: 'Your own reminder intervals',
    desc: 'Set any number of reminders for each prayer, from 1 minute to 24 hours ahead, and after the Adhan too.',
  },
  {
    title: 'Adhan or a chime',
    desc: 'Play the full Adhan or a short reminder sound, chosen per prayer. Point it at your own sound file if you prefer.',
  },
  {
    title: 'Linux and Windows',
    desc: 'Native desktop notifications on both, with packages for Arch, Fedora, Debian, Ubuntu and winget.',
  },
  {
    title: 'A small C daemon',
    desc: 'Runs as a background service from startup and stays out of your way.',
  },
];

```

- [x] Step 2: In `src/pages/index.tsx`, replace the `Hero` and `Features` functions with:

```tsx
function Hero() {
  const ref = useRef<HTMLElement>(null);
  usePointer(ref);
  useScrollProgress(ref, 'exit');
  return (
    <header ref={ref} className={styles.hero}>
      <div className={styles.heroSky}>
        <NightSky />
      </div>
      <div className={styles.heroScrim} />
      <div className={styles.wrap}>
        <div className={styles.heroInner}>
          <p className={styles.eyebrow}>Prayer times for Windows and Linux</p>
          <Heading as="h1" className={styles.heroTitle}>
            Keep your bearings.
            <br />
            <span className={styles.accent}>Never miss a prayer.</span>
          </Heading>
          <p className={styles.lede}>
            Muslimtify works out every prayer time on your own machine and reminds you before
            each Adhan. Use the desktop app or the command line, with 21 calculation methods
            for every madzhab.
          </p>
          <div className={styles.ctaRow}>
            <Link className={styles.btnPrimary} to="#install">
              ↓ Download
            </Link>
            <Link className={styles.btnGhost} to="#app">
              See the desktop app
            </Link>
          </div>
          <p className={styles.heroNote}>
            Free &amp; open source <span className={styles.dot}>·</span> GPLv3 licensed{' '}
            <span className={styles.dot}>·</span> Written in C
          </p>
        </div>
      </div>
      <Link className={styles.scrollCue} to="#day">
        Scroll through a day <span aria-hidden="true">↓</span>
      </Link>
    </header>
  );
}

function FeatureCard({title, desc}: Feature) {
  const ref = useRef<HTMLElement>(null);
  usePointer(ref);
  return (
    <article ref={ref} className={styles.card}>
      <h3>{title}</h3>
      <p>{desc}</p>
    </article>
  );
}

function Features() {
  return (
    <section className={styles.section} id="features">
      <div className={styles.wrap}>
        <Reveal className={styles.sectionHead}>
          <Heading as="h2">Built to stay out of your way</Heading>
          <p>
            A small daemon does the work in the background. The desktop app and the
            command are two windows onto it.
          </p>
        </Reveal>
        <div className={styles.cards}>
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 70}>
              <FeatureCard {...f} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [x] Step 3: In `src/pages/index.tsx`, inside `Install`, wrap the `<div className={styles.installGrid}>` element in `<Reveal>` … `</Reveal>`. Inside `Community`, do the same for its `<div className={styles.installGrid}>` element.

- [x] Step 4: In `src/pages/index.tsx`, replace the body of `<main className={styles.landing}>` in `Home` with:

```tsx
        <Hero />
        <DayStory />
        <AppShowcase />
        <Features />
        <Install />
        <Community />
```

and change the `Layout` `description` to `"Prayer times calculated on your own machine, with reminders before every Adhan. A desktop app and a command line for Windows and Linux, with 21 calculation methods."`.

- [x] Step 5: In `src/pages/index.module.css`, replace the `.heroInner` rule with:

```css
.heroSky {
  position: absolute;
  inset: -3%;
  transform: translate(
    calc((var(--mx, 0.5) - 0.5) * -24px),
    calc((var(--my, 0.5) - 0.5) * -16px + var(--p, 0) * 120px)
  );
  transition: transform 0.4s ease-out;
}
.heroInner {
  position: relative;
  z-index: 5;
  padding: 96px 0 120px;
  max-width: 680px;
  opacity: calc(1 - var(--p, 0) * 1.4);
  transform: translate(
    calc((var(--mx, 0.5) - 0.5) * 14px),
    calc((var(--my, 0.5) - 0.5) * 10px - var(--p, 0) * 80px)
  );
  transition: transform 0.4s ease-out;
}
.eyebrow {
  margin: 0 0 14px;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mt-gold);
}
.scrollCue {
  position: absolute;
  z-index: 5;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  font-size: 0.82rem;
  color: var(--mt-muted);
  opacity: calc(1 - var(--p, 0) * 4);
}
.scrollCue:hover {
  color: var(--mt-gold);
  text-decoration: none;
}
.scrollCue span {
  display: inline-block;
  margin-left: 6px;
  animation: cue 1.8s ease-in-out infinite;
}
@keyframes cue {
  50% {
    transform: translateY(5px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .heroSky,
  .heroInner {
    transform: none;
    transition: none;
  }
  .scrollCue span {
    animation: none;
  }
}
```

- [x] Step 6: In `src/pages/index.module.css`, delete everything from the line `/* ---------- FEATURES: the day figure ---------- */` up to, not including, the line `/* ---------- INSTALL ---------- */`, and put this in its place:

```css
/* ---------- FEATURES: cards with a glow that follows the pointer ---------- */
.cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}
.card {
  position: relative;
  height: 100%;
  padding: 26px 24px;
  border-radius: 16px;
  background: var(--mt-card);
  border: 1px solid var(--mt-card-line);
  overflow: hidden;
  transition: border-color 0.3s;
}
.card::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(
    320px circle at calc(var(--mx, 0.5) * 100%) calc(var(--my, 0.5) * 100%),
    rgba(233, 200, 119, 0.16),
    transparent 65%
  );
  opacity: 0;
  transition: opacity 0.3s;
}
.card:hover {
  border-color: rgba(233, 200, 119, 0.3);
}
.card:hover::before {
  opacity: 1;
}
.card h3 {
  position: relative;
  font-size: 1.2rem;
  margin: 0 0 8px;
}
.card p {
  position: relative;
  margin: 0;
  color: var(--mt-muted);
}
@media (max-width: 900px) {
  .cards {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 560px) {
  .cards {
    grid-template-columns: 1fr;
  }
}
```

- [x] Step 7: Run `npm run typecheck`
- [x] Step 8: Run `npm run build`
- [x] Step 9: Create `/tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`. It loads Playwright from `/tmp/claude-1000/s/893278550749/scratchpad/pw/node_modules/playwright` (install it there first with `npm i --prefix /tmp/claude-1000/s/893278550749/scratchpad/pw playwright` if missing), serves the build with `npx docusaurus serve --port 3917 --no-open` from the worktree, and exits 1 on the first failed check:

```js
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';

const SCRATCH = '/tmp/claude-1000/s/893278550749/scratchpad';
const ROOT = '/home/rizukirr/Projects/muslimtify-web/.vibe-worktrees/landing-redesign';
const require = createRequire(`${SCRATCH}/pw/`);
const {chromium} = require('playwright');
const URL = 'http://localhost:3917/';

const server = spawn('npx', ['docusaurus', 'serve', '--port', '3917', '--no-open'], {cwd: ROOT, stdio: 'ignore', detached: true});
const fail = (msg) => { console.error(`FAIL: ${msg}`); process.exitCode = 1; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function ready() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(URL)).ok) return; } catch {}
    await wait(500);
  }
  throw new Error('server did not start');
}

try {
  await ready();
  const browser = await chromium.launch();

  // Goals 1, 2, 3, 4: full motion.
  const page = await browser.newPage({viewport: {width: 1440, height: 900}});
  await page.goto(URL, {waitUntil: 'networkidle'});
  await page.screenshot({path: `${SCRATCH}/shot-hero.png`});

  // Goal 4: hero and card respond to the pointer.
  await page.mouse.move(200, 200);
  await page.mouse.move(1200, 700, {steps: 5});
  await wait(200);
  const heroMx = await page.$eval('header[class*="hero"]', (el) => el.style.getPropertyValue('--mx'));
  if (!heroMx || heroMx === '0.5000') fail(`hero --mx did not change (${heroMx})`);

  // Goal 1: chapters advance in order, sky color changes.
  const story = await page.$('#day');
  const box = await page.evaluate(() => {
    const el = document.getElementById('day');
    return {top: el.getBoundingClientRect().top + window.scrollY, height: el.offsetHeight};
  });
  const seen = [];
  const skies = [];
  for (let i = 0; i < 5; i++) {
    const y = box.top + (box.height - 900) * ((i + 0.3) / 5);
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await wait(700);
    const name = await page.$eval('#day li[aria-current="step"] h3', (el) => el.firstChild.textContent.trim());
    const sky = await page.$eval('#day > div', (el) => getComputedStyle(el).backgroundImage);
    seen.push(name);
    skies.push(sky);
    await page.screenshot({path: `${SCRATCH}/shot-day-${i}.png`});
    // Goal 2: in Maghrib, scroll to the end of the chapter and check the notifications.
    if (name === 'Maghrib') {
      await page.evaluate((y) => window.scrollTo(0, y), box.top + (box.height - 900) * (3.75 / 5));
      await wait(700);
      const shown = await page.$$eval('#day [style*="--k"]', (els) => els.filter((el) => Number(getComputedStyle(el).opacity) > 0.9).length);
      if (shown < 4) fail(`only ${shown} of the Maghrib notifications visible`);
      await page.screenshot({path: `${SCRATCH}/shot-day-maghrib.png`});
    }
  }
  if (seen.join() !== 'Fajr,Dhuhr,Asr,Maghrib,Isha') fail(`chapters seen: ${seen.join()}`);
  if (skies[0] === skies[4]) fail('sky did not change between Fajr and Isha');
  void story;

  // Goal 3: frame straightens, video loads.
  const appTop = await page.evaluate(() => document.getElementById('app').getBoundingClientRect().top + window.scrollY);
  await page.evaluate((y) => window.scrollTo(0, y - 850), appTop);
  await wait(500);
  const t1 = await page.$eval('#app video', (v) => getComputedStyle(v.parentElement).transform);
  await page.evaluate((y) => window.scrollTo(0, y - 100), appTop);
  await wait(500);
  const t2 = await page.$eval('#app video', (v) => getComputedStyle(v.parentElement).transform);
  if (t1 === t2) fail('showcase frame transform did not change with scroll');
  await page.evaluate((y) => window.scrollTo(0, y + 200), appTop);
  await page.waitForFunction(() => document.querySelector('#app video').readyState >= 2, null, {timeout: 20000}).catch(() => fail('video never reached readyState 2'));
  await page.screenshot({path: `${SCRATCH}/shot-app.png`});

  // Goal 4: card glow follows the pointer.
  await page.locator('#features article').first().scrollIntoViewIfNeeded();
  await wait(1200);
  const card = await page.locator('#features article').first().boundingBox();
  await page.mouse.move(card.x + 10, card.y + 10);
  await page.mouse.move(card.x + card.width - 10, card.y + card.height - 10, {steps: 4});
  await wait(200);
  const cardMx = await page.$eval('#features article', (el) => el.style.getPropertyValue('--mx'));
  if (!cardMx || Number(cardMx) < 0.8) fail(`card --mx did not follow the pointer (${cardMx})`);
  await page.screenshot({path: `${SCRATCH}/shot-features.png`});

  // Goal 6: reduced motion shows every chapter without scrolling the stage.
  const calm = await browser.newPage({viewport: {width: 1440, height: 900}, reducedMotion: 'reduce'});
  await calm.goto(URL, {waitUntil: 'networkidle'});
  const visible = await calm.$$eval('#day ol li h3', (els) => els.filter((el) => getComputedStyle(el.closest('li')).visibility === 'visible' && Number(getComputedStyle(el.closest('li')).opacity) === 1).length);
  if (visible < 5) fail(`reduced motion: only ${visible} chapters visible`);
  const dayHeight = await calm.$eval('#day', (el) => el.offsetHeight);
  if (dayHeight > 900 * 3) fail(`reduced motion: story still ${dayHeight}px tall`);
  await calm.screenshot({path: `${SCRATCH}/shot-reduced.png`, fullPage: true});

  await browser.close();
  if (!process.exitCode) console.log('PASS: all landing checks');
} finally {
  process.kill(-server.pid);
}
```

- [x] Step 10: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 11: Commit (repo files only): `feat: rebuild the landing page as a story of one prayer day`

### Task 5: Cut scroll cost and paint cost → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 4

Added after the user asked for performance and memory to be optimized (spec goal 8). Before this task, `perf-check.mjs` failed with 188 far reads and 174 ms of style recalculation per 1000 px. Two causes: scroll hooks run while their section is far away, and the day story writes inherited CSS variables on its stage every frame, which restyles the whole stage subtree.

**Files:**
- Modify: `src/components/motion.tsx` (the `useScrollProgress` effect)
- Modify: `src/components/DayStory/index.tsx`
- Modify: `src/components/DayStory/styles.module.css`
- Modify: `src/components/AppShowcase/styles.module.css`
- Modify: `src/pages/index.module.css` (the `.heroSky` rule)

- [x] Step 1: In `src/components/motion.tsx`, replace the second `useEffect` inside `useScrollProgress` (the one starting `const el = ref.current;`) with this. It listens to scroll only while the element is within one viewport of the screen, and reads no layout before then:

```tsx
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia(REDUCE).matches) return undefined;
    let frame = 0;
    let listening = false;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = progressOf(r.top, r.height, window.innerHeight, mode);
      el.style.setProperty('--p', p.toFixed(4));
      callback.current?.(p);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const start = () => {
      if (listening) return;
      listening = true;
      window.addEventListener('scroll', schedule, {passive: true});
      window.addEventListener('resize', schedule);
      schedule();
    };
    const stop = () => {
      if (!listening) return;
      listening = false;
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
      frame = 0;
    };
    // Only track the element while it is within one viewport of the screen.
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => (entry.isIntersecting ? start() : stop())),
      {rootMargin: '100% 0px'},
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [ref, mode]);
```

Also update the doc comment above `useScrollProgress` to say it tracks the element only while it is within one viewport of the screen.

- [x] Step 2: In `src/components/DayStory/index.tsx`, replace the block from `const stageRef = useRef<HTMLDivElement>(null);` through the line `}, []);` that closes `onProgress` with the code below. It writes each value straight onto the one element that uses it, as a non-inherited property, and skips writes whose value has not changed:

```tsx
  const stageRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<HTMLDivElement>(null);
  const toastsRef = useRef<HTMLDivElement>(null);
  const sunRef = useRef<SVGGElement>(null);
  const last = useRef({sky: '', night: '', local: '', sun: ''});
  const [chapter, setChapter] = useState(0);
  const logo = useBaseUrl('/img/muslimtify-navbar.png');

  const onProgress = useCallback((p: number) => {
    const s = sunAt(p);
    setChapter(s.chapter);
    const stage = stageRef.current;
    const stars = starsRef.current;
    const toasts = toastsRef.current;
    const sun = sunRef.current;
    if (!stage || !stars || !toasts || !sun) return;
    const prev = last.current;
    const [top, bottom] = skyAt(s.hour);
    const sky = `linear-gradient(to bottom, ${top}, ${bottom})`;
    const night = clamp01((-altitude(s.hour) - 0.05) * 4).toFixed(2);
    const local = s.chapter === MAGHRIB ? s.local.toFixed(3) : prev.local;
    const sunAttr = sunTransform(s.hour);
    if (sky !== prev.sky) stage.style.backgroundImage = sky;
    if (night !== prev.night) stars.style.opacity = night;
    if (local !== prev.local) toasts.style.setProperty('--local', local);
    if (sunAttr !== prev.sun) sun.setAttribute('transform', sunAttr);
    last.current = {sky, night, local, sun: sunAttr};
  }, []);
```

- [x] Step 3: In `src/components/DayStory/index.tsx`, add the stars layer as the first child of the stage, directly after `<div ref={stageRef} className={styles.stage} data-chapter={chapter}>`:

```tsx
        <div ref={starsRef} className={styles.stars} aria-hidden="true" />
```

- [x] Step 4: In `src/components/DayStory/index.tsx`, change `<div className={styles.toasts} data-show={chapter === MAGHRIB}>` to `<div ref={toastsRef} className={styles.toasts} data-show={chapter === MAGHRIB}>`.

- [x] Step 5: In `src/components/DayStory/index.tsx`, replace `<circle className={styles.sunGlow} r="46" />` with a gradient glow, which costs no filter pass when the sun moves:

```tsx
            <circle r="64" fill="url(#day-sun-glow)" />
```

and add, as the first child of the `<svg className={styles.sky} ...>` element:

```tsx
          <defs>
            <radialGradient id="day-sun-glow">
              <stop offset="0" style={{stopColor: 'var(--mt-gold)', stopOpacity: 0.45}} />
              <stop offset="1" style={{stopColor: 'var(--mt-gold)', stopOpacity: 0}} />
            </radialGradient>
          </defs>
```

- [x] Step 6: In `src/components/DayStory/styles.module.css`:
  - In `.stage`, replace the `background: linear-gradient(...)` declaration (the one using `--sky-top` and `--sky-bottom`) with `background: linear-gradient(to bottom, var(--mt-abyss), var(--mt-deep));`.
  - Rename the selector `.stage::before` to `.stars`, delete its `content: '';` line, and change its `opacity: var(--night, 1);` line to `opacity: 1;`.
  - Delete the whole `.sunGlow { ... }` rule.
  - In `.chapter`, delete `backdrop-filter: blur(12px);` and change its `background` to `rgba(5, 10, 23, 0.72)`.

- [x] Step 7: In `src/components/AppShowcase/styles.module.css`, delete the line `will-change: transform;` from `.frame`.

- [x] Step 8: In `src/pages/index.module.css`, replace the `.heroSky` rule with this. The canvas keeps its layout size, so the WebGL shader draws no extra pixels, and the compositor scales it up for the parallax margin instead:

```css
.heroSky {
  position: absolute;
  inset: 0;
  transform: translate(
      calc((var(--mx, 0.5) - 0.5) * -24px),
      calc((var(--my, 0.5) - 0.5) * -16px + var(--p, 0) * 120px)
    )
    scale(1.06);
  transition: transform 0.4s ease-out;
}
```

- [x] Step 9: Run `npm run typecheck`
- [x] Step 10: Run `npm run build`
- [x] Step 11: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 12: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 13: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 14: Commit: `perf: track scroll only near the viewport and restyle only what changes`

### Task 6: Confirmed perf fixes, notifications for every prayer, full-width hills → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 5

Task 5 was committed as WIP (198f771) after its clause failed. debug confirmed four sources of the remaining cost. The user raised the style limit to 70 ms per 1000 px (spec goal 9). The user also asked for every prayer to show its notifications, and a screenshot showed the hills ending short of the edges on wide screens (spec goals 2 and 8). This task builds on Task 5's code and completes it.

**Files:**
- Modify: `src/components/motion.tsx`
- Modify: `src/components/DayStory/index.tsx`
- Modify: `src/components/DayStory/styles.module.css`
- Modify: `src/pages/index.module.css`

- [x] Step 1: In `src/components/motion.tsx`, inside `useScrollProgress`'s `update` function, replace `el.style.setProperty('--p', p.toFixed(4));` with the code below. A caller that handles progress itself, such as the day story, gets no `--p`. That write is inherited, so it would restyle the caller's whole subtree on every frame:

```tsx
      if (callback.current) callback.current(p);
      else el.style.setProperty('--p', p.toFixed(4));
```

and delete the line `callback.current?.(p);` that follows it. Update the doc comment above `useScrollProgress` to say that it writes `--p` only when no `onProgress` is given.

- [x] Step 2: In `src/components/motion.tsx`, change `{rootMargin: '100% 0px'},` (in `useScrollProgress`) to `{rootMargin: '50% 0px'},` and update the comment above it to "within half a viewport of the screen".

- [x] Step 3: In `src/pages/index.module.css`, change `animation: cue 1.8s ease-in-out infinite;` to `animation: cue 1.8s ease-in-out 3;`. Three bounces, then it stops, so it does no work after the reader has moved on.

- [x] Step 4: In `src/components/DayStory/styles.module.css`, delete the `transition: fill 0.4s;` declaration in `.mark`, and the whole `transition:` declaration (color and border-color) in `.rail li`.

- [x] Step 5: In `src/components/DayStory/styles.module.css`, add `overflow: visible;` to the `.sky` rule.

- [x] Step 6: In `src/components/DayStory/index.tsx`, replace the `HILL_BACK` and `HILL_FRONT` constants with these. They extend 1000 units past each side of the view box, so the hills reach the edges on wide screens:

```tsx
const HILL_BACK =
  'M-1000 292 L0 300 C 120 270 220 290 320 280 S 520 255 640 278 S 860 268 960 285 L1960 293 L1960 420 L-1000 420 Z';
const HILL_FRONT =
  'M-1000 322 L0 330 C 140 300 260 325 380 312 S 620 300 740 318 S 900 305 960 315 L1960 323 L1960 420 L-1000 420 Z';
```

- [x] Step 7: In `src/components/DayStory/index.tsx`, replace the `TOASTS` constant and the comment above it with:

```tsx
// Notification text as the daemon writes it (include/notification.h in
// muslimtify), with the default reminders 30, 15 and 5 minutes ahead.
const REMINDERS = [30, 15, 5];
const shift = (time: string, minutes: number) => {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};
const toastsFor = (name: string, time: string) => [
  ...REMINDERS.map((min) => ({
    at: shift(time, -min),
    title: `Prayer Reminder: ${name}`,
    body: `${name} prayer in ${min} minutes`,
  })),
  {at: time, title: `Prayer Time: ${name}`, body: `It's time for ${name} prayer`},
];
```

- [x] Step 8: In `src/components/DayStory/index.tsx`, in `onProgress`, change `const local = s.chapter === MAGHRIB ? s.local.toFixed(3) : prev.local;` to `const local = s.local.toFixed(3);`.

- [x] Step 9: In `src/components/DayStory/index.tsx`, replace the whole toasts block, from `<div ref={toastsRef} className={styles.toasts} data-show={chapter === MAGHRIB}>` through its closing `</div>`, with this. It shows the active prayer's notifications, and `key` remounts them on each chapter change:

```tsx
        <div ref={toastsRef} className={styles.toasts} data-show="true">
          {toastsFor(PRAYERS[chapter].name, PRAYERS[chapter].time).map((t, k) => (
            <div
              key={`${chapter}-${t.at}`}
              className={styles.toast}
              style={{'--k': k} as CSSProperties}>
              <img src={logo} alt="" width={32} height={36} />
              <div>
                <strong>{t.title}</strong>
                <span>{t.body}</span>
                <span>Time: {PRAYERS[chapter].time}</span>
              </div>
              <time>{t.at}</time>
            </div>
          ))}
        </div>
```

Then, if `MAGHRIB` is no longer used anywhere in the file, delete `const MAGHRIB = 3;`.

- [x] Step 10: In `src/components/DayStory/index.tsx`, change the Maghrib story to `'Thirty, fifteen, then five minutes ahead, the reminders arrive, as they do for every prayer. At sunset, the Adhan plays.'`.

- [x] Step 11: Run `npm run typecheck`
- [x] Step 12: Run `npm run build`
- [x] Step 13: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 14: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 15: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 16: Commit: `perf: stop idle restyles; feat: notifications for every prayer and full-width hills`

### Task 7: Stop updating notifications once they are all shown → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 6

Task 6 was committed as WIP (dfa22dc). Every check passed except perf-check, at 75 to 79 ms per 1000 px. The day story writes `--local` on the notification stack on every frame of every chapter, even after all four notifications are fully shown. Blocking that write measured 66 to 72. The user set the limit to 80 (spec goal 9).

**Files:**
- Modify: `src/components/DayStory/index.tsx` (one line in `onProgress`)

- [x] Step 1: In `src/components/DayStory/index.tsx`, in `onProgress`, replace `const local = s.local.toFixed(3);` with the code below. The last notification is fully shown at a chapter progress of 0.66, per the `--show` formula in `.toast`. Past 0.7 the value stops changing, so the write is skipped:

```tsx
    // The last notification is fully shown at 0.66 (see .toast --show), so
    // stop changing --local past 0.7 and the write is skipped.
    const local = Math.min(s.local, 0.7).toFixed(2);
```

- [x] Step 2: Run `npm run typecheck`
- [x] Step 3: Run `npm run build`
- [x] Step 4: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 5: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 6: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 7: Commit: `perf: stop updating the notification stack once it is fully shown`

### Task 8: Slide notifications in like a desktop toast → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 7

The user asked for the notifications to slide in like a real desktop toast (spec goal 2). Each one now flips to "arrived" at a fixed point in its chapter, and a CSS transition slides it in. This replaces the `--local` scroll scrubbing, so the per-frame write from Task 7 goes away too.

**Files:**
- Modify: `src/components/DayStory/index.tsx`
- Modify: `src/components/DayStory/styles.module.css`

- [x] Step 1: In `src/components/DayStory/index.tsx`, directly after the `toastsFor` constant, add:

```tsx
// Where each notification arrives, as a fraction of its chapter's scroll.
const ARRIVALS = [0.08, 0.24, 0.4, 0.56];
```

- [x] Step 2: In `src/components/DayStory/index.tsx`, replace everything from `const toastsRef = useRef<HTMLDivElement>(null);` through the line `}, []);` that closes `onProgress` with:

```tsx
  const sunRef = useRef<SVGGElement>(null);
  const last = useRef({sky: '', night: '', sun: ''});
  const [chapter, setChapter] = useState(0);
  const [arrived, setArrived] = useState(0);
  const logo = useBaseUrl('/img/muslimtify-navbar.png');

  const onProgress = useCallback((p: number) => {
    const s = sunAt(p);
    setChapter(s.chapter);
    setArrived(ARRIVALS.filter((at) => s.local >= at).length);
    const stage = stageRef.current;
    const stars = starsRef.current;
    const sun = sunRef.current;
    if (!stage || !stars || !sun) return;
    const prev = last.current;
    const [top, bottom] = skyAt(s.hour);
    const sky = `linear-gradient(to bottom, ${top}, ${bottom})`;
    const night = clamp01((-altitude(s.hour) - 0.05) * 4).toFixed(2);
    const sunAttr = sunTransform(s.hour);
    if (sky !== prev.sky) stage.style.backgroundImage = sky;
    if (night !== prev.night) stars.style.opacity = night;
    if (sunAttr !== prev.sun) sun.setAttribute('transform', sunAttr);
    last.current = {sky, night, sun: sunAttr};
  }, []);
```

- [x] Step 3: In `src/components/DayStory/index.tsx`, change `<div ref={toastsRef} className={styles.toasts} data-show="true">` to `<div className={styles.toasts} data-show="true">`. On each toast `<div ... className={styles.toast} ...>`, add the attribute `data-in={k < arrived}`. Keep its `style={{'--k': k} as CSSProperties}`, because the checks select toasts by it.

- [x] Step 4: In `src/components/DayStory/styles.module.css`, in the `.toast` rule (the one outside any media query), delete the `--show: ...;` line, and replace its `opacity: var(--show);` and `transform: translateX(calc((1 - var(--show)) * 48px));` lines with:

```css
  opacity: 0;
  transform: translateX(calc(100% + 32px));
  transition:
    transform 0.4s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.25s ease-out;
```

then add a new rule directly after that `.toast` rule:

```css
/* Arrived: slide in from the right edge, like a desktop notification. */
.toast[data-in='true'] {
  opacity: 1;
  transform: none;
}
```

and update the comment above `.toast` to: `/* Each notification waits off the right edge until its chapter reaches it. */`

- [x] Step 5: In `src/components/DayStory/styles.module.css`, inside the `@media (prefers-reduced-motion: reduce)` block, replace the `.toast { --show: 1; }` rule with:

```css
  .toast {
    opacity: 1;
    transform: none;
    transition: none;
  }
```

- [x] Step 6: Run `npm run typecheck`
- [x] Step 7: Run `npm run build`
- [x] Step 8: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 9: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 10: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 11: Commit: `feat: slide the story notifications in like desktop toasts`

### Task 9: Globe story → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 8

The user asked for a globe story: a plane flies through seven countries, a popup shows each country's standard, and a finale shows coverage (spec goal 10). The globe is a canvas of land dots. It redraws only when scroll progress changes, and the motion hook only reports progress while the section is near the screen. The land data was generated at plan time from Natural Earth (public domain) by `/tmp/claude-1000/s/893278550749/scratchpad/tools/landdots.py` into `/tmp/claude-1000/s/893278550749/scratchpad/ne/land-dots.ts`: 2724 dots on a 2 degree grid.

**Files:**
- Create: `src/components/WorldStory/land.ts` (copied from the generated file)
- Create: `src/components/WorldStory/index.tsx`
- Create: `src/components/WorldStory/styles.module.css`
- Modify: `src/pages/index.tsx` (import and mount)

- [x] Step 1: Run `cp /tmp/claude-1000/s/893278550749/scratchpad/ne/land-dots.ts src/components/WorldStory/land.ts` (create the folder first).

- [x] Step 2: Create `src/components/WorldStory/index.tsx`:

```tsx
import {useCallback, useEffect, useRef, useState, type ReactNode} from 'react';
import Heading from '@theme/Heading';
import {useScrollProgress} from '@site/src/components/motion';
import {LAND_DOTS} from './land';
import styles from './styles.module.css';

type Stop = {
  country: string;
  city: string;
  lat: number;
  lon: number;
  key: string;
  method: string;
  fajr: string;
  isha: string;
};

// Each country's default method comes from Muslimtify's country table
// (src/core/country.c). Angles come from docs/calculation-methods.md.
const STOPS: Stop[] = [
  {country: 'Indonesia', city: 'Jakarta', lat: -6.21, lon: 106.85, key: 'kemenag', method: 'Kemenag, Indonesia', fajr: '20°', isha: '18°'},
  {country: 'Malaysia', city: 'Kuala Lumpur', lat: 3.14, lon: 101.69, key: 'jakim', method: 'JAKIM, Malaysia', fajr: '20°', isha: '18°'},
  {country: 'Saudi Arabia', city: 'Mecca', lat: 21.42, lon: 39.83, key: 'makkah', method: 'Umm al-Qura, Makkah', fajr: '18.5°', isha: '90 min after Maghrib'},
  {country: 'United Kingdom', city: 'London', lat: 51.51, lon: -0.13, key: 'mwl', method: 'Muslim World League', fajr: '18°', isha: '17°'},
  {country: 'United States', city: 'New York', lat: 40.71, lon: -74.01, key: 'isna', method: 'ISNA (North America)', fajr: '15°', isha: '15°'},
  {country: 'Egypt', city: 'Cairo', lat: 30.04, lon: 31.24, key: 'egypt', method: 'Egyptian General Authority', fajr: '19.5°', isha: '17.5°'},
  {country: 'Pakistan', city: 'Karachi', lat: 24.86, lon: 67.0, key: 'karachi', method: 'Univ. of Islamic Sciences, Karachi', fajr: '18°', isha: '18°'},
];

// Seven stops, then the finale.
const PHASES = STOPS.length + 1;
const RAD = Math.PI / 180;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Vec = [number, number, number];
const toVec = (lat: number, lon: number): Vec => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];
const toLatLon = ([x, y, z]: Vec): [number, number] => [
  Math.asin(Math.max(-1, Math.min(1, z))) / RAD,
  Math.atan2(y, x) / RAD,
];
function slerp(a: Vec, b: Vec, t: number): Vec {
  const d = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const w = Math.acos(d);
  if (w < 1e-6) return a;
  const s = Math.sin(w);
  const ka = Math.sin((1 - t) * w) / s;
  const kb = Math.sin(t * w) / s;
  return [ka * a[0] + kb * b[0], ka * a[1] + kb * b[1], ka * a[2] + kb * b[2]];
}
const STOP_VECS = STOPS.map((s) => toVec(s.lat, s.lon));

// Land dots, precomputed once for the orthographic projection.
const DOT_COUNT = LAND_DOTS.length / 2;
const DOT_SIN = new Float32Array(DOT_COUNT);
const DOT_COS = new Float32Array(DOT_COUNT);
const DOT_LON = new Float32Array(DOT_COUNT);
for (let i = 0; i < DOT_COUNT; i++) {
  DOT_SIN[i] = Math.sin(LAND_DOTS[2 * i] * RAD);
  DOT_COS[i] = Math.cos(LAND_DOTS[2 * i] * RAD);
  DOT_LON[i] = LAND_DOTS[2 * i + 1] * RAD;
}

/** Which phase the story is in, and the view and flight at that point. */
export function sceneAt(p: number) {
  const scaled = Math.min(clamp01(p) * PHASES, PHASES - 1e-6);
  const phase = Math.floor(scaled);
  const local = scaled - phase;
  if (phase === 0) return {phase, leg: -1, t: 1, center: toLatLon(STOP_VECS[0])};
  if (phase < STOPS.length) {
    const t = smoothstep(0, 0.5, local);
    return {phase, leg: phase - 1, t, center: toLatLon(slerp(STOP_VECS[phase - 1], STOP_VECS[phase], t))};
  }
  const [lat, lon] = toLatLon(STOP_VECS[STOPS.length - 1]);
  return {phase, leg: STOPS.length - 1, t: 1, center: [lat * (1 - local) + 15 * local, lon + 140 * local] as [number, number]};
}

type Palette = {gold: string; star: string; moon: string; deep: string; abyss: string};

function draw(canvas: HTMLCanvasElement, palette: Palette, p: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = canvas.clientWidth;
  if (canvas.width !== Math.round(size * dpr)) {
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const scene = sceneAt(p);
  const finale = scene.phase === STOPS.length;
  const r = size * 0.4;
  const c = size / 2;
  const lat0 = scene.center[0] * RAD;
  const lon0 = scene.center[1] * RAD;
  const sin0 = Math.sin(lat0);
  const cos0 = Math.cos(lat0);
  // Orthographic projection. Returns null for the far side of the globe.
  const project = (sinLat: number, cosLat: number, lon: number, lift = 1) => {
    const dl = lon - lon0;
    const cosC = sin0 * sinLat + cos0 * cosLat * Math.cos(dl);
    if (cosC <= 0 && lift === 1) return null;
    return {
      x: c + r * lift * cosLat * Math.sin(dl),
      y: c - r * lift * (cos0 * sinLat - sin0 * cosLat * Math.cos(dl)),
      depth: cosC,
    };
  };

  // Sphere.
  const sphere = ctx.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.1, c, c, r);
  sphere.addColorStop(0, palette.deep);
  sphere.addColorStop(1, palette.abyss);
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = finale ? palette.gold : palette.star;
  ctx.globalAlpha = finale ? 0.6 : 0.18;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Land dots: brighter toward the middle, all gold in the finale.
  ctx.fillStyle = finale ? palette.gold : palette.star;
  for (let i = 0; i < DOT_COUNT; i++) {
    const pt = project(DOT_SIN[i], DOT_COS[i], DOT_LON[i]);
    if (!pt) continue;
    ctx.globalAlpha = (finale ? 0.45 : 0.2) + pt.depth * 0.5;
    ctx.fillRect(pt.x - 1, pt.y - 1, 2, 2);
  }

  // Flight paths, lifted above the surface, drawn up to the plane.
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 1.5;
  let plane: {x: number; y: number; angle: number} | null = null;
  for (let leg = 0; leg <= scene.leg; leg++) {
    const a = STOP_VECS[leg];
    const b = STOP_VECS[leg + 1];
    if (!b) break;
    const upTo = leg === scene.leg ? scene.t : 1;
    ctx.globalAlpha = leg === scene.leg ? 0.95 : 0.45;
    ctx.beginPath();
    let prev: {x: number; y: number} | null = null;
    let last: {x: number; y: number} | null = null;
    for (let k = 0; k <= 48; k++) {
      const s = (k / 48) * upTo;
      const [lat, lon] = toLatLon(slerp(a, b, s));
      const lift = 1 + 0.12 * Math.sin(Math.PI * s);
      const pt = project(Math.sin(lat * RAD), Math.cos(lat * RAD), lon * RAD, lift);
      if (!pt || pt.depth < -0.05) {
        prev = null;
        continue;
      }
      if (prev) ctx.lineTo(pt.x, pt.y);
      else ctx.moveTo(pt.x, pt.y);
      if (prev) last = prev;
      prev = pt;
    }
    ctx.stroke();
    if (leg === scene.leg && scene.t < 1 && prev && last) {
      plane = {x: prev.x, y: prev.y, angle: Math.atan2(prev.y - last.y, prev.x - last.x)};
    }
  }

  // Stop markers.
  const reached = finale ? STOPS.length : scene.phase + (scene.t >= 1 ? 1 : 0);
  STOPS.forEach((stop, i) => {
    if (i >= reached) return;
    const pt = project(Math.sin(stop.lat * RAD), Math.cos(stop.lat * RAD), stop.lon * RAD);
    if (!pt) return;
    const current = i === scene.phase;
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.gold;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, current ? 5 : 3.5, 0, 2 * Math.PI);
    ctx.fill();
    if (current) {
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 14, 0, 2 * Math.PI);
      ctx.stroke();
    }
  });

  // The plane, nose along the path.
  if (plane) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.moon;
    ctx.save();
    ctx.translate(plane.x, plane.y);
    ctx.rotate(plane.angle);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(3, -1.6);
    ctx.lineTo(-2, -9);
    ctx.lineTo(-5, -9);
    ctx.lineTo(-2.5, -1.6);
    ctx.lineTo(-7, -1.6);
    ctx.lineTo(-9, -4.5);
    ctx.lineTo(-10.5, -4.5);
    ctx.lineTo(-9.5, 0);
    ctx.lineTo(-10.5, 4.5);
    ctx.lineTo(-9, 4.5);
    ctx.lineTo(-7, 1.6);
    ctx.lineTo(-2.5, 1.6);
    ctx.lineTo(-5, 9);
    ctx.lineTo(-2, 9);
    ctx.lineTo(3, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export default function WorldStory(): ReactNode {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palette = useRef<Palette | null>(null);
  const progress = useRef(0);
  const [phase, setPhase] = useState(0);

  const render = useCallback((p: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!palette.current) {
      const css = getComputedStyle(canvas);
      const v = (name: string) => css.getPropertyValue(name).trim();
      palette.current = {gold: v('--mt-gold'), star: v('--mt-star'), moon: v('--mt-moon'), deep: v('--mt-deep'), abyss: v('--mt-abyss')};
    }
    draw(canvas, palette.current, p);
  }, []);

  const onProgress = useCallback(
    (p: number) => {
      progress.current = p;
      setPhase(sceneAt(p).phase);
      render(p);
    },
    [render],
  );
  useScrollProgress(sectionRef, 'through', onProgress);

  // First paint, repaint on resize, and the still frame under reduced motion.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) progress.current = 0.97;
    const paint = () => render(progress.current);
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [render]);

  return (
    <section ref={sectionRef} className={styles.world} id="world" aria-labelledby="world-title">
      <div className={styles.stage}>
        <div className={styles.copy}>
          <header>
            <p className={styles.eyebrow}>Wherever you pray</p>
            <Heading as="h2" id="world-title" className={styles.title}>
              Every country&apos;s own standard
            </Heading>
          </header>
          <ol className={styles.stops}>
            {STOPS.map((s, i) => (
              <li
                key={s.key}
                className={styles.stop}
                data-active={i === phase}
                aria-current={i === phase ? 'step' : undefined}>
                <p className={styles.where}>
                  {s.city}, <span>{s.country}</span>
                </p>
                <h3>{s.method}</h3>
                <dl className={styles.angles}>
                  <div>
                    <dt>Fajr</dt>
                    <dd>{s.fajr}</dd>
                  </div>
                  <div>
                    <dt>Isha</dt>
                    <dd>{s.isha}</dd>
                  </div>
                </dl>
                <p className={styles.auto}>
                  Picked automatically: <code>{s.key}</code>
                </p>
              </li>
            ))}
            <li
              className={styles.stop}
              data-active={phase === STOPS.length}
              aria-current={phase === STOPS.length ? 'step' : undefined}>
              <p className={styles.where}>
                Everywhere, <span>249 countries</span>
              </p>
              <h3>21 methods, one for every country</h3>
              <p>
                Muslimtify reads your country and applies its standard. Check it with{' '}
                <code>muslimtify method</code>, or choose another from{' '}
                <code>muslimtify method --list</code>.
              </p>
            </li>
          </ol>
        </div>
        <canvas ref={canvasRef} className={styles.globe} aria-hidden="true" />
        <ol className={styles.rail} aria-hidden="true">
          {STOPS.map((s, i) => (
            <li key={s.key} data-active={i === phase}>
              {s.country}
            </li>
          ))}
          <li data-active={phase === STOPS.length}>All</li>
        </ol>
      </div>
    </section>
  );
}
```

- [x] Step 3: Create `src/components/WorldStory/styles.module.css`:

```css
/* Eight phases (seven stops and the finale) over a sticky stage. */
.world {
  position: relative;
  height: 640vh;
  background: var(--mt-abyss);
}
.stage {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  overflow: hidden;
  max-width: var(--maxw, 1160px);
  margin: 0 auto;
  padding: 96px 24px 28px;
  display: grid;
  grid-template-columns: minmax(0, 26rem) minmax(0, 1fr);
  grid-template-rows: 1fr auto;
  gap: 24px 48px;
}
.copy {
  display: grid;
  grid-template-rows: auto 1fr;
  gap: 24px;
}
.eyebrow {
  margin: 0 0 10px;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mt-gold);
}
.title {
  font-size: var(--fs-h2, 2.4rem);
  line-height: 1.12;
  margin: 0;
}
.globe {
  align-self: center;
  justify-self: center;
  width: min(100%, calc(100svh - 200px));
  aspect-ratio: 1;
}

.stops {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
  align-self: center;
  min-height: 16rem;
}
/* A popup card per stop. */
.stop {
  position: absolute;
  inset: 0 0 auto 0;
  padding: 20px 22px;
  border-radius: 14px;
  background: var(--mt-card);
  border: 1px solid var(--mt-card-line);
  border-top: 2px solid var(--mt-gold);
  box-shadow: 0 18px 48px rgba(5, 10, 23, 0.55);
  opacity: 0;
  visibility: hidden;
  transform: translateY(14px) scale(0.98);
  transition:
    opacity 0.35s ease,
    transform 0.35s cubic-bezier(0.16, 1, 0.3, 1),
    visibility 0s linear 0.35s;
}
.stop[data-active='true'] {
  opacity: 1;
  visibility: visible;
  transform: none;
  transition:
    opacity 0.35s ease,
    transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}
.where {
  margin: 0;
  font-size: 0.82rem;
  letter-spacing: 0.04em;
  color: var(--mt-foam);
}
.where span {
  color: var(--mt-muted);
}
.stop h3 {
  font-size: 1.5rem;
  margin: 6px 0 14px;
}
.stop p {
  margin: 0;
  color: var(--mt-star);
}
.angles {
  display: flex;
  gap: 28px;
  margin: 0 0 14px;
}
.angles dt {
  font-size: 0.75rem;
  color: var(--mt-muted);
}
.angles dd {
  margin: 0;
  font-family: var(--ifm-heading-font-family);
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--mt-gold);
}
.stop .auto {
  font-size: 0.85rem;
  color: var(--mt-muted);
}
.stop code {
  background: transparent;
  border: 0;
  padding: 0;
  font-size: 0.95em;
  color: var(--mt-gold-soft);
}

.rail {
  grid-column: 1 / -1;
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  gap: 8px;
}
.rail li {
  flex: 1;
  min-width: 0;
  padding-top: 10px;
  border-top: 2px solid var(--mt-line);
  font-size: 0.78rem;
  color: var(--mt-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rail li[data-active='true'] {
  color: var(--mt-heading);
  border-top-color: var(--mt-gold);
}

@media (max-width: 860px) {
  .stage {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr auto;
    gap: 16px;
  }
  .copy {
    display: contents;
  }
  .globe {
    grid-row: 2;
    width: min(100%, 46svh);
  }
  .stops {
    grid-row: 3;
    min-height: 13rem;
  }
  .rail {
    display: none;
  }
}

/* Reduced motion: no sticky stage. Every popup reads as a list. */
@media (prefers-reduced-motion: reduce) {
  .world {
    height: auto;
  }
  .stage {
    position: relative;
    height: auto;
  }
  .stops {
    display: grid;
    gap: 16px;
    min-height: 0;
  }
  .stop {
    position: static;
    opacity: 1;
    visibility: visible;
    transform: none;
    transition: none;
  }
  .rail {
    display: none;
  }
}
```

- [x] Step 4: In `src/pages/index.tsx`, add `import WorldStory from '@site/src/components/WorldStory';` after the `DayStory` import, and in `Home` add `<WorldStory />` on the line after `<DayStory />`.

- [x] Step 5: Run `npm run typecheck`
- [x] Step 6: Run `npm run build`
- [x] Step 7: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 8: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 9: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 10: Commit: `feat: add the globe story of each country's standard`

### Task 10: One notification at a time → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 9

The user saw four notifications stacked for Fajr and asked for one at a time (spec goal 2). All four stay in the DOM in one slot. Only the latest one that has arrived is in, so each newcomer slides in while the previous one slides out to the right.

**Files:**
- Modify: `src/components/DayStory/index.tsx` (the toast `data-in` attribute)
- Modify: `src/components/DayStory/styles.module.css`
- Modify: `src/components/WorldStory/index.tsx` (Steps 10 and 11)

- [x] Step 1: In `src/components/DayStory/index.tsx`, on the toast element, change `data-in={k < arrived}` to `data-in={k === arrived - 1}`.

- [x] Step 2: In `src/components/DayStory/styles.module.css`, add `grid-area: 1 / 1;` to the base `.toast` rule (the one outside any media query), and delete the `.toast { grid-area: 1 / 1; }` rule inside `@media (max-width: 760px)`, which is now redundant.

- [x] Step 3: In `src/components/DayStory/styles.module.css`, inside the `@media (prefers-reduced-motion: reduce)` block, add:

```css
  /* One notification per prayer: the prayer time itself. */
  .toast:not(:last-child) {
    display: none;
  }
```

- [x] Step 4: Run `npm run typecheck`
- [x] Step 5: Run `npm run build`
- [x] Step 6: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 7: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 8: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`

Also in this task, two globe flaws seen in the Task 9 screenshots (spec goal 10): arcs curl outside the sphere near its edge, and the finale turns the globe to the Pacific, which is mostly ocean.

**Also modify:** `src/components/WorldStory/index.tsx`

- [x] Step 10: In `src/components/WorldStory/index.tsx`, change `if (!pt || pt.depth < -0.05) {` to `if (!pt || pt.depth < 0.1) {`, so a flight path stops just before it reaches the edge of the globe.

- [x] Step 11: In `src/components/WorldStory/index.tsx`, in `sceneAt`, change `lon + 140 * local` to `lon - 47 * local`, so the finale settles over Africa, Europe and Asia, centered near 20°E.
- [x] Step 12: Commit: `feat: one story notification at a time; fix: keep globe arcs on the sphere and center the finale`

### Task 11: Popups pop from the globe → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 10

The user wants the globe centered and the standard to pop out of the city when the plane lands (spec goal 10). When the plane has landed, the view is centered on that stop, so the stop always sits at the canvas center. Each popup is therefore anchored above the canvas center and needs no per-frame positioning. While the plane is in the air, no popup shows. Hidden popups use opacity, not visibility, so screen readers still read every stop.

**Files:**
- Modify: `src/components/WorldStory/index.tsx`
- Modify: `src/components/WorldStory/styles.module.css`

- [x] Step 1: In `src/components/WorldStory/index.tsx`, replace the line `  const [phase, setPhase] = useState(0);` with:

```tsx
  const [view, setView] = useState({phase: 0, landed: true});
  const phase = view.phase;
```

- [x] Step 2: In `src/components/WorldStory/index.tsx`, replace the line `      setPhase(sceneAt(p).phase);` with:

```tsx
      const scene = sceneAt(p);
      const landed = scene.t >= 1;
      setView((v) => (v.phase === scene.phase && v.landed === landed ? v : {phase: scene.phase, landed}));
```

- [x] Step 3: In `src/components/WorldStory/index.tsx`, replace everything from the line `  return (` to the end of the file with:

```tsx
  return (
    <section ref={sectionRef} className={styles.world} id="world" aria-labelledby="world-title">
      <div className={styles.stage}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Wherever you pray</p>
          <Heading as="h2" id="world-title" className={styles.title}>
            Every country&apos;s own standard
          </Heading>
        </header>
        <div className={styles.globeWrap}>
          <canvas ref={canvasRef} className={styles.globe} aria-hidden="true" />
          <ol className={styles.stops}>
            {STOPS.map((s, i) => (
              <li
                key={s.key}
                className={styles.stop}
                data-active={i === phase && view.landed}
                aria-current={i === phase ? 'step' : undefined}>
                <p className={styles.where}>
                  {s.city}, <span>{s.country}</span>
                </p>
                <h3>{s.method}</h3>
                <dl className={styles.angles}>
                  <div>
                    <dt>Fajr</dt>
                    <dd>{s.fajr}</dd>
                  </div>
                  <div>
                    <dt>Isha</dt>
                    <dd>{s.isha}</dd>
                  </div>
                </dl>
                <p className={styles.auto}>
                  Picked automatically: <code>{s.key}</code>
                </p>
              </li>
            ))}
            <li
              className={`${styles.stop} ${styles.finale}`}
              data-active={phase === STOPS.length}
              aria-current={phase === STOPS.length ? 'step' : undefined}>
              <p className={styles.where}>
                Everywhere, <span>249 countries</span>
              </p>
              <h3>21 methods, one for every country</h3>
              <p>
                Muslimtify reads your country and applies its standard. Check it with{' '}
                <code>muslimtify method</code>, or choose another from{' '}
                <code>muslimtify method --list</code>.
              </p>
            </li>
          </ol>
        </div>
        <ol className={styles.rail} aria-hidden="true">
          {STOPS.map((s, i) => (
            <li key={s.key} data-active={i === phase}>
              {s.country}
            </li>
          ))}
          <li data-active={phase === STOPS.length}>All</li>
        </ol>
      </div>
    </section>
  );
}
```

- [x] Step 4: Replace the whole of `src/components/WorldStory/styles.module.css` with:

```css
/* Eight phases (seven stops and the finale) over a sticky stage. */
.world {
  position: relative;
  height: 640vh;
  background: var(--mt-abyss);
}
.stage {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  overflow: hidden;
  max-width: var(--maxw, 1160px);
  margin: 0 auto;
  padding: 84px 24px 24px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  justify-items: center;
  gap: 12px;
}
.header {
  text-align: center;
}
.eyebrow {
  margin: 0 0 8px;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mt-gold);
}
.title {
  font-size: var(--fs-h2, 2.4rem);
  line-height: 1.12;
  margin: 0;
}

/* The globe fills the canvas to 80% of its width, centered. */
.globeWrap {
  position: relative;
  align-self: center;
  width: min(100%, calc(100svh - 230px));
}
.globe {
  display: block;
  width: 100%;
  aspect-ratio: 1;
}

/* Popups sit above the canvas center, where the landed stop is drawn. */
.stops {
  position: absolute;
  inset: 0;
  list-style: none;
  margin: 0;
  padding: 0;
  pointer-events: none;
}
.stop {
  position: absolute;
  left: 50%;
  bottom: calc(50% + 22px);
  width: max-content;
  max-width: min(21rem, calc(100vw - 48px));
  padding: 16px 18px;
  border-radius: 14px;
  background: var(--mt-card);
  border: 1px solid var(--mt-card-line);
  border-top: 2px solid var(--mt-gold);
  box-shadow: 0 18px 48px rgba(5, 10, 23, 0.6);
  text-align: left;
  opacity: 0;
  transform: translateX(-50%) translateY(10px) scale(0.6);
  transform-origin: 50% 100%;
  transition:
    opacity 0.18s ease,
    transform 0.2s ease;
}
/* The tail points down at the city. */
.stop::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -7px;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  background: var(--mt-card);
  border-right: 1px solid var(--mt-card-line);
  border-bottom: 1px solid var(--mt-card-line);
  transform: rotate(45deg);
}
.stop[data-active='true'] {
  opacity: 1;
  transform: translateX(-50%);
  transition:
    opacity 0.2s ease,
    transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}
/* The finale is about the whole globe, so it sits on the center with no tail. */
.finale {
  bottom: auto;
  top: 50%;
  transform: translate(-50%, -50%) scale(0.6);
  transform-origin: 50% 50%;
  text-align: center;
}
.finale::after {
  display: none;
}
.finale[data-active='true'] {
  transform: translate(-50%, -50%);
}
.where {
  margin: 0;
  font-size: 0.8rem;
  letter-spacing: 0.04em;
  color: var(--mt-foam);
}
.where span {
  color: var(--mt-muted);
}
.stop h3 {
  font-size: 1.3rem;
  margin: 4px 0 10px;
}
.stop p {
  margin: 0;
  color: var(--mt-star);
}
.angles {
  display: flex;
  gap: 24px;
  margin: 0 0 10px;
}
.angles dt {
  font-size: 0.72rem;
  color: var(--mt-muted);
}
.angles dd {
  margin: 0;
  font-family: var(--ifm-heading-font-family);
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--mt-gold);
}
.stop .auto {
  font-size: 0.82rem;
  color: var(--mt-muted);
}
.stop code {
  background: transparent;
  border: 0;
  padding: 0;
  font-size: 0.95em;
  color: var(--mt-gold-soft);
}

.rail {
  width: 100%;
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  gap: 8px;
}
.rail li {
  flex: 1;
  min-width: 0;
  padding-top: 10px;
  border-top: 2px solid var(--mt-line);
  font-size: 0.78rem;
  color: var(--mt-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rail li[data-active='true'] {
  color: var(--mt-heading);
  border-top-color: var(--mt-gold);
}

@media (max-width: 860px) {
  .globeWrap {
    width: min(100%, 62svh);
  }
  .rail {
    display: none;
  }
}

/* Reduced motion: no sticky stage. The globe holds its finale view and every popup reads as a list. */
@media (prefers-reduced-motion: reduce) {
  .world {
    height: auto;
  }
  .stage {
    position: relative;
    height: auto;
  }
  .globeWrap {
    width: 100%;
  }
  .globe {
    width: min(100%, 480px);
    margin: 0 auto;
  }
  .stops {
    position: static;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    gap: 16px;
    margin-top: 16px;
  }
  .stop,
  .finale,
  .stop[data-active='true'],
  .finale[data-active='true'] {
    position: static;
    width: auto;
    max-width: none;
    opacity: 1;
    transform: none;
    transition: none;
  }
  .stop::after {
    display: none;
  }
  .rail {
    display: none;
  }
}
```

- [x] Step 5: Run `npm run typecheck`
- [x] Step 6: Run `npm run build`
- [x] Step 7: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 8: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 9: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 10: Commit: `feat: pop each country's standard out of the globe when the plane lands`

### Task 12: Finale zooms out and lists every standard → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 11

The user wants the finale to zoom the globe out and show every standard, not one general card (spec goal 10). In the finale the globe shrinks and rises to the top of the canvas, and a wide panel below it lists all 21 methods from `docs/calculation-methods.md`, with the seven visited ones outlined in gold. The zoomed-out globe spins slowly on its own while the finale is on screen, and not under reduced motion.

**Files:**
- Modify: `src/components/WorldStory/index.tsx`
- Modify: `src/components/WorldStory/styles.module.css`

- [x] Step 1: In `src/components/WorldStory/index.tsx`, insert this block immediately before the line `// Seven stops, then the finale.`:

```tsx
// Every method Muslimtify ships, from docs/calculation-methods.md: key, organization, Fajr, Isha.
const METHODS: [string, string, string, string][] = [
  ['mwl', 'Muslim World League', '18°', '17°'],
  ['makkah', 'Umm al-Qura, Makkah', '18.5°', '90 min'],
  ['isna', 'ISNA (North America)', '15°', '15°'],
  ['egypt', 'Egyptian General Authority', '19.5°', '17.5°'],
  ['karachi', 'Univ. of Islamic Sciences, Karachi', '18°', '18°'],
  ['turkey', 'Diyanet, Turkey', '18°', '17°'],
  ['singapore', 'MUIS, Singapore', '20°', '18°'],
  ['jakim', 'JAKIM, Malaysia', '20°', '18°'],
  ['kemenag', 'Kemenag, Indonesia', '20°', '18°'],
  ['france', 'UOIF, France', '12°', '12°'],
  ['russia', 'Spiritual Administration, Russia', '16°', '15°'],
  ['dubai', 'GAIAE, Dubai', '18.2°', '18.2°'],
  ['qatar', 'Ministry of Awqaf, Qatar', '18°', '90 min'],
  ['kuwait', 'Ministry of Awqaf, Kuwait', '18°', '17.5°'],
  ['jordan', 'Ministry of Awqaf, Jordan', '18°', '18°'],
  ['gulf', 'Gulf Region (general)', '19.5°', '90 min'],
  ['tunisia', 'Ministry of Religious Affairs, Tunisia', '18°', '18°'],
  ['algeria', 'Ministry of Religious Affairs, Algeria', '18°', '17°'],
  ['morocco', 'Ministry of Habous, Morocco', '19°', '17°'],
  ['portugal', 'Comunidade Islamica de Lisboa', '18°', '77 min'],
  ['moonsighting', 'Moonsighting Committee', '18°', '18°'],
];
const VISITED = new Set(STOPS.map((s) => s.key));

```

- [x] Step 2: In `src/components/WorldStory/index.tsx`, in `draw`, replace these two lines:

```tsx
  const r = size * 0.4;
  const c = size / 2;
```

with:

```tsx
  // The finale zooms the globe out and lifts it to make room for every method.
  const zoom = finale ? smoothstep(0, 0.35, clamp01(p) * PHASES - (PHASES - 1)) : 0;
  const r = size * 0.4 * (1 - 0.45 * zoom);
  const c = size / 2;
  const cy = c - size * 0.27 * zoom;
```

- [x] Step 3: In `src/components/WorldStory/index.tsx`, in `draw`, make three replacements so the globe's vertical center is `cy`:
  - `      y: c - r * lift * (cos0 * sinLat - sin0 * cosLat * Math.cos(dl)),` becomes `      y: cy - r * lift * (cos0 * sinLat - sin0 * cosLat * Math.cos(dl)),`
  - `  const sphere = ctx.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.1, c, c, r);` becomes `  const sphere = ctx.createRadialGradient(c - r * 0.3, cy - r * 0.35, r * 0.1, c, cy, r);`
  - `  ctx.arc(c, c, r, 0, 2 * Math.PI);` becomes `  ctx.arc(c, cy, r, 0, 2 * Math.PI);`

- [x] Step 4: In `src/components/WorldStory/index.tsx`, change `progress.current = 0.97` to `progress.current = 0.88`, so the reduced-motion still frame is the full gold globe without the zoom.

- [x] Step 5: In `src/components/WorldStory/index.tsx`, replace the finale list item, from the line `            <li` that precedes `              className={`${styles.stop} ${styles.finale}`}` through its closing `            </li>`, with:

```tsx
            <li
              className={`${styles.stop} ${styles.finale}`}
              data-active={phase === STOPS.length}
              aria-current={phase === STOPS.length ? 'step' : undefined}>
              <p className={styles.where}>
                Everywhere, <span>249 countries</span>
              </p>
              <h3>21 methods, one for every country</h3>
              <ul className={styles.methods}>
                {METHODS.map(([key, org, fajr, isha]) => (
                  <li key={key} data-visited={VISITED.has(key)}>
                    <span className={styles.org}>{org}</span>
                    <code>{key}</code> <span className={styles.deg}>{fajr} / {isha}</span>
                  </li>
                ))}
              </ul>
              <p className={styles.auto}>
                Muslimtify picks yours from your country. See them all with <code>muslimtify method --list</code>.
              </p>
            </li>
```

- [x] Step 6: In `src/components/WorldStory/styles.module.css`, replace the three rules `.finale { ... }`, `.finale::after { ... }` and `.finale[data-active='true'] { ... }` that follow the comment `/* The finale is about the whole globe, so it sits on the center with no tail. */` (and the comment itself) with:

```css
/* The finale sits under the zoomed-out globe and lists every method. */
.finale {
  bottom: auto;
  top: 46%;
  width: min(60rem, calc(100vw - 48px));
  max-width: none;
  transform: translateX(-50%) translateY(16px) scale(0.92);
  transform-origin: 50% 0;
  text-align: center;
}
.finale::after {
  display: none;
}
.finale[data-active='true'] {
  transform: translateX(-50%);
}
.methods {
  list-style: none;
  margin: 4px 0 12px;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  text-align: left;
}
.methods li {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--mt-card-line);
  font-size: 0.76rem;
  line-height: 1.35;
  color: var(--mt-muted);
}
.methods li[data-visited='true'] {
  border-color: var(--mt-gold);
}
.org {
  display: block;
  color: var(--mt-heading);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.deg {
  color: var(--mt-muted);
}
```

- [x] Step 7: In `src/components/WorldStory/styles.module.css`, inside `@media (max-width: 860px)`, add:

```css
  .methods {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .org,
  .deg {
    display: none;
  }
```

- [x] Step 8: In `src/components/WorldStory/styles.module.css`, inside `@media (prefers-reduced-motion: reduce)`, add:

```css
  .finale {
    grid-column: 1 / -1;
  }
```

- [x] Step 8b: In `src/components/WorldStory/index.tsx`, make the finale globe spin on its own (user request):
  - `function draw(canvas: HTMLCanvasElement, palette: Palette, p: number): void {` becomes `function draw(canvas: HTMLCanvasElement, palette: Palette, p: number, spin = 0): void {`
  - `  const lon0 = scene.center[1] * RAD;` becomes `  const lon0 = (scene.center[1] + (finale ? spin : 0)) * RAD;`
  - after the line `  const progress = useRef(0);` add the line `  const spin = useRef(0);`
  - `    draw(canvas, palette.current, p);` becomes `    draw(canvas, palette.current, p, spin.current);`
  - after the line `  }, [render]);` (the end of the first-paint effect), add:

```tsx

  // In the finale the globe turns slowly on its own, only while it is on screen.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== STOPS.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0;
    let last = 0;
    const tick = (now: number) => {
      if (last) spin.current = (spin.current + (now - last) * 0.006) % 360;
      last = now;
      render(progress.current);
      id = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      last = 0;
      if (entry.isIntersecting) id = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    return () => {
      io.disconnect();
      cancelAnimationFrame(id);
    };
  }, [phase, render]);
```

- [x] Step 9: Run `npm run typecheck`
- [x] Step 10: Run `npm run build`
- [x] Step 11: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 12: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 13: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 14: Commit: `feat: zoom the globe out, spin it and list every standard in the finale`

### Task 13: Finale marquee, hidden rail, solid popups → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 12

Three user-facing changes (spec goal 10). The finale's grid of methods becomes one card per method in a row that slides on its own, pauses while the pointer or focus is on it, and can be dragged, swiped or scrolled. The cards are rendered twice so the loop has no seam, and the second copy is hidden from screen readers. The row advances inside the existing finale animation loop, so it only runs while the finale is on screen. The country rail at the bottom fades out in the finale. The stop popups become opaque, because `--mt-card` is 55% opaque and globe dots showed through the text.

**Files:**
- Modify: `src/components/WorldStory/index.tsx`
- Modify: `src/components/WorldStory/styles.module.css`

- [x] Step 1: In `src/components/WorldStory/index.tsx`, insert this block immediately before the line `export default function WorldStory(): ReactNode {`:

```tsx
// The marquee holds the cards twice, so one copy's width is a seamless loop.
function wrapSlide(m: HTMLElement, x: number): number {
  const loop = (m.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
  if (loop <= 0) return x;
  return ((x % loop) + loop) % loop;
}

```

- [x] Step 2: In `src/components/WorldStory/index.tsx`, after the line `  const spin = useRef(0);` add:

```tsx
  const marqueeRef = useRef<HTMLDivElement>(null);
  const slide = useRef(0);
  const held = useRef(false);
  const drag = useRef<{x: number; left: number} | null>(null);
```

- [x] Step 3: In `src/components/WorldStory/index.tsx`, replace:

```tsx
    const tick = (now: number) => {
      if (last) spin.current = (spin.current + (now - last) * 0.006) % 360;
      last = now;
      render(progress.current);
      id = requestAnimationFrame(tick);
    };
```

with:

```tsx
    const tick = (now: number) => {
      const dt = last ? now - last : 0;
      last = now;
      spin.current = (spin.current + dt * 0.006) % 360;
      render(progress.current);
      const m = marqueeRef.current;
      if (m && !held.current) {
        slide.current = wrapSlide(m, slide.current + dt * 0.04);
        m.scrollLeft = slide.current;
      }
      id = requestAnimationFrame(tick);
    };
```

- [x] Step 4: In `src/components/WorldStory/index.tsx`, replace the finale list item, from the line `            <li` directly above `              className={`${styles.stop} ${styles.finale}`}` through the `            </li>` directly above `          </ol>`, with:

```tsx
            <li
              className={`${styles.stop} ${styles.finale}`}
              data-active={phase === STOPS.length}
              aria-current={phase === STOPS.length ? 'step' : undefined}>
              <p className={styles.where}>
                Everywhere, <span>249 countries</span>
              </p>
              <h3>21 methods, one for every country</h3>
              <div
                ref={marqueeRef}
                className={styles.marquee}
                tabIndex={0}
                aria-label="Supported standards"
                onPointerEnter={() => {
                  held.current = true;
                }}
                onPointerLeave={(e) => {
                  held.current = false;
                  drag.current = null;
                  slide.current = e.currentTarget.scrollLeft;
                }}
                onFocus={() => {
                  held.current = true;
                }}
                onBlur={(e) => {
                  held.current = false;
                  slide.current = e.currentTarget.scrollLeft;
                }}
                onPointerDown={(e) => {
                  if (e.pointerType !== 'mouse') return;
                  drag.current = {x: e.clientX, left: e.currentTarget.scrollLeft};
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (drag.current) e.currentTarget.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
                }}
                onPointerUp={() => {
                  drag.current = null;
                }}
                onScroll={(e) => {
                  if (!held.current) return;
                  const m = e.currentTarget;
                  const x = wrapSlide(m, m.scrollLeft);
                  if (x === m.scrollLeft) return;
                  if (drag.current) drag.current.left += x - m.scrollLeft;
                  m.scrollLeft = x;
                }}>
                {[false, true].map((copy) => (
                  <ul key={String(copy)} className={styles.methods} aria-hidden={copy || undefined}>
                    {METHODS.map(([key, org, fajr, isha]) => (
                      <li key={key} data-visited={VISITED.has(key)}>
                        <code>{key}</code>
                        <span className={styles.org}>{org}</span>
                        <span className={styles.deg}>
                          Fajr {fajr} · Isha {isha}
                        </span>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
              <p className={styles.auto}>
                Muslimtify picks yours from your country. See them all with <code>muslimtify method --list</code>.
              </p>
            </li>
```

- [x] Step 5: In `src/components/WorldStory/index.tsx`, change `<ol className={styles.rail} aria-hidden="true">` to `<ol className={styles.rail} aria-hidden="true" data-hidden={phase === STOPS.length}>`.

- [x] Step 6: In `src/components/WorldStory/styles.module.css`, replace every occurrence of the line `  background: var(--mt-card);` with `  background: linear-gradient(var(--mt-card), var(--mt-card)), var(--mt-abyss);`

- [x] Step 7: In `src/components/WorldStory/styles.module.css`, replace everything from the line `/* The finale sits under the zoomed-out globe and lists every method. */` through the `.deg { color: var(--mt-muted); }` rule (the first `.deg` rule in the file, outside any media query) with:

```css
/* The finale sits under the zoomed-out globe: a sliding row of every method. */
.finale {
  bottom: auto;
  top: 46%;
  width: min(1112px, calc(100vw - 48px));
  max-width: none;
  padding: 0;
  background: none;
  border: 0;
  box-shadow: none;
  transform: translateX(-50%) translateY(16px);
  text-align: center;
}
.finale::after {
  display: none;
}
.finale[data-active='true'] {
  transform: translateX(-50%);
  pointer-events: auto;
}
.marquee {
  display: flex;
  overflow-x: auto;
  scrollbar-width: none;
  margin: 4px 0 12px;
  cursor: grab;
  mask-image: linear-gradient(90deg, transparent, black 6%, black 94%, transparent);
}
.marquee::-webkit-scrollbar {
  display: none;
}
.marquee:active {
  cursor: grabbing;
}
.marquee:focus-visible {
  outline: 2px solid var(--mt-gold);
  outline-offset: 4px;
}
.methods {
  list-style: none;
  margin: 0;
  padding: 0 12px 0 0;
  display: flex;
  gap: 12px;
}
.methods li {
  flex: 0 0 13.5rem;
  padding: 12px 14px;
  border-radius: 12px;
  background: linear-gradient(var(--mt-card), var(--mt-card)), var(--mt-abyss);
  border: 1px solid var(--mt-card-line);
  text-align: left;
  font-size: 0.8rem;
  line-height: 1.4;
  color: var(--mt-muted);
  user-select: none;
}
.methods li[data-visited='true'] {
  border-color: var(--mt-gold);
}
.org {
  display: block;
  margin-top: 4px;
  color: var(--mt-heading);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.deg {
  display: block;
  color: var(--mt-muted);
}
```

- [x] Step 8: In `src/components/WorldStory/styles.module.css`, immediately after the rule `.rail li[data-active='true'] { ... }`, add:

```css
.rail {
  transition: opacity 0.3s ease;
}
.rail[data-hidden='true'] {
  opacity: 0;
}
```

- [x] Step 9: In `src/components/WorldStory/styles.module.css`, inside `@media (max-width: 860px)`, replace:

```css
  .methods {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .org,
  .deg {
    display: none;
  }
```

with:

```css
  .methods li {
    flex-basis: 11rem;
  }
```

- [x] Step 10: In `src/components/WorldStory/styles.module.css`, inside `@media (prefers-reduced-motion: reduce)`, add:

```css
  .marquee {
    overflow: visible;
    mask-image: none;
  }
  .methods {
    flex-wrap: wrap;
    justify-content: center;
    padding: 0;
  }
  .methods[aria-hidden] {
    display: none;
  }
```

- [x] Step 11: Run `npm run typecheck`
- [x] Step 12: Run `npm run build`
- [x] Step 13: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 14: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 15: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 16: Commit: `feat: slide every standard in a marquee, hide the rail in the finale, make popups opaque`

### Task 14: No focus on the hidden card row → verify: `npm run typecheck` exits 0, `npm run build` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs` exits 0, `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs` exits 0, and `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs` exits 0

**Blocked by:** Task 13

Verify round 2 showed Tab focus reaching the card row at the Indonesia stop while the finale is at opacity 0 (`/tmp/claude-1000/s/893278550749/scratchpad/tabbug.mjs`). The row takes focus only in the finale (spec goal 10).

**Files:**
- Modify: `src/components/WorldStory/index.tsx`

- [x] Step 1: In `src/components/WorldStory/index.tsx`, change `                tabIndex={0}` to `                tabIndex={phase === STOPS.length ? 0 : -1}`.
- [x] Step 2: Run `npm run typecheck`
- [x] Step 3: Run `npm run build`
- [x] Step 4: Run `node /tmp/claude-1000/s/893278550749/scratchpad/check-landing.mjs`
- [x] Step 5: Run `node /tmp/claude-1000/s/893278550749/scratchpad/mobile.mjs`
- [x] Step 6: Run `node /tmp/claude-1000/s/893278550749/scratchpad/perf-check.mjs`
- [x] Step 7: Commit: `fix: keep keyboard focus off the hidden standards row`
