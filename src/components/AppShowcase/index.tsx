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
