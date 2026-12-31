import { uniform } from './random';

/**
 * What the small figures draw. Each is worked out from the thing it stands for,
 * not sketched to look like it, so any of them can be read by somebody who knows
 * the subject.
 */

export type Point = readonly [number, number];

const round = (n: number) => Math.round(n * 10) / 10;

export const polyline = (points: readonly Point[]): string =>
  `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}`;

/** From stop to stop, level at each: how something moves between two readings. */
const flow = (points: readonly Point[]): string =>
  points
    .map(([x, y], i) => {
      if (i === 0) return `M${round(x)} ${round(y)}`;
      const [x0, y0] = points[i - 1];
      const mid = round((x0 + x) / 2);
      return `C${mid} ${round(y0)} ${mid} ${round(y)} ${round(x)} ${round(y)}`;
    })
    .join('');

/**
 * Three-bit quantization: a signal, and the nearest of eight levels to it at
 * every sample.
 */
export function quantize(width: number, height: number, samples = 30) {
  const bits = 3;
  const levels = 2 ** bits;
  const signal = (t: number) =>
    0.5 +
    0.3 * Math.sin(2 * Math.PI * (1.05 * t + 0.02)) +
    0.17 * Math.sin(2 * Math.PI * (2.6 * t + 0.4));

  const y = (value: number) => height - value * height;
  const level = (value: number) =>
    Math.min(levels - 1, Math.max(0, Math.round(value * (levels - 1))));

  const curve: Point[] = Array.from({ length: 121 }, (_, i) => [
    (i / 120) * width,
    y(signal(i / 120)),
  ]);

  const cell = width / samples;
  let steps = '';
  for (let i = 0; i < samples; i++) {
    const held = level(signal((i + 0.5) / samples)) / (levels - 1);
    steps += `${i ? 'V' : 'M0 '}${round(y(held))}H${round((i + 1) * cell)}`;
  }

  return {
    curve: polyline(curve),
    steps,
    levels: Array.from({ length: levels }, (_, code) => ({
      y: y(code / (levels - 1)),
      code: code.toString(2).padStart(bits, '0'),
    })),
  };
}

/**
 * Walk-forward validation: fit on everything so far, test on what comes next,
 * move on. The one rule is that a test never lies before its training data.
 */
export function walkForward(width: number, folds = 6) {
  const test = 0.095;
  const first = 1 - folds * test - 0.02;
  return Array.from({ length: folds }, (_, i) => ({
    split: (first + i * test) * width,
    end: (first + (i + 1) * test) * width,
  }));
}

/**
 * Free throws, in metres: let go at 2.1 m, 4.19 m from the middle of a rim 3.05 m
 * up. Every angle has one speed that scores. `easiest` is the angle that needs
 * the least of it, 45° plus half the angle at which the rim is seen.
 */
export function freeThrows(angles: readonly number[]) {
  const reach = 4.19;
  const rise = 3.05 - 2.1;
  const easiest = 45 + (Math.atan2(rise, reach) * 90) / Math.PI;

  const arc = (degrees: number): Point[] => {
    const slope = Math.tan((degrees * Math.PI) / 180);
    const drop = (reach * slope - rise) / reach ** 2;
    return Array.from({ length: 41 }, (_, i) => {
      const x = (i / 40) * reach;
      return [x, x * slope - x * x * drop];
    });
  };

  return { reach, rise, easiest, best: arc(easiest), others: angles.map(arc) };
}

/**
 * Bounded confidence (Hegselmann and Krause, 2002): everybody moves to the mean
 * of the opinions within reach of their own, and a crowd settles into a few
 * camps. One of them does not listen to anybody.
 */
export function opinions(width: number, height: number, people = 34, rounds = 8) {
  const reach = 0.15;
  const next = uniform(12);
  let now = Array.from({ length: people }, (_, i) => (i + 0.15 + 0.7 * next()) / people);
  const stubborn = Math.round(people * 0.44);

  const history = [now];
  for (let round = 0; round < rounds; round++) {
    now = now.map((own, i) => {
      if (i === stubborn) return own;
      const near = now.filter((other) => Math.abs(other - own) <= reach);
      return near.reduce((sum, other) => sum + other, 0) / near.length;
    });
    history.push(now);
  }

  const lines = now.map((_, i) =>
    flow(history.map((at, step) => [(step / rounds) * width, height - at[i] * height])),
  );
  return { stubborn: lines[stubborn], others: lines.filter((_, i) => i !== stubborn) };
}

/**
 * A parameter sweep in parallel coordinates: one line is one attempt, and where
 * it crosses an axis is what that ingredient was set to.
 */
export function sweep(width: number, height: number, axes: number, trials = 15) {
  const next = uniform(29);
  const x = (axis: number) => (axis / (axes - 1)) * width;
  const line = (values: readonly number[]) =>
    flow(values.map((value, axis) => [x(axis), height - value * height]));

  return {
    axes: Array.from({ length: axes }, (_, axis) => x(axis)),
    others: Array.from({ length: trials }, () =>
      line(Array.from({ length: axes }, () => 0.04 + 0.92 * next())),
    ),
    best: line([0.36, 0.74, 0.58, 0.86, 0.47].slice(0, axes)),
  };
}
