import satori, { type SatoriOptions } from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { profile } from '../data/site';
import { axisOf, career } from './experience';
import { colors } from './palette';
import { bundles, followed, histogram, model, range, trace } from './paths';

/* Fonts are imported as data URIs rather than read off disk. `import.meta.url`
   would point at the bundled chunk inside `dist/.prerender`, not at `src`, so
   a filesystem read here breaks the moment Vite bundles this module. `?inline`
   makes the bytes part of the module graph, which is path-independent. */
import inter400 from '../assets/fonts/inter-latin-400-normal.woff?inline';
import inter500 from '../assets/fonts/inter-latin-500-normal.woff?inline';
import inter600 from '../assets/fonts/inter-latin-600-normal.woff?inline';

/**
 * Build-time Open Graph card rendering: the top of the page the link leads to,
 * blue up to the axis and with the same figure beyond it.
 *
 * Satori lays out the type. It takes a small subset of CSS (flexbox only — no
 * grid, no floats) plus real font buffers and returns SVG. The figures are SVG
 * already, so they go in underneath as they are, and resvg rasterises the whole
 * to PNG. All of it runs in the Node build: no card is ever generated at request
 * time, and there is no runtime dependency on either library.
 *
 * The `.woff` files in `src/assets/fonts` exist purely for this: Satori cannot
 * read the `woff2` files the browser gets, and these are never served.
 */

/* Satori takes an ArrayBuffer or a Node Buffer, so decode straight to Buffer. */
const decodeFont = (dataUri: string): Buffer =>
  Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1), 'base64');

const WIDTH = 1200;
const HEIGHT = 630;
const MARGIN = 64;
/** Where the blue ends on a card with a figure. */
const AXIS = 650;
/** How far down a name stands, and the zero line of the figure beside it. */
const ZERO = 338;

/* Decoded once per build rather than once per card — there is one card per
   page, and each family is ~25 kB of base64 to unpack. */
const FONTS: SatoriOptions['fonts'] = [
  { name: 'Inter', data: decodeFont(inter400), weight: 400, style: 'normal' },
  { name: 'Inter', data: decodeFont(inter500), weight: 500, style: 'normal' },
  { name: 'Inter', data: decodeFont(inter600), weight: 600, style: 'normal' },
];

export interface CardInput {
  /** The large display line. */
  title: string;
  /** What stands beside it. Without one the card is blue all over. */
  figure?: 'paths' | 'career';
  /** Small label above the title — the section this page belongs to. */
  kind?: string;
  /** One line of supporting copy under the title. */
  subtitle?: string;
  /** Labels along the bottom edge. */
  tags?: readonly string[];
}

/** A Satori element tree. Plain objects, so this file needs no JSX pragma. */
type Node = {
  type: string;
  props: Record<string, unknown> & { children?: Node | Node[] | string };
};

const el = (style: Record<string, unknown>, children?: Node | Node[] | string): Node => ({
  type: 'div',
  props: { style: { display: 'flex', ...style }, children },
});

const { onField } = colors;

function layout({ title, figure, kind, subtitle, tags = [] }: CardInput): Node {
  /* A name beside a figure fills the blue to its edge. Other titles step down a
     size as they get longer, or they would overflow the card. */
  const size = figure
    ? 110
    : title.length > 74
      ? 62
      : title.length > 46
        ? 74
        : title.length > 24
          ? 92
          : 112;

  return el(
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      padding: `${MARGIN - 8}px ${MARGIN}px`,
      fontFamily: 'Inter',
      color: onField.fg,
    },
    [
      /* — The site's own header: its mark, and whose site it is — */
      el({ alignItems: 'center' }, [
        el(
          {
            alignItems: 'center',
            justifyContent: 'center',
            width: 56,
            height: 56,
            borderRadius: 6,
            backgroundColor: '#fff',
            fontSize: 22,
            fontWeight: 600,
            letterSpacing: '-0.01em',
            color: colors.light.field,
          },
          profile.name
            .split(' ')
            .map((part) => part[0])
            .join(''),
        ),
        el({ flexDirection: 'column', marginLeft: 16 }, [
          el({ fontSize: 24, fontWeight: 600, letterSpacing: '-0.018em' }, profile.name),
          el({ marginTop: 1, fontSize: 19, color: onField.soft }, profile.affiliation),
        ]),
      ]),

      /* — The page's: down to the zero line, and what stands under it — */
      el(
        {
          position: 'absolute',
          left: MARGIN,
          bottom: figure ? HEIGHT - ZERO : 210,
          width: figure ? AXIS - MARGIN : 1010,
          flexDirection: 'column',
        },
        [
          ...(kind ? [el({ marginBottom: 14, fontSize: 23, color: onField.soft }, kind)] : []),
          el(
            {
              /* The stem of the first letter in line with the text around it,
                 and the letters down on the line: what is left of the line box
                 below the baseline, in Inter. */
              marginLeft: size * -0.05,
              marginBottom: size * -0.137,
              fontSize: size,
              fontWeight: 600,
              lineHeight: 1,
              letterSpacing: '-0.052em',
              whiteSpace: figure ? 'nowrap' : 'normal',
            },
            title,
          ),
        ],
      ),
      el(
        {
          position: 'absolute',
          left: MARGIN,
          top: figure ? ZERO + 34 : HEIGHT - 176,
          width: figure ? AXIS - MARGIN - 56 : 860,
          flexDirection: 'column',
        },
        [
          ...(subtitle
            ? [
                el(
                  {
                    fontSize: 22,
                    lineHeight: 1.5,
                    color: onField.soft,
                    // Satori only clamps a block, not a flex box.
                    display: 'block',
                    lineClamp: figure ? 5 : 2,
                  },
                  subtitle,
                ),
              ]
            : []),
          ...(tags.length && !figure
            ? [el({ marginTop: 22, fontSize: 20, fontWeight: 500 }, tags.slice(0, 3).join('  /  '))]
            : []),
        ],
      ),
    ],
  );
}

