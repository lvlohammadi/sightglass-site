// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import fs from 'node:fs';
import a11yFinish from './src/integrations/a11y-finish.mjs';

// The site is served from the root of its host. On Vercel the production host comes from
// the build environment; set SITE_URL for a custom domain, SITE_BASE to serve under a path.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.SITE_URL ?? (vercelHost ? `https://${vercelHost}` : 'http://localhost:4321');
const base = process.env.SITE_BASE ?? '/';

const docsGroups = JSON.parse(fs.readFileSync(new URL('./src/data/docs-sidebar.json', import.meta.url), 'utf8'));

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // No telemetry from the build tool's dev server either.
  devToolbar: { enabled: false },
  integrations: [
    a11yFinish(),
    starlight({
      title: 'Sightglass',
      description: 'A macOS menu bar monitor that answers one question: what is using this Mac, and why.',
      logo: { src: './src/assets/glyph.svg', alt: '' },
      favicon: '/favicon.svg',
      social: [
        { icon: 'github', label: 'Sightglass on GitHub', href: 'https://github.com/lvlohammadi/sightglass' },
      ],
      customCss: ['./src/styles/tokens.css', './src/styles/starlight.css'],
      components: {
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/Empty.astro',
        Footer: './src/components/Footer.astro',
      },
      head: [
        { tag: 'meta', attrs: { name: 'color-scheme', content: 'light dark' } },
      ],
      lastUpdated: false,
      pagination: true,
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      sidebar: [
        {
          label: 'Get Sightglass',
          items: [
            { label: 'Install', link: '/install/' },
            { label: 'Download', link: '/download/' },
            { label: 'Features', link: '/features/' },
            { label: 'Benchmarks and comparison', link: '/benchmarks/' },
            { label: 'Pricing', link: '/pricing/' },
          ],
        },
        { label: 'Tutorials', items: [{ label: 'All tutorials', link: '/tutorials/' }, { autogenerate: { directory: 'tutorials' } }] },
        {
          label: 'Documentation',
          items: [
            { label: 'Overview', link: '/docs/' },
            ...docsGroups.map((g, i) => ({ label: g.label, collapsed: i > 0, items: g.items })),
          ],
        },
        {
          label: 'About this project',
          collapsed: true,
          items: [
            { label: 'Changelog', link: '/changelog/' },
            { label: 'Licence', link: '/licence/' },
            { label: 'Privacy of this site', link: '/privacy/' },
            { label: 'Security policy', link: 'https://github.com/lvlohammadi/sightglass/blob/main/SECURITY.md' },
            { label: 'Report a problem', link: 'https://github.com/lvlohammadi/sightglass/issues' },
          ],
        },
      ],
    }),
  ],
});
