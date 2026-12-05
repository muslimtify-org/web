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
 * Reports the element's scroll progress to `onProgress` once per frame. When
 * no `onProgress` is given, it writes the progress into the element's `--p`
 * CSS variable instead. It tracks the element only while it is
 * within half a viewport of the screen. Under reduced motion it does nothing,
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
    let listening = false;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = progressOf(r.top, r.height, window.innerHeight, mode);
      if (callback.current) callback.current(p);
      else el.style.setProperty('--p', p.toFixed(4));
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
    // Only track the element while it is within half a viewport of the screen.
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => (entry.isIntersecting ? start() : stop())),
      {rootMargin: '50% 0px'},
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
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
