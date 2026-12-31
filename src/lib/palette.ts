import tokens from '../styles/tokens.css?raw';

/**
 * The colours of tokens.css as plain sRGB, for the places a stylesheet does not
 * reach: the share cards, the browser's own bar, and the web manifest. They are
 * read out of the stylesheet itself, so there is no second copy to keep in step,
 * and a name that is no longer there stops the build instead of going stale.
 */

/** OKLCH to `#rrggbb`. Anything outside sRGB is clipped to its edge. */
function toHex(lightness: number, chroma: number, hue: number): string {
  const angle = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(angle);
  const b = chroma * Math.sin(angle);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
    .map((c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))
    .map((c) => Math.round(255 * Math.min(1, Math.max(0, c))))
    .map((c) => c.toString(16).padStart(2, '0'))
    .join('')
    .replace(/^/, '#');
}

/** Reads names out of the rule whose selector list begins with `selector`. */
function rule(selector: string): (name: string) => string {
  const start = tokens.indexOf(`\n${selector}`);
  const body = tokens.slice(start, tokens.indexOf('}', start));
  return (name) => {
    const found = body.match(
      new RegExp(`--${name}:\\s*oklch\\(([\\d.]+)%\\s+([\\d.]+)\\s+([\\d.]+)\\)`),
    );
    if (start < 0 || !found) throw new Error(`tokens.css has no --${name} in "${selector}"`);
    return toHex(Number(found[1]) / 100, Number(found[2]), Number(found[3]));
  };
}

/** What is asked for where. `dark` is read from the rule that lists everything
    dark, and the two that only the theme itself changes from the one after it. */
const light = rule(':root {\n  color-scheme: light');
const dark = rule(":root[data-theme='dark'],");
const darkTheme = rule(":root[data-theme='dark'] {");

export const colors = {
  light: {
    bg: light('bg'),
    fg: light('fg'),
    ink: light('ink'),
    mark: light('mark'),
    field: light('field'),
  },
  dark: { bg: dark('bg'), field: darkTheme('field') },
  /** Type on the blue. */
  onField: { fg: dark('fg'), soft: dark('fg-2'), mark: dark('mark') },
} as const;
