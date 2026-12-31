import { onReady } from './ready';

/**
 * Marks the table-of-contents entry for the section you are currently reading:
 * the last heading above a line a third of the way down the viewport, which is
 * about where people actually look.
 *
 * As in `reveal.ts`, the observed area runs from that line all the way up the
 * page, so "above the line" is a fact about every heading at all times, not
 * something inferred from the ones that happened to pass through a narrow
 * strip. Any jump — back to the top, to the end, to an anchor — lands on the
 * right entry, and above the first heading no entry is marked at all.
 */
onReady(() => {
  const toc = document.querySelector<HTMLElement>('[data-toc]');
  if (!toc) return;

  const list = toc.querySelector('ol');
  const anchors = new Map<string, HTMLAnchorElement>();
  toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((anchor) => {
    anchors.set(decodeURIComponent(anchor.hash.slice(1)), anchor);
  });

  const headings = [...anchors.keys()]
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => Boolean(el));

  const last = headings.at(-1);
  if (!last) return;

  const passed = new Set<Element>();
  let atEnd = false;
  let active: HTMLAnchorElement | undefined;

  const update = () => {
    const current = atEnd ? last : headings.filter((el) => passed.has(el)).at(-1);
    const next = current && anchors.get(current.id);
    if (next === active) return;

    active?.removeAttribute('aria-current');
    next?.setAttribute('aria-current', 'true');
    active = next;

    // One marker slides between the entries (see `.toc ol::after`).
    list?.toggleAttribute('data-marked', Boolean(next));
    if (next) {
      list?.style.setProperty('--marker-y', `${next.offsetTop}px`);
      list?.style.setProperty('--marker-h', String(next.offsetHeight));
    }
  };

  const reading = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (isIntersecting) passed.add(target);
        else passed.delete(target);
      }
      update();
    },
    { rootMargin: '1000000px 0px -66% 0px' },
  );
  headings.forEach((el) => reading.observe(el));

  /* A short last section can run out of page before its heading gets up to the
     line. Once the whole footer is on screen there is nothing left to scroll,
     so the last section is the one being read. */
  const ending = new IntersectionObserver(
    (entries) => {
      atEnd = entries.at(-1)?.isIntersecting ?? false;
      update();
    },
    { threshold: 0.98 },
  );
  const footer = document.querySelector('.site-footer');
  if (footer) ending.observe(footer);

  return () => {
    reading.disconnect();
    ending.disconnect();
  };
});
