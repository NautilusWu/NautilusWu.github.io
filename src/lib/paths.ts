import { normal } from './random';

/**
 * Where a price might be a year from now: geometric Brownian motion, the model
 * underneath Black–Scholes and the first one anybody simulates.
 *
 *     S(t) = S₀ exp{(μ − ½σ²)t + σW(t)}
 *
 * The figure on the home page draws a few dozen of these paths and, at the far
 * end, how twenty thousand of them are spread. The parameters are made up. It is
 * a picture of a method, not of anybody's returns, and it says so.
 */
export const model = {
  /** Per year. */
  drift: 0.1,
  volatility: 0.24,
  /** Trading days in a year. */
  days: 252,
  /** One step is this many days. Finer than that cannot be seen. */
  stride: 3,
};

/** What the plot shows, in percent. */
export const range = { top: 66, bottom: -44 };

const steps = model.days / model.stride;

/** Returns along the way, in tenths of a percent, starting at 0. */
export function simulate(next: () => number, count = steps): number[] {
  const dt = 1 / count;
  const drift = (model.drift - model.volatility ** 2 / 2) * dt;
  const spread = model.volatility * Math.sqrt(dt);
  const path = [0];
  let log = 0;
  for (let i = 0; i < count; i++) {
    log += drift + spread * next();
    path.push(Math.round((Math.exp(log) - 1) * 1000));
  }
  return path;
}

/** As SVG path data: days across, tenths of a percent up. Relative, because the
    steps are small numbers and the whole thing is sent with the page. */
export function trace(path: readonly number[]): string {
  let d = 'M0 0l';
  for (let i = 1; i < path.length; i++) {
    const rise = path[i - 1] - path[i];
    d += `${i > 1 ? ' ' : ''}${model.stride}${rise < 0 ? '' : ' '}${rise}`;
  }
  return d;
}

/** Where on the plot a return is, down from its top edge. */
export const at = (percent: number): string =>
  `${(((range.top - percent) / (range.top - range.bottom)) * 100).toFixed(2)}%`;

export const signed = (percent: number, digits = 0): string => {
  const size = Math.abs(percent).toFixed(digits);
  return `${Number(size) === 0 ? '' : percent > 0 ? '+' : '−'}${size}%`;
};

/** A path that stays on the plot. */
export function sample(next: () => number): number[] {
  for (;;) {
    const path = simulate(next);
    if (Math.max(...path) < range.top * 10 && Math.min(...path) > range.bottom * 10) return path;
  }
}

/** `count` such paths, in `layers` bundles, so that where many of them run
    together the ink adds up. */
export function bundles(count: number, layers: number, seed: number): string[] {
  const next = normal(seed);
  const paths = Array.from({ length: count }, () => trace(sample(next)));
  return Array.from({ length: layers }, (_, layer) =>
    paths.filter((_, i) => i % layers === layer).join(''),
  );
}

/** The one path the figure follows. Its seed was picked by looking: this one
    loses 8% first, and takes the rest of the year to get to where it ends. */
export const followed = /* @__PURE__ */ simulate(/* @__PURE__ */ normal(55642));

/** The return that lies `z` standard deviations out on a given day. Exact, from
    the model, not counted from the few paths that are drawn. */
export function quantile(z: number, day: number): number {
  const t = day / model.days;
  const { drift, volatility } = model;
  return 100 * Math.expm1((drift - volatility ** 2 / 2) * t + volatility * Math.sqrt(t) * z);
}

/** How the ends are spread: the share of all paths in each 2% bin, 1 for the
    fullest. A path has only one end, so a dozen steps are plenty here. */
export function histogram(samples: number, seed: number, bin = 2) {
  const next = normal(seed);
  const counts = new Map<number, number>();
  for (let i = 0; i < samples; i++) {
    const at = Math.floor((simulate(next, 12).at(-1) ?? 0) / (bin * 10));
    counts.set(at, (counts.get(at) ?? 0) + 1);
  }
  const most = Math.max(...counts.values());
  return [...counts]
    .map(([at, n]) => ({ from: at * bin, to: (at + 1) * bin, share: n / most }))
    .filter(({ from, to }) => from >= range.bottom && to <= range.top)
    .sort((a, b) => a.from - b.from);
}
