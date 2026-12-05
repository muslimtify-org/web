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
      'Thirty, fifteen, then five minutes ahead, the reminders arrive, as they do for every prayer. At sunset, the Adhan plays.',
  },
  {
    name: 'Isha',
    time: '19:01',
    fact: 'Twilight has faded',
    story:
      'Night falls. The daemon keeps counting quietly in the background, and tomorrow begins again.',
  },
] as const;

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
  'M-1000 292 L0 300 C 120 270 220 290 320 280 S 520 255 640 278 S 860 268 960 285 L1960 293 L1960 420 L-1000 420 Z';
const HILL_FRONT =
  'M-1000 322 L0 330 C 140 300 260 325 380 312 S 620 300 740 318 S 900 305 960 315 L1960 323 L1960 420 L-1000 420 Z';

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
    // The last notification is fully shown at 0.66 (see .toast --show), so
    // stop changing --local past 0.7 and the write is skipped.
    const local = Math.min(s.local, 0.7).toFixed(2);
    const sunAttr = sunTransform(s.hour);
    if (sky !== prev.sky) stage.style.backgroundImage = sky;
    if (night !== prev.night) stars.style.opacity = night;
    if (local !== prev.local) toasts.style.setProperty('--local', local);
    if (sunAttr !== prev.sun) sun.setAttribute('transform', sunAttr);
    last.current = {sky, night, local, sun: sunAttr};
  }, []);
  useScrollProgress(sectionRef, 'through', onProgress);

  return (
    <section ref={sectionRef} className={styles.story} id="day" aria-labelledby="day-title">
      <div ref={stageRef} className={styles.stage} data-chapter={chapter}>
        <div ref={starsRef} className={styles.stars} aria-hidden="true" />
        <svg
          className={styles.sky}
          viewBox={`0 0 ${SKY.w} ${SKY.h}`}
          preserveAspectRatio="xMidYMax meet"
          aria-hidden="true">
          <defs>
            <radialGradient id="day-sun-glow">
              <stop offset="0" style={{stopColor: 'var(--mt-gold)', stopOpacity: 0.45}} />
              <stop offset="1" style={{stopColor: 'var(--mt-gold)', stopOpacity: 0}} />
            </radialGradient>
          </defs>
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
            <circle r="64" fill="url(#day-sun-glow)" />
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
      </div>
    </section>
  );
}
