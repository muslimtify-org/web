import {useRef, useState, type ReactNode} from 'react';
import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import NightSky from '@site/src/components/NightSky';
import DayStory from '@site/src/components/DayStory';
import WorldStory from '@site/src/components/WorldStory';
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
    desc: (
      <>
        Runs as a background service from startup. Its prayer times come from{' '}
        <Link className={styles.textLink} to="/docs/category/libmuslim">
          libmuslim
        </Link>
        , a C library you can also use from Rust, Dart and Kotlin.
      </>
    ),
  },
];

const WAYS = [
  {
    title: 'Join the Discord',
    desc: 'Ask a question, report something odd or share an idea.',
    to: 'https://discord.gg/tpNZBXmKpd',
  },
  {
    title: 'Contribute',
    desc: 'Write C, test on a new distro or translate. The contributing guide explains how.',
    to: 'https://github.com/muslimtify-org/muslimtify/blob/main/CONTRIBUTING.md',
  },
  {
    title: 'Sponsor on GitHub',
    desc: 'Fund the time that goes into development.',
    to: 'https://github.com/sponsors/rizukirr',
  },
];

type OsKey = 'arch' | 'fedora' | 'debian' | 'windows';
type Step = {label: string; command: string};

const REGISTER: Step = {
  label: 'Register the background service',
  command: 'muslimtify daemon install',
};
const CHECK: Step = {label: "Check today's prayer times", command: 'muslimtify show'};

const INSTALL: Record<OsKey, {label: string; prompt: string; steps: Step[]}> = {
  arch: {
    label: 'Arch',
    prompt: '$',
    steps: [{label: 'Install from the AUR', command: 'yay -S muslimtify'}, REGISTER, CHECK],
  },
  fedora: {
    label: 'Fedora',
    prompt: '$',
    steps: [
      {label: 'Enable the COPR repository', command: 'sudo dnf copr enable rizukirr/muslimtify'},
      {label: 'Install the package', command: 'sudo dnf install muslimtify'},
      REGISTER,
      CHECK,
    ],
  },
  debian: {
    label: 'Debian / Ubuntu',
    prompt: '$',
    steps: [
      {label: 'Add the PPA', command: 'sudo add-apt-repository ppa:rizukirr/muslimtify'},
      {label: 'Install the package', command: 'sudo apt update && sudo apt install muslimtify'},
      REGISTER,
      CHECK,
    ],
  },
  windows: {
    label: 'Windows',
    prompt: '>',
    steps: [{label: 'Install with winget', command: 'winget install muslimtify'}, REGISTER, CHECK],
  },
};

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
          <Heading as="h1" className={styles.heroTitle}>
            <span className={styles.eyebrow}>Muslimtify · Prayer times for Windows and Linux</span>{' '}
            Keep your bearings.{' '}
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
            <Link className={styles.btnGhost} to="/docs/">
              Read docs
            </Link>
            <Link className={styles.btnGhost} to="/docs/category/libmuslim">
              Integrate with your app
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

function Command({prompt, command}: {prompt: string; command: string}) {
  const [copied, setCopied] = useState(false);

  const onCopy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(command).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div className={styles.command}>
      <span className={styles.prompt}>{prompt}</span>
      <code>{command}</code>
      <button
        type="button"
        className={styles.copyBtn}
        onClick={onCopy}
        aria-label={`Copy command: ${command}`}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

function Install() {
  const [os, setOs] = useState<OsKey>('arch');
  const {prompt, steps} = INSTALL[os];

  return (
    <section className={styles.sectionAlt} id="install">
      <div className={styles.wrap}>
        <Reveal>
        <div className={styles.installGrid}>
          <div className={styles.sectionHead} style={{marginBottom: 0}}>
            <Heading as="h2">Install from your package manager</Heading>
            <p>
              Muslimtify picks your location and calculation method automatically. You
              can change either at any time.
            </p>
            <p>
              Prebuilt binaries, the Windows installer and source builds are in the{' '}
              <Link className={styles.textLink} to="/docs/#installation">
                installation guide
              </Link>
              .
            </p>
          </div>
          <div>
            <div className={styles.tabs} role="tablist" aria-label="Operating system">
              {(Object.keys(INSTALL) as OsKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={os === key}
                  className={os === key ? `${styles.tab} ${styles.tabActive}` : styles.tab}
                  onClick={() => setOs(key)}>
                  {INSTALL[key].label}
                </button>
              ))}
            </div>
            <div role="tabpanel">
            <ol className={styles.steps}>
              {steps.map((step) => (
                <li key={`${os}-${step.command}`}>
                  <div>
                    <p>{step.label}</p>
                    <Command prompt={prompt} command={step.command} />
                  </div>
                </li>
              ))}
            </ol>
            </div>
          </div>
        </div>
        </Reveal>
      </div>
    </section>
  );
}

function Community() {
  return (
    <section className={styles.community} id="community">
      <div className={styles.wrap}>
        <Reveal>
        <div className={styles.installGrid}>
          <div className={styles.sectionHead} style={{marginBottom: 0}}>
            <Heading as="h2">Built in the open, by and for the ummah</Heading>
            <p>
              Muslimtify is free software under the GPLv3 license. Everything from the
              prayer-time math to this website is public and open to changes.
            </p>
          </div>
          <ul className={styles.ways}>
            {WAYS.map((way) => (
              <li key={way.title}>
                <Link to={way.to}>
                  <strong>{way.title}</strong>
                  <span>{way.desc}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        </Reveal>
      </div>
    </section>
  );
}

const ORGANIZATION = {'@id': 'https://www.muslimtify.org/#organization'};

const DESCRIPTION =
  'Prayer times calculated on your own machine, with reminders before every Adhan. A desktop app and command line for Windows and Linux, built on libmuslim.';

const STRUCTURED_DATA = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      ...ORGANIZATION,
      name: 'Muslimtify',
      url: 'https://www.muslimtify.org/',
      logo: 'https://www.muslimtify.org/img/muslimtify.png',
      sameAs: ['https://github.com/muslimtify-org'],
    },
    {
      '@type': 'WebSite',
      '@id': 'https://www.muslimtify.org/#website',
      name: 'Muslimtify',
      alternateName: 'muslimtify.org',
      url: 'https://www.muslimtify.org/',
      publisher: ORGANIZATION,
    },
    {
      '@type': 'SoftwareApplication',
      '@id': 'https://www.muslimtify.org/#software',
      name: 'Muslimtify',
      description: DESCRIPTION,
      inLanguage: 'en',
      isAccessibleForFree: true,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Linux, Windows',
      url: 'https://www.muslimtify.org/',
      downloadUrl: 'https://github.com/muslimtify-org/muslimtify/releases/latest',
      license: 'https://www.gnu.org/licenses/gpl-3.0.html',
      offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'},
      publisher: ORGANIZATION,
      sameAs: ['https://github.com/muslimtify-org/muslimtify'],
    },
  ],
});

export default function Home(): ReactNode {
  const title = 'Muslimtify | Prayer times for Windows and Linux';
  return (
    <Layout description={DESCRIPTION}>
      <Head>
        <title>{title}</title>
        <meta property="og:title" content={title} />
        <script type="application/ld+json">{STRUCTURED_DATA}</script>
      </Head>
      <main className={styles.landing}>
        <Hero />
        <DayStory />
        <WorldStory />
        <AppShowcase />
        <Features />
        <Install />
        <Community />
      </main>
    </Layout>
  );
}
