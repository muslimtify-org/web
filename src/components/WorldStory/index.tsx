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
  note?: string; // shown for the polar stops
};

// Each country's default method comes from Muslimtify's country table
// (src/core/country.c). Angles come from docs/calculation-methods.md.
const STOPS: Stop[] = [
  {country: 'Indonesia', city: 'Jakarta', lat: -6.21, lon: 106.85, key: 'kemenag', method: 'Kemenag, Indonesia', fajr: '20°', isha: '18°'},
  {country: 'Malaysia', city: 'Kuala Lumpur', lat: 3.14, lon: 101.69, key: 'jakim', method: 'JAKIM, Malaysia', fajr: '20°', isha: '18°'},
  {country: 'Saudi Arabia', city: 'Mecca', lat: 21.42, lon: 39.83, key: 'makkah', method: 'Umm al-Qura, Makkah', fajr: '18.5°', isha: '90 min after Maghrib'},
  {country: 'United Kingdom', city: 'London', lat: 51.51, lon: -0.13, key: 'mwl', method: 'Muslim World League', fajr: '18°', isha: '17°'},
  {country: 'United States', city: 'New York', lat: 40.71, lon: -74.01, key: 'isna', method: 'ISNA (North America)', fajr: '15°', isha: '15°'},
  {country: 'Antarctica', city: 'McMurdo Station', lat: -77.85, lon: 166.67, key: 'mwl', method: 'Muslim World League', fajr: '18°', isha: '17°', note: 'Where the sun never sets or never rises, prayers are timed as at latitude 45°, the rule of the Muslim World League Fiqh Council.'},
  {country: 'Egypt', city: 'Cairo', lat: 30.04, lon: 31.24, key: 'egypt', method: 'Egyptian General Authority', fajr: '19.5°', isha: '17.5°'},
  {country: 'Pakistan', city: 'Karachi', lat: 24.86, lon: 67.0, key: 'karachi', method: 'Univ. of Islamic Sciences, Karachi', fajr: '18°', isha: '18°'},
  {country: 'Greenland', city: 'Nuuk', lat: 64.18, lon: -51.69, key: 'mwl', method: 'Muslim World League', fajr: '18°', isha: '17°', note: 'On short summer nights, when the sun never sinks far enough, Fajr and Isha follow a share of the night.'},
];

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

// One phase per stop, then the finale.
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
  // The finale settles on Africa and the Middle East, then spins from there.
  return {phase, leg: STOPS.length - 1, t: 1, center: [lat + (15 - lat) * local, lon + (20 - lon) * local] as [number, number]};
}

type Palette = {gold: string; star: string; moon: string; deep: string; abyss: string};

function draw(canvas: HTMLCanvasElement, palette: Palette, p: number, spin = 0): void {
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
  // The finale zooms the globe out and lifts it to make room for every method.
  const zoom = finale ? smoothstep(0, 0.35, clamp01(p) * PHASES - (PHASES - 1)) : 0;
  const r = size * 0.4 * (1 - 0.45 * zoom);
  const c = size / 2;
  const cy = c - size * 0.27 * zoom;
  const lat0 = scene.center[0] * RAD;
  const lon0 = (scene.center[1] + (finale ? spin : 0)) * RAD;
  const sin0 = Math.sin(lat0);
  const cos0 = Math.cos(lat0);
  // Orthographic projection. Returns null for the far side of the globe.
  const project = (sinLat: number, cosLat: number, lon: number, lift = 1) => {
    const dl = lon - lon0;
    const cosC = sin0 * sinLat + cos0 * cosLat * Math.cos(dl);
    if (cosC <= 0 && lift === 1) return null;
    return {
      x: c + r * lift * cosLat * Math.sin(dl),
      y: cy - r * lift * (cos0 * sinLat - sin0 * cosLat * Math.cos(dl)),
      depth: cosC,
    };
  };

  // Sphere.
  const sphere = ctx.createRadialGradient(c - r * 0.3, cy - r * 0.35, r * 0.1, c, cy, r);
  sphere.addColorStop(0, palette.deep);
  sphere.addColorStop(1, palette.abyss);
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(c, cy, r, 0, 2 * Math.PI);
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
      if (!pt || pt.depth < 0.1) {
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

// The marquee holds the cards twice, so one copy's width is a seamless loop.
function wrapSlide(m: HTMLElement, x: number): number {
  const loop = (m.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
  if (loop <= 0) return x;
  return ((x % loop) + loop) % loop;
}

export default function WorldStory(): ReactNode {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palette = useRef<Palette | null>(null);
  const progress = useRef(0);
  const spin = useRef(0);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const slide = useRef(0);
  const held = useRef(false);
  const drag = useRef<{x: number; left: number} | null>(null);
  const [view, setView] = useState({phase: 0, landed: true});
  const phase = view.phase;

  const render = useCallback((p: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!palette.current) {
      const css = getComputedStyle(canvas);
      const v = (name: string) => css.getPropertyValue(name).trim();
      palette.current = {gold: v('--mt-gold'), star: v('--mt-star'), moon: v('--mt-moon'), deep: v('--mt-deep'), abyss: v('--mt-abyss')};
    }
    draw(canvas, palette.current, p, spin.current);
  }, []);

  const onProgress = useCallback(
    (p: number) => {
      progress.current = p;
      const scene = sceneAt(p);
      const landed = scene.t >= 1;
      setView((v) => (v.phase === scene.phase && v.landed === landed ? v : {phase: scene.phase, landed}));
      render(p);
    },
    [render],
  );
  useScrollProgress(sectionRef, 'through', onProgress);

  // First paint, repaint on resize, and the still frame under reduced motion.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) progress.current = 0.88;
    const paint = () => render(progress.current);
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, [render]);

  // In the finale the globe turns slowly on its own, only while it is on screen.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || phase !== STOPS.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0;
    let last = 0;
    let drawn = 0;
    const tick = (now: number) => {
      const dt = last ? now - last : 0;
      last = now;
      spin.current = (spin.current + dt * 0.006) % 360;
      // The globe turns slowly, so redraw it 30 times a second. The marquee
      // below still moves on every frame.
      if (now - drawn >= 33) {
        drawn = now;
        render(progress.current);
      }
      const m = marqueeRef.current;
      if (m && !held.current) {
        slide.current = wrapSlide(m, slide.current + dt * 0.04);
        m.scrollLeft = slide.current;
      }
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
                key={s.city}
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
                {s.note && <p className={styles.note}>{s.note}</p>}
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
              <div
                ref={marqueeRef}
                className={styles.marquee}
                tabIndex={phase === STOPS.length ? 0 : -1}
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
          </ol>
        </div>
        <ol className={styles.rail} aria-hidden="true" data-hidden={phase === STOPS.length}>
          {STOPS.map((s, i) => (
            <li key={s.city} data-active={i === phase}>
              {s.country}
            </li>
          ))}
          <li data-active={phase === STOPS.length}>All</li>
        </ol>
      </div>
    </section>
  );
}