const { bg, ink, mark, fg, field } = colors.light;

/** The home page's figure, on the zero line that the name stands on. */
function paths(): string {
  const right = WIDTH - MARGIN - 70;
  const top = 84;
  const across = (right - AXIS) / model.days;
  /* Tenths of a percent to pixels, from the line up to the top of the plot. */
  const up = (ZERO - top) / (range.top * 10);
  const y = (percent: number) => ZERO - percent * 10 * up;
  const end = y((followed.at(-1) ?? 0) / 10);
  const place = `transform="translate(${AXIS} ${ZERO}) scale(${across} ${up})" vector-effect="non-scaling-stroke"`;

  const levels = [60, 40, 20, -20, -40].map(
    (r) => `<path stroke="${fg}" stroke-opacity=".13" d="M${AXIS} ${y(r)}H${right}"/>`,
  );
  const lines = bundles(64, 8, 41).map(
    (d) => `<path stroke="${ink}" stroke-opacity=".36" stroke-width="1.1" ${place} d="${d}"/>`,
  );
  const spread = histogram(20000, 7).map(
    ({ from, to, share }) =>
      `<path fill="${ink}" fill-opacity=".36" d="M${right + 9} ${y(to) + 0.8}h${share * 60}V${y(from) - 0.8}h${share * -60}z"/>`,
  );

  return [
    `<path stroke="#fff" stroke-opacity=".5" d="M0 ${ZERO}H${AXIS}"/>`,
    `<path stroke="${fg}" stroke-opacity=".42" d="M${AXIS} ${ZERO}H${right}"/>`,
    ...levels,
    ...lines,
    `<path stroke="${bg}" stroke-opacity=".7" stroke-width="7" ${place} d="${trace(followed)}"/>`,
    `<path stroke="${mark}" stroke-width="3" ${place} d="${trace(followed)}"/>`,
    ...spread,
    `<g stroke="${mark}" stroke-width="16" stroke-linecap="round"><path d="M${AXIS} ${ZERO}h0"/><path stroke="${bg}" stroke-width="20" d="M${right} ${end}h0"/><path stroke-width="14" d="M${right} ${end}h0"/></g>`,
  ].join('');
}

/** The resume's: everything on it that has dates, against time. */
function timeline(): string {
  const { years, today, place } = axisOf(career);
  const left = AXIS + 48;
  const right = WIDTH - MARGIN;
  const top = 84;
  const row = (HEIGHT - 2 * top) / career.length;
  const x = (percent: string) => left + (parseFloat(percent) / 100) * (right - left);

  return [
    ...years.map(
      ({ left: at }) =>
        `<path stroke="${fg}" stroke-opacity=".13" d="M${x(at)} ${top - 24}V${HEIGHT - top + 24}"/>`,
    ),
    ...career.map((item, i) => {
      const [from, to] = (place(item).style.match(/[\d.]+%/g) ?? []).map(x);
      const isStudy = item.kind === 'education';
      const thick = isStudy ? 30 : 14;
      return `<path fill="${ink}" fill-opacity="${isStudy ? 0.16 : 1}" d="M${from} ${top + (i + 0.5) * row - thick / 2}H${to}v${thick}H${from}z"/>`;
    }),
    `<path stroke="${mark}" stroke-width="3" d="M${x(today)} ${top - 24}V${HEIGHT - top + 24}"/>`,
  ].join('');
}

/** Without a figure the title still stands on a line, and the line on a point. */
function line(): string {
  const y = HEIGHT - 210;
  return `<path stroke="#fff" stroke-opacity=".5" d="M0 ${y}H${WIDTH - MARGIN}"/><path stroke="${onField.mark}" stroke-width="16" stroke-linecap="round" d="M${WIDTH - MARGIN} ${y}h0"/>`;
}

export async function renderCard(input: CardInput): Promise<Uint8Array<ArrayBuffer>> {
  const type = await satori(layout(input) as never, {
    width: WIDTH,
    height: HEIGHT,
    fonts: FONTS,
  });

  const artwork = [
    `<path fill="${bg}" d="M0 0h${WIDTH}v${HEIGHT}H0z"/>`,
    `<path fill="${field}" d="M0 0h${input.figure ? AXIS : WIDTH}v${HEIGHT}H0z"/>`,
    `<g fill="none" stroke-linejoin="round">`,
    input.figure === 'paths' ? paths() : input.figure === 'career' ? timeline() : line(),
    '</g>',
  ].join('');
  const svg = type.replace(/^<svg[^>]*>/, (tag) => tag + artwork);

  const png = new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng();

  /* Copied out of the Buffer rather than handed over directly. Node allocates
     small Buffers from a shared pool, so the underlying ArrayBuffer can be
     larger than the PNG and shared with unrelated data — not something to pass
     to a web API. The copy also gives the exact type `Blob` wants. */
  const bytes = new Uint8Array(png.byteLength);
  bytes.set(png);
  return bytes;
}
