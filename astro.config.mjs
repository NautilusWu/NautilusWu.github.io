// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

/**
 * The faces of an installed Fontsource package: one file for each subset, each
 * behind its own `unicode-range`, so that a browser fetches only those a page has
 * characters from. Read out of the package's stylesheet, so an update of the
 * package needs nothing done here. Basic Latin comes first: it is the one that
 * is preloaded (see `src/lib/fonts.ts`).
 *
 * @param {string} name
 * @param {string} sheet
 */
function facesOf(name, sheet) {
  const css = readFileSync(new URL(`./node_modules/${name}/${sheet}`, import.meta.url), 'utf8');
  const faces = [...css.matchAll(/\/\*\s*(\S+)\s*\*\/\s*@font-face\s*{([^}]+)}/g)].map(
    ([, subset, rule]) => {
      /** @param {RegExp} pattern */
      const read = (pattern) => rule.match(pattern)?.[1].trim() ?? '';
      const ranges = read(/unicode-range:([^;]+)/).split(',');
      return {
        isLatin: /-latin-(opsz|wght)-normal$/.test(subset),
        src: /** @type {[string]} */ ([`./node_modules/${name}/${read(/url\(\.\/([^)]+)\)/)}`]),
        weight: read(/font-weight:([^;]+)/),
        style: /** @type {const} */ ('normal'),
        unicodeRange: /** @type {[string, ...string[]]} */ (ranges.map((range) => range.trim())),
      };
    },
  );
  const variants = faces
    .sort((a, b) => Number(b.isLatin) - Number(a.isLatin))
    .map(({ isLatin, ...variant }) => variant);
  if (!faces[0]?.isLatin) throw new Error(`No basic Latin face in ${name}/${sheet}.`);
  return /** @type {[(typeof variants)[number], ...typeof variants]} */ (variants);
}

/**
 * https://astro.build/config
 *
 * Notes on the choices here:
 * - `fonts` uses Astro's built-in font pipeline with the files of the installed
 *   `@fontsource-variable` packages. They are served from this site, so a visitor
 *   never contacts a font CDN, and neither does the build. The metric-matched
 *   stand-ins shown until they load are written by hand in
 *   `src/styles/fonts.css`, which says why `optimizedFallbacks` is off.
 * - `prefetch` warms same-origin links as they enter the viewport, which makes
 *   the view transitions in `BaseLayout` feel instant.
 */
export default defineConfig({
  // GitHub Pages user site. It drives canonical URLs, sitemap.xml, the RSS
  // feed, and Open Graph image URLs — change it if the site moves to a custom domain.
  site: 'https://nautiluswu.github.io',

  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.includes('/404'),
      /* Every other URL this site emits — canonical links, the RSS feed, the
         nav — is written without a trailing slash. The sitemap defaults to the
         directory form (`/research/`), which would be the one place disagreeing
         with the canonical and is exactly what produces duplicate-URL warnings
         in Search Console. Normalise it to match. */
      serialize: (item) => ({ ...item, url: item.url.replace(/(.+)\/$/, '$1') }),
    }),
  ],

  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },

  /* Old addresses land somewhere sensible rather than breaking: Research,
     Projects, and Experience all became part of Resume, and About became a
     section of the home page. */
  redirects: {
    '/experience': '/resume',
    '/research': '/resume',
    '/projects': '/resume',
    '/about': '/#about',
    '/cv': '/resume',
    '/notes': '/writing',
  },

  build: { inlineStylesheets: 'auto' },

  image: {
    /* Lets `<Image>` turn an SVG into a bitmap (the school seals on /resume).
       "Dangerously" is about SVGs from strangers; every image here is a file
       in this repository. */
    dangerouslyProcessSVG: true,

    /* For pictures in posts. A photo goes out in several widths and the browser
       takes the one that fits, rather than every phone downloading and decoding
       all 4000 pixels of it. The widest is twice the text column. ("Full width"
       is only Astro's name for giving no other limit: how large a picture is
       shown is still up to the stylesheet.) */
    layout: 'full-width',
    breakpoints: [480, 750, 1080, 1440],
  },

  markdown: {
    /* Astro's native Sätteri pipeline, used as-is. Heading anchors used to be
       a hast plugin here; they are added in `scripts/prose.ts` instead because
       Astro assigns heading ids *after* every user plugin has run, so a plugin
       cannot read the id it needs — and anything injected into a heading at
       build time also ends up in the text Astro slugs and in the headings it
       hands to the table of contents. */
    shikiConfig: {
      // Dual themes: Shiki emits both palettes as CSS variables and
      // `global.css` swaps them with the site theme. No FOUC, no JS.
      themes: { light: 'github-light-default', dark: 'github-dark-dimmed' },
      defaultColor: 'light',
      wrap: false,
    },
  },

  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Inter',
      cssVariable: '--font-sans',
      fallbacks: [
        'Inter stand-in',
        '-apple-system',
        'BlinkMacSystemFont',
        'Segoe UI',
        'Roboto',
        'sans-serif',
      ],
      optimizedFallbacks: false,
      /* The cut with an optical size: drawn finer and set closer the larger it
         is, by itself. Headings are in the display cut, text is in the text one. */
      options: { variants: facesOf('@fontsource-variable/inter', 'opsz.css') },
    },
    {
      provider: fontProviders.local(),
      name: 'JetBrains Mono',
      cssVariable: '--font-mono',
      fallbacks: [
        'JetBrains Mono stand-in',
        'JetBrains Mono stand-in for Windows',
        'ui-monospace',
        'monospace',
      ],
      optimizedFallbacks: false,
      options: { variants: facesOf('@fontsource-variable/jetbrains-mono', 'index.css') },
    },
  ],
});
