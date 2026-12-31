import { onReady, prefersReducedMotion } from './ready';

/**
 * Scroll reveals.
 *
 * The page is complete as delivered. This hides only what is still below the
 * fold, where nobody can see it go, and brings each piece in as it is reached.
 * Two things follow from hiding it here rather than in the stylesheet: if this
 * module is blocked, late, or fails, nothing on the page is ever stuck
 * invisible; and whatever was on screen first is never made to wait for it.
 *
 * The line an element has to cross sits a little above the bottom of the
 * viewport, and the observed area reaches from there all the way *up* the
 * page. So an element that a fast flick, the End key, or a jump to an anchor
 * carries straight past still counts as reached. With the viewport alone as
 * the area, those stayed blank until they were scrolled past again.
 */

const STAGGER_MS = 70;
const MAX_STEPS = 4;

/* Back and Forward return to a page that has been read already, at the place
   it was left. Replaying its entrance would only be in the way. */
let returning = false;
document.addEventListener('astro:before-preparation', (event) => {
  returning = (event as Event & { navigationType?: string }).navigationType === 'traverse';
});

onReady(() => {
  if (returning || prefersReducedMotion() || !('IntersectionObserver' in window)) return;

  const fold = window.innerHeight;
  const waiting = [...document.querySelectorAll<HTMLElement>('[data-reveal]')].filter(
    (el) => el.getBoundingClientRect().top >= fold,
  );
  if (!waiting.length) return;

  waiting.forEach((el) => el.classList.add('is-waiting'));

  const observer = new IntersectionObserver(
    (entries) => {
      let step = 0;

      for (const { isIntersecting, target, boundingClientRect } of entries) {
        if (!isIntersecting) continue;

        observer.unobserve(target);
        target.classList.remove('is-waiting');

        // Already scrolled out through the top: show it, but don't perform.
        if (boundingClientRect.bottom <= 0) continue;

        /* Whatever arrives together arrives in sequence. A row of cards
           crosses the line at once and so cascades; the same cards stacked on
           a phone cross one at a time and each starts immediately. */
        const delay = Math.min(step++, MAX_STEPS) * STAGGER_MS;
        (target as HTMLElement).style.setProperty('--reveal-delay', `${delay}ms`);
        target.classList.add('is-in');
      }
    },
    { rootMargin: '1000000px 0px -8% 0px' },
  );

  waiting.forEach((el) => observer.observe(el));

  return () => observer.disconnect();
});
