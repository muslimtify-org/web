import {useEffect, useRef, type ReactNode} from 'react';
import styles from './styles.module.css';

// A spiral galaxy of dots. The cursor acts as a small black hole that bends
// the stars around it. The galaxy turns slowly at 30 frames a second while it
// is on screen, and at the full frame rate while the pointer moves.

const ARM_STARS = 2600;
const FIELD_STARS = 1400;
const AWAKE_MS = 2500;

type Star = {
  r: number; // galaxy radius, 0 to 1, or -1 for a field star
  a: number; // angle in the galaxy plane, or x for a field star
  y: number; // y for a field star
  size: number;
  alpha: number;
  tint: 0 | 1 | 2; // star, gold, moon
};

function makeStars(): Star[] {
  const stars: Star[] = [];
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  for (let i = 0; i < ARM_STARS; i++) {
    // A bright bulge, a faint disk filling the gaps, and two spiral arms.
    const bulge = i < ARM_STARS * 0.18;
    const disk = !bulge && i < ARM_STARS * 0.45;
    const r = bulge ? Math.abs(gauss()) * 0.2 : 0.06 + Math.pow(Math.random(), 1.25) * 0.94;
    const arm = i % 2;
    const a = bulge || disk ? Math.random() * 2 * Math.PI : arm * Math.PI + r * 4.2 + gauss() * (0.75 - 0.35 * r);
    const inner = 1 - r;
    stars.push({
      r,
      a,
      y: 0,
      size: Math.random() < 0.1 ? 2 : 1.3,
      alpha: (disk ? 0.25 : 0.4) + 0.55 * Math.random() * (0.5 + 0.5 * inner),
      tint: bulge || Math.random() < inner * 0.35 ? (Math.random() < 0.5 ? 1 : 2) : 0,
    });
  }
  // Background stars in three depths, leaning to the left so the side behind
  // the text has space too. The hero scrim darkens the left, so those stars
  // start brighter.
  for (let i = 0; i < FIELD_STARS; i++) {
    const x = Math.pow(Math.random(), 1.3);
    const depth = Math.random();
    const tint = Math.random();
    stars.push({
      r: -1,
      a: x,
      y: Math.random(),
      size: depth < 0.7 ? 0.9 : depth < 0.95 ? 1.3 : 2,
      alpha: Math.min(1, (0.15 + 0.5 * Math.random()) * (x < 0.5 ? 1.7 : 1)),
      tint: tint < 0.08 ? 1 : tint < 0.16 ? 2 : 0,
    });
  }
  return stars;
}

