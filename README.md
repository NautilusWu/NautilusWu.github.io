# nautiluswu.github.io

A static personal / academic site built with [Astro](https://astro.build). **No framework
runtime ships to the browser** — every page is HTML, shared styles, and a handful of small
vanilla TypeScript modules.

## Quick start

```bash
npm install
npx astro dev --background   # http://localhost:4321
npx astro dev stop           # stop it again

npm run verify               # format check + type check + build
npm run build                # static output in dist/
```

## Editing the content

The site has three pages: **Home** (the overview — who you are, recent experience, what
you work on, interests), **Writing** (a personal blog), and **Resume** (education, every
professional, teaching, and leadership role in full, honours, and tools). `/experience`
redirects to `/resume`.

**All content lives in [`src/data/site.ts`](src/data/site.ts).** Pages read from these
typed exports; only section headings are written in the pages themselves.

| Export             | Used by                                                       |
| ------------------ | ------------------------------------------------------------- |
| `profile`          | home hero and bio, page titles, SEO description, Resume       |
| `contact`          | mail links                                                    |
| `socials`          | footer, JSON-LD                                               |
| `nav`              | top bar, mobile menu, footer                                  |
| `pages`            | Resume and Writing headers, and their link-preview cards      |
| `focus`            | "Three ways I think" on the home page                         |
| `experience`       | Resume, the home page's recent roles                          |
| `experienceGroups` | the role sections of Resume, in order                         |
| `education`        | Resume (with school seals), the home page's affiliation strip |
| `skills`           | "Methods and tools" on Resume                                 |
| `awards`           | Resume                                                        |
| `interests`        | "Away from the keyboard" on the home page                     |
| `now`              | the dated "Now" card on the home page                         |

**Adding a role:** add an object to `experience` with `kind` (`professional`, `teaching`,
or `leadership`), `role`, `org`, `location`, `start` and `end` as `YYYY-MM` (leave `end`
empty for a current role), and `bullets`. Order in the file does not matter; every page
sorts newest first and formats the dates.

**Writing a post:** add a `.md` or `.mdx` file to
[`src/content/writing/`](src/content/writing/). Its file name becomes the URL. The
frontmatter is validated by Zod in [`src/content.config.ts`](src/content.config.ts):

```mdx
---
title: A title of up to 90 characters
description: One or two sentences for the post list, link previews, and RSS.
pubDate: 2026-10-15
tags: ['Family education']
---

Write freely here.
```

The Writing page, the home page, the RSS feed, the sitemap, and the link-preview card all
pick it up automatically. Tag posts with the topics listed in `pages.writing.topics`, and
set `draft: true` to hide a post without deleting it.

For a picture, put the file next to the post and write `![What it shows](./photo.jpg)`. It
can come straight from a phone: the build makes WebP copies in several widths, and each
visitor's browser downloads the one that fits.

### Before you publish

1. `contact.email` and the `socials[].href` handles in `src/data/site.ts`.
2. `site` in [`astro.config.mjs`](astro.config.mjs) — it drives canonical URLs, the
   sitemap, the RSS feed, and Open Graph image URLs.
3. `education[].gpa` — fill it in or leave it empty to omit the line.

## Structure

```
src/
  data/site.ts              all site content, typed
  content/writing/*.mdx     blog posts (Zod-validated frontmatter)
  content.config.ts         collection schema
  layouts/BaseLayout.astro  document shell
  components/               BaseHead, Header, Footer, Band, PageHeader, Section, Entry, …
    Fan.astro               home's figure: a year of simulated prices
    Career.astro            Resume's figure: every role and degree on one time axis
    Gap.astro               the 404's figure: a path that stops
    figures/                the six small ones: one for each focus and each interest
  scripts/                  one small client module per interaction
  lib/                      build-time helpers (experience sorting, OG cards, SEO, dates)
    paths.ts                the price model: paths, quantiles, how the ends are spread
    figures.ts              what the six small figures draw
    palette.ts              the colours of tokens.css, for share cards and browser bars
  pages/
    index, resume, 404
    writing/                index + [...slug]
    og/[...route].png.ts    build-time Open Graph cards
    rss.xml.ts, robots.txt.ts, manifest.webmanifest.ts
  styles/
    global.css              entry point; imports the styles below
    fonts.css               system stand-ins, shown until the web fonts arrive
    tokens.css              custom properties only: colours, type, spacing
    base.css                element defaults, page ground
    layout.css              shell, how a page opens, sections and their headings
    figures.css             everything that is plotted
    components.css          shared UI pieces, the timeline included
    prose.css               article typography, TOC
    portfolio.css           home-only pieces: hero, about + Now, focus, interests, contact
    resume.css              resume-only pieces: schools, honours, toolkit
    motion.css              page opening, scroll reveals, page and theme changes
    print.css               printed pages
```

## The design

**A claim, and the evidence for it.** A page opens split at one vertical line. To its left, white
on blue, is who or what the page is about; to its right, in blue ink on white, what there is to
show for it: simulated price paths on Home, every role and degree on a time axis on Resume, the
posts themselves on Writing. The line is `--axis` in `styles/tokens.css`, and it goes on down the
page: wherever a section has two columns, the second one starts there. An article has nothing to
plot, so it opens in blue from edge to edge.

**Two inks.** Blue is ground, type, and data. Gold is for one thing at a time: what a figure is
about, where you are on the site, and the full stop a title ends on. Both universities on the
resume have those two colours. To recolour the site, change `--field`, `--ink`, and `--mark` (and their dark values) in
`tokens.css`. The share cards, the browser bar, and the web manifest follow, because
`lib/palette.ts` reads them out of the stylesheet; `public/favicon.svg`, `favicon.ico`, and
`rss.xsl` have copies of their own.

**The name is the starting price.** On Home the name stands on the zero line of the figure next to
it, and its full stop is day 0. From there run 64 paths of geometric Brownian motion, the model
underneath Black–Scholes; one of them is followed in gold; and the bars at the end count where
20,000 of them finish. The numbers are made up (`model` in `lib/paths.ts`), and the figure says
"simulated" so that nobody takes them for returns.

**Figures that can be read.** The six small ones are computed too, in `lib/figures.ts`, not drawn
to look the part:

| Beside       | Figure                                                                        |
| ------------ | ----------------------------------------------------------------------------- |
| AI & ML      | a signal, and the same signal quantized to three bits                         |
| Data science | walk-forward validation: train on the past, test on what follows, move on     |
| Full stack   | one request from the browser to the database and back                         |
| Basketball   | free throws that score, with the angle that needs the least speed             |
| Philosophy   | bounded confidence: a crowd settling into camps, and one who does not move    |
| Cooking      | a parameter sweep in parallel coordinates, with ingredients as the parameters |

They are matched by position in `focus`, and by `icon` in `interests`, at the top of
`pages/index.astro`. An entry without a figure simply has none. Their labels are hidden from
screen readers, since the text beside them says what there is to say.

## Engineering notes

**Fonts.** Inter sets the interface and everything on Home and Resume, in the cut with an optical
size, which gives headings finer and tighter letters by itself. JetBrains Mono handles the small
numbers and code. `facesOf()` in `astro.config.mjs` reads the faces out of the installed
`@fontsource-variable` packages and hands them to Astro's font pipeline as local files, so neither
a visitor nor the build ever contacts a font CDN. Writing is set in a book face the reader's
system already has, its italic included (`--face-serif`), which costs no download. The build-time
social cards use static `.woff` copies of Inter from `src/assets/fonts`, because Satori cannot
read `woff2`. Every subset is declared behind its own `unicode-range`, so a page downloads only the
files its text uses. `lib/fonts.ts` preloads the Latin face of Inter and nothing else; a bare
`<Font preload>` would preload every subset.

**While fonts load.** The page is set in system fonts scaled to the same width, so nothing
moves when the real ones arrive. `styles/fonts.css` has them, measured by hand, and says why
Astro's own (`optimizedFallbacks`) are off. For the same reason text widths are in `em`, never
`ch` — a `ch` depends on the font that happens to be showing.

**Client JavaScript.** One module per concern in `src/scripts/`, all bound through
`onReady()`, which binds each module once per page — as soon as the DOM is ready on a cold
load, and on `astro:after-swap` after a navigation, before the new page is first drawn — and
tears it down before the next swap.
The only blocking script on the page is the inline theme resolver in `BaseHead` — it has to
be blocking, because the alternative is one frame of the wrong theme.

**Progressive enhancement.** Every page is complete as delivered. `scripts/reveal.ts` hides
only what is still below the fold, and only once it is running to bring it back, so nothing is
ever left stranded at `opacity: 0`. On a phone the inline script in `BaseHead` puts `.js` on
`<html>`, which swaps the row of links for the menu button before the first paint; without
scripts, or if one fails to load, the links are simply there.

**Overlays.** The mobile menu is a real `<dialog>` opened with `showModal()` — that buys
the top layer, a focus trap, Escape-to-close, an inert page behind, and `::backdrop`, none
of which is worth hand-rolling. Two traps to know about if you touch it: `display` must be
declared only on the `[open]` rule (an author `display` on the base selector beats the UA's
`dialog:not([open]) { display: none }`, leaving an invisible full-viewport element that
swallows every click on the page), and the `close` event is not reliably delivered, so the
scroll lock is released on the code path this site controls rather than from that event.

**Navigation.** `scripts/navigation-watchdog.ts` guards the view-transition router. A
transition that never reaches its update callback leaves the page permanently frozen with
input dead and no error logged, and Astro has no timeout of its own; this falls back to a
full page load instead.

**Social cards.** Every page and post gets its own Open Graph image: the top of the page the
link leads to, with its figure if it has one. Satori lays out the type during the build, the figure
goes in underneath as SVG, and resvg rasterises the two together. `BaseHead` derives the image URL
from the page's own pathname, so the two ends stay in sync by construction.

**Markdown.** Posts use Astro's native Sätteri pipeline. `scripts/prose.ts` adds heading
permalinks after Astro has assigned IDs, wraps wide tables, and provides code-copy buttons
with accessible status messages and a selection fallback. Shiki emits both light and dark
palettes as custom properties, so code highlighting is correct on first paint. Code and
tables too wide for the column scroll inside their own box, with a shadow on whichever side
has more.

**One structure across pages.** Every page opens with `Band.astro` — the home hero is a taller
version of what `PageHeader.astro` gives the others — passed to `BaseLayout`'s `hero` slot so
that it runs edge to edge. What goes into its `plot` slot stands beyond the axis; with the slot
empty the band is blue all over. Every section uses `Section.astro`: a rule, a numbered label, and
a title, above its content or beside it. Anything with the class `is-field` stands on the blue: it
re-declares the dark colour tokens (see `tokens.css`), so buttons, tags, links, and figures inside
it adapt without special cases. Theme colours live in tokens only; components never hard-code a hex
value that should change with the theme.

**The figure answers.** `scripts/fan.ts` lets a pointer, or a finger, run along the days: the
value on the axis follows, and beside the line stand the 5th, 50th, and 95th percentile for that
day, worked out from the model rather than counted from the paths on show. The button under it
runs the simulation again. It uses the same `lib/paths.ts` the build does, and without it the
figure is complete, only silent.

**Motion.** Everything that moves between pages, on arrival, and on scroll is in
`styles/motion.css`, and none of it makes the page lay itself out again. The opening is plain CSS
and starts with the first paint. Between pages the blue stretches or shrinks from one page's shape
to the next's; the whole change is kept to 340 ms, because a page does not answer clicks while it
runs. `prefers-reduced-motion` turns all of it off: every figure is then simply there, finished.

**Print.** Every page has a print stylesheet: words on white paper, with the chrome, the figures,
and the colours left out, entries kept off page breaks, long lines of code wrapped, and the
addresses of links in posts spelled out, since a printed link can't be clicked. A printed
`/resume` includes the contact email.

**No resume download.** `/resume` is a web page only; there is deliberately no PDF on the
site. Visitors request the full resume by email. Don't put a resume PDF in `public/`.

## Deploying

`npm run build` produces a fully static `dist/`, deployable to GitHub Pages, Netlify,
Vercel, Cloudflare Pages, or any static host. Set `site` in `astro.config.mjs` to the final
URL first.
