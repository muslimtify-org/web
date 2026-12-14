import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import {attachSeries} from './src/blogSeries';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
  title: 'Muslimtify',
  tagline:
    'A daily prayer notification daemon for Muslims on Windows and Linux, supporting 21 global standard calculation methods, all madzhab, all country.',
  favicon: 'img/favicon.ico?v=2',

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
  },

  // Set the production url of your site here
  url: 'https://www.muslimtify.org',
  // Set the /<baseUrl>/ pathname under which your site is served
  baseUrl: '/',

  // GitHub pages deployment config.
  organizationName: 'muslimtify-org',
  projectName: 'web',

  onBrokenLinks: 'throw',
  // The landing page uses section-id anchors (e.g. #install) for in-page
  // scrolling; those are not heading ids, so don't fail the build on them.
  onBrokenAnchors: 'ignore',

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  plugins: ['vercel-analytics'],

  headTags: [
    {
      tagName: 'script',
      attributes: {
        type: 'application/ld+json',
      },
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            name: 'Muslimtify',
            alternateName: 'muslimtify.org',
            url: 'https://www.muslimtify.org/',
          },
          {
            '@type': 'SoftwareApplication',
            name: 'Muslimtify',
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Linux, Windows',
            url: 'https://www.muslimtify.org/',
            downloadUrl: 'https://github.com/muslimtify-org/muslimtify/releases/latest',
            license: 'https://www.gnu.org/licenses/gpl-3.0.html',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
            sameAs: [
              'https://github.com/muslimtify-org/muslimtify',
              'https://github.com/muslimtify-org',
            ],
          },
        ],
      }),
    },
  ],

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/muslimtify-org/web/tree/main/',
          // Keep internal design specs out of the published docs sidebar.
          exclude: ['**/specs/**'],
        },
        blog: {
          showReadingTime: true,
          // The list page searches the posts it holds, so keep them on one page.
          postsPerPage: 'ALL',
          blogSidebarCount: 0,
          processBlogPosts: attachSeries,
          feedOptions: {
            type: ['rss', 'atom'],
            xslt: true,
          },
          editUrl: 'https://github.com/muslimtify-org/web/tree/main/',
          onInlineTags: 'warn',
          onInlineAuthors: 'warn',
          onUntruncatedBlogPosts: 'warn',
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/social-card.jpg',
    // Injected into every page's <head>. Algolia's crawler reads this tag to
    // verify domain ownership for the DocSearch program.
    metadata: [
      {name: 'algolia-site-verification', content: '47740D008E2E0F0D'},
      {property: 'og:site_name', content: 'Muslimtify'},
    ],
    colorMode: {
      defaultMode: 'dark',
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: 'Muslimtify',
      logo: {
        alt: 'Muslimtify Logo',
        src: 'img/muslimtify-navbar.png',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'tutorialSidebar',
          position: 'left',
          label: 'Docs',
        },
        {to: '/blog', label: 'Blog', position: 'left'},
        {
          href: 'https://discord.gg/tpNZBXmKpd',
          label: 'Community',
          position: 'left',
        },
        {
          href: 'https://github.com/rizukirr/muslimtify',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {label: 'Docs', to: '/docs/'},
        {label: 'Blog', to: '/blog'},
        {label: 'Discord', href: 'https://discord.gg/tpNZBXmKpd'},
        {
          label: 'Contribute',
          href: 'https://github.com/rizukirr/muslimtify/blob/main/CONTRIBUTING.md',
        },
        {label: 'Sponsor', href: 'https://github.com/sponsors/rizukirr'},
        {label: 'GitHub', href: 'https://github.com/rizukirr/muslimtify'},
        {label: 'Issues', href: 'https://github.com/rizukirr/muslimtify/issues'},
        {label: 'libmuslim', href: 'https://github.com/rizukirr/libmuslim'},
        {label: 'Privacy', to: '/docs/privacy'},
      ],
      copyright: `Copyright © ${new Date().getFullYear()} Muslimtify. GPLv3 License.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      // prism-react-renderer bundles a fixed language set that already covers
      // c, rust, json, yaml and css. Anything else has to be requested here or
      // its code blocks render as plain text. bash is the most used language
      // on the site and was silently unhighlighted until this was added.
      additionalLanguages: ['bash', 'dart', 'powershell'],
    },
    // Search is provided by the Algolia Experiences embed, wired up in
    // src/theme/SearchBar.tsx (which renders the #autocomplete container and
    // loads the Experiences library). No `algolia` themeConfig block is used —
    // that would activate the classic DocSearch theme and conflict.
  } satisfies Preset.ThemeConfig,
};

export default config;