export default function NightSky(): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const css = getComputedStyle(canvas);
    const v = (name: string) => css.getPropertyValue(name).trim();
    const tints = [v('--mt-star') || '#d7e1f4', v('--mt-gold') || '#e9c877', v('--mt-moon') || '#f5e7bf'];
    const stars = makeStars();

    let w = 0;
    let h = 0;
    let cx = 0;
    let cy = 0;
    let R = 0;
    let dim = 1; // narrow screens put the text over the galaxy, so it dims
    let time = 0; // galaxy time, advances only while frames are drawn
    // The black hole: where it is, where the pointer is, and how strong it is.
    const lens = {x: 0, y: 0, tx: 0, ty: 0, s: 0, ts: 0};
    let awakeUntil = performance.now() + AWAKE_MS * 1.6;
    let visible = true;
    let raf = 0;
    let last = 0;
    let drawn = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas!.clientWidth;
      h = canvas!.clientHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wide = w >= 900;
      cx = w * (wide ? 0.74 : 0.5);
      cy = h * (wide ? 0.42 : 0.17);
      R = Math.min(w * (wide ? 0.28 : 0.46), h * 0.55);
      dim = wide ? 1 : 0.55;
    }

    function draw() {
      ctx!.clearRect(0, 0, w, h);
      const core = ctx!.createRadialGradient(cx, cy, 0, cx, cy, R * 0.55);
      core.addColorStop(0, 'rgba(233, 200, 119, 0.22)');
      core.addColorStop(1, 'rgba(233, 200, 119, 0)');
      ctx!.globalAlpha = 1;
      ctx!.fillStyle = core;
      ctx!.fillRect(cx - R, cy - R, R * 2, R * 2);

      const tilt = -0.35;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const E = 60 * lens.s; // Einstein ring radius in px
      const E2 = E * E;
      for (let t = 0; t < 3; t++) {
        ctx!.fillStyle = tints[t];
        for (const s of stars) {
          if (s.tint !== t) continue;
          let x: number;
          let y: number;
          if (s.r < 0) {
            x = s.a * w;
            y = s.y * h;
          } else {
            // Inner stars turn faster than outer ones.
            const ang = s.a + time * (0.00005 / (s.r + 0.15));
            const gx = Math.cos(ang) * s.r * R;
            const gy = Math.sin(ang) * s.r * R * 0.5;
            x = cx + gx * ct - gy * st;
            y = cy + gx * st + gy * ct;
          }
          let alpha = s.alpha;
          if (E > 0.5) {
            // Gravitational lens: each star's image moves outward to
            // (d + sqrt(d^2 + 4E^2)) / 2 and swirls a little, so the stars
            // crowd into a bright ring around a dark centre.
            const dx = x - lens.x;
            const dy = y - lens.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < E2 * 36) {
              const d = Math.sqrt(d2) || 0.01;
              const d1 = (d + Math.sqrt(d2 + 4 * E2)) / 2;
              const swirl = (1.2 * E2) / (d2 + E2);
              const k = d1 / d;
              const c = Math.cos(swirl);
              const sn = Math.sin(swirl);
              x = lens.x + (dx * c - dy * sn) * k;
              y = lens.y + (dx * sn + dy * c) * k;
              alpha = Math.min(1, alpha * (1 + 1.6 * Math.exp(-(((d1 - E) / (0.35 * E)) ** 2))));
            }
          }
          ctx!.globalAlpha = s.r < 0 ? alpha : alpha * dim;
          ctx!.fillRect(x - s.size / 2, y - s.size / 2, s.size, s.size);
        }
      }

      if (E > 0.5) {
        // A soft gold glow around the ring, with a dark core inside it.
        const hole = ctx!.createRadialGradient(lens.x, lens.y, 0, lens.x, lens.y, E * 1.6);
        hole.addColorStop(0, 'rgba(5, 10, 23, 1)');
        hole.addColorStop(0.42, 'rgba(5, 10, 23, 0.97)');
        hole.addColorStop(0.55, 'rgba(233, 200, 119, 0.22)');
        hole.addColorStop(0.68, 'rgba(233, 200, 119, 0.06)');
        hole.addColorStop(1, 'rgba(233, 200, 119, 0)');
        ctx!.globalAlpha = lens.s;
        ctx!.fillStyle = hole;
        ctx!.fillRect(lens.x - E * 1.6, lens.y - E * 1.6, E * 3.2, E * 3.2);
      }
    }

    function frame(now: number) {
      raf = 0;
      const dt = last ? Math.min(now - last, 50) : 16;
      last = now;
      time += dt;
      const ease = 1 - Math.pow(0.82, dt / 16);
      lens.x += (lens.tx - lens.x) * ease;
      lens.y += (lens.ty - lens.y) * ease;
      lens.s += (lens.ts - lens.s) * ease * 0.5;
      const settling = Math.abs(lens.tx - lens.x) > 0.3 || Math.abs(lens.ty - lens.y) > 0.3 || Math.abs(lens.ts - lens.s) > 0.01;
      if (now < awakeUntil || settling || now - drawn >= 33) {
        drawn = now;
        draw();
      }
      if (visible) raf = requestAnimationFrame(frame);
      else last = 0;
    }

    function wake() {
      if (reduce || !visible || raf) return;
      raf = requestAnimationFrame(frame);
    }

    const host = canvas.closest('header') ?? canvas;
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      lens.tx = ((e.clientX - rect.left) * w) / rect.width;
      lens.ty = ((e.clientY - rect.top) * h) / rect.height;
      if (lens.s < 0.01) {
        lens.x = lens.tx;
        lens.y = lens.ty;
      }
      lens.ts = 1;
      awakeUntil = performance.now() + AWAKE_MS;
      wake();
    };
    const onLeave = () => {
      lens.ts = 0;
      wake();
    };
    const onResize = () => {
      resize();
      draw();
    };

    resize();
    draw();
    // Watch the canvas itself: its size can change after mount without a window
    // resize, and a stale size stretches the whole sky.
    const ro = new ResizeObserver(onResize);
    ro.observe(canvas);
    if (reduce) return () => ro.disconnect();

    host.addEventListener('pointermove', onMove as EventListener);
    host.addEventListener('pointerdown', onMove as EventListener);
    host.addEventListener('pointerleave', onLeave);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(canvas);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener('pointermove', onMove as EventListener);
      host.removeEventListener('pointerdown', onMove as EventListener);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.sky} aria-hidden="true" />;
}
