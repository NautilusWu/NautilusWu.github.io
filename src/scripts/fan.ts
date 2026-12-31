import { at, bundles, followed, model, quantile, sample, signed, trace } from '../lib/paths';
import { normal } from '../lib/random';
import { onReady, prefersReducedMotion } from './ready';

/**
 * The figure on the home page answers back.
 *
 * - Point at a day, and the end of the path, its value on the axis, and the day
 *   move there; and beside the line stand the returns that 5, 50, and 95 in a
 *   hundred paths are still below by then.
 * - The button runs the model again: sixty-four new paths, and another one to
 *   follow, drawn at the pace of its own year.
 *
 * Without this script the figure is complete, only silent.
 */

/** Percentiles, in standard deviations from the middle. */
const marks = [
  { name: 'P95', z: 1.645 },
  { name: 'P50', z: 0 },
  { name: 'P5', z: -1.645 },
];

const last = model.days / model.stride;
/* Any earlier, and the three would be printed on top of each other. */
const first = 3;

onReady(() => {
  const fan = document.querySelector<HTMLElement>('[data-fan]');
  const plot = fan?.querySelector<HTMLElement>('.fan-plot');
  const days = fan?.querySelector<HTMLElement>('.fan-days');
  const drawing = fan?.querySelector<SVGElement>('.fan-paths');
  const end = fan?.querySelector<HTMLElement>('.fan-end');
  const tag = fan?.querySelector<HTMLElement>('.fan-returns > b');
  const button = fan?.querySelector<HTMLElement>('.fan-again');
  if (!fan || !plot || !days || !drawing || !end || !tag || !button) return;

  const lines = fan.querySelectorAll('.fan-line');
  const path = fan.querySelectorAll('.fan-halo, .fan-followed');
  let values = followed;
  let frame = 0;

  const make = (name: string, parent: Element) => {
    const element = document.createElement('span');
    element.className = name;
    parent.append(element);
    return element;
  };
  /* From the point to its value on the axis; under the point, which is all there
     is to see of it at rest. */
  const lead = make('fan-lead', plot);
  end.before(lead);
  const cursor = make('fan-cursor', plot);
  const readings = marks.map(() => make('fan-reading', cursor));
  const day = make('fan-day', days);

  /** Puts the end of the path where it is after so many steps, whole or not. */
  const moveTo = (step: number) => {
    const before = values[Math.floor(step)];
    const after = values[Math.ceil(step)];
    const value = (before + (after - before) * (step % 1)) / 10;
    const left = `${(step / last) * 100}%`;
    const top = at(value);
    end.style.left = lead.style.left = left;
    end.style.top = lead.style.top = tag.style.top = top;
    tag.textContent = signed(value, 1);
  };

  const rest = () => {
    if (frame) return;
    moveTo(last);
    fan.removeAttribute('data-reading');
  };

  const read = ({ clientX }: PointerEvent) => {
    if (frame) return;
    const { left, width } = plot.getBoundingClientRect();
    const step = Math.min(last, Math.max(first, Math.round(((clientX - left) / width) * last)));
    const today = step * model.stride;
    moveTo(step);
    cursor.style.left = day.style.left = `${(step / last) * 100}%`;
    cursor.dataset.side = step > last * 0.62 ? 'left' : 'right';
    day.textContent = String(today);
    marks.forEach(({ name, z }, i) => {
      const value = quantile(z, today);
      readings[i].style.top = at(value);
      readings[i].textContent = `${name} ${signed(value)}`;
    });
    fan.setAttribute('data-reading', '');
  };

  const again = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    const seed = Math.floor(Math.random() * 2 ** 32);
    bundles(64, lines.length, seed).forEach((d, i) => lines[i].setAttribute('d', d));
    values = sample(normal(seed + 1));
    path.forEach((line) => line.setAttribute('d', trace(values)));
    fan.removeAttribute('data-reading');
    if (prefersReducedMotion()) return rest();

    /* The opening may still be running, and would win over what is set here. */
    for (const { style } of [drawing, end, tag]) style.animation = 'none';
    let start = 0;
    const draw = (now: number) => {
      start ||= now;
      const passed = Math.min(1, (now - start) / 1600);
      const share = passed * (1.6 - 0.6 * passed);
      drawing.style.clipPath = `inset(-1rem ${(1 - share) * 100}% -1rem -1rem)`;
      moveTo(share * last);
      if (passed < 1) {
        frame = requestAnimationFrame(draw);
      } else {
        drawing.style.clipPath = '';
        frame = 0;
      }
    };
    frame = requestAnimationFrame(draw);
  };

  plot.addEventListener('pointerdown', read);
  plot.addEventListener('pointermove', read);
  plot.addEventListener('pointerleave', rest);
  plot.addEventListener('pointercancel', rest);
  button.addEventListener('click', again);

  return () => cancelAnimationFrame(frame);
});
