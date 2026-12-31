import { onReady } from './ready';

/**
 * Header chrome: whether it has been scrolled, whether it still rests on the
 * blue a page opens with, the sliding nav indicator, the mobile drawer, and the
 * fallback for the scroll-progress bar.
 *
 * Grouped into one module because they all read the same scroll position and
 * the same nav DOM — splitting them would mean three listeners where one does.
 */

/**
 * The mobile browser's own bar continues the header, so it follows the same
 * switch: blue while the header rests on the blue, the page's colour after that.
 * Which of the two metas applies — light or dark — is the theme scripts'
 * business; this only sets what each of them says.
 */
function tintBrowserBar(onField: boolean): void {
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"][data-scheme]')
    .forEach((meta) => {
      meta.content = (onField ? meta.dataset.field : meta.dataset.page) ?? meta.content;
    });
}

onReady(() => {
  const header = document.querySelector<HTMLElement>('[data-header]');
  const links = document.querySelector<HTMLElement>('[data-nav-links]');
  const progress = document.querySelector<HTMLElement>('[data-progress]');
  const drawer = document.querySelector<HTMLDialogElement>('[data-drawer]');
  const drawerToggle = document.querySelector<HTMLButtonElement>('[data-drawer-toggle]');
  const band = document.querySelector<HTMLElement>('[data-band]');
  /* On a narrow screen the band goes on below its blue part, with the figure. */
  const field = band?.querySelector<HTMLElement>('.band-field');

  const cleanups: Array<() => void> = [];

  // From here on the header has its ground when it needs one, so it may stick.
  header?.toggleAttribute('data-bound', true);

  /* — Active link ————————————————————————————————————————————————
     The header is `transition:persist`, so it survives a client-side
     navigation untouched — including the `aria-current` the server rendered
     for whichever page was loaded first. This makes the client the source of
     truth after the initial paint. (The server-side pass in `Header.astro`
     still matters: it is what a no-JS visitor and the first paint get.) */

  const syncCurrent = () => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    // Whole path segments only, so `/writing` is not current on `/writings`.
    const isCurrent = (href: string) =>
      href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);

    document.querySelectorAll<HTMLAnchorElement>('.nav-link, .drawer-link').forEach((link) => {
      const href = link.getAttribute('href') ?? '';
      if (isCurrent(href)) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };

  syncCurrent();

  /* — Sliding indicator under the active nav link ———————————————— */

  const moveIndicator = () => {
    if (!links) return;
    const active = links.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active) {
      links.style.setProperty('--nav-o', '0');
      return;
    }
    const parent = links.getBoundingClientRect();
    const box = active.getBoundingClientRect();
    // A phone held upright hides the row. There is no place to note until it is
    // turned, and the observer below calls again when that happens.
    if (!box.width) return;
    links.style.setProperty('--nav-x', `${box.left - parent.left}px`);
    links.style.setProperty('--nav-w', `${box.width}px`);
    links.style.setProperty('--nav-o', '1');

    /* The first time, the indicator takes over from the static underline in
       the same place, so it has to be there already rather than slide in from
       the left. It only animates once `data-ready` is set, and reading a size
       in between is what makes the browser commit the position first. */
    if (!('ready' in links.dataset)) {
      void links.offsetWidth;
      links.dataset.ready = '';
    }
  };

  if (links) {
    // Wait for fonts so the measurement is taken against final metrics.
    if (document.fonts?.status === 'loaded') moveIndicator();
    else void document.fonts?.ready.then(moveIndicator);
    moveIndicator();

    const observer = new ResizeObserver(moveIndicator);
    observer.observe(links);
    cleanups.push(() => observer.disconnect());
  }

  /* — Scroll state ———————————————————————————————————————————— */

  /* In-page jumps scroll smoothly from here on. Added only now that the page
     is bound — after the router's scroll restoration has run — and removed
     again by the router with every swap (see `html.smooth-scroll`).

     Someone who opens a link to one section should arrive there, not at the
     top with a ride down to follow. The browser makes that first jump while
     the page is loading, so with a `#` in the address this waits until it has. */
  const scrollSmoothly = () => document.documentElement.classList.add('smooth-scroll');
  if (window.location.hash && document.readyState !== 'complete') {
    const afterFirstJump = () => requestAnimationFrame(scrollSmoothly);
    window.addEventListener('load', afterFirstJump, { once: true });
    cleanups.push(() => window.removeEventListener('load', afterFirstJump));
  } else {
    scrollSmoothly();
  }

  /* Whether a scroll timeline is moving the progress bar. If so, the browser
     does it by itself, off the main thread; if not, `onScroll` sets
     `--progress` on every event, which costs a style update each time.

     The question is put to the bar, not to `CSS.supports('animation-timeline',
     ...)`. That once reported support while the built stylesheet's animation
     was silently invalid (the minifier had folded `animation-timeline` into the
     `animation` shorthand, which the browser then dropped), so the one
     situation that needed the fallback was exactly the one that turned it off.
     Feature detection answers "can the browser do this", not "is my CSS
     actually working". */
  const selfDriven =
    progress?.getAnimations().some(({ timeline }) => timeline !== document.timeline) ?? false;

  /* These force a layout, so they are cached here and refreshed when the
     document actually changes size rather than read on every scroll event.
     That is what makes the handler cheap enough to run directly. */
  let maxScroll = 0;
  let fieldEnd = 0;
  const measure = () => {
    maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    // The scroll offset at which the blue has slid out from under the header.
    fieldEnd = field
      ? field.getBoundingClientRect().bottom + window.scrollY - (header?.offsetHeight ?? 0)
      : 0;
  };

  let onField: boolean | undefined;

  const onScroll = () => {
    const y = window.scrollY;

    // Toggling to the state it is already in does nothing, so this only costs
    // anything at the moment one of them flips.
    header?.toggleAttribute('data-stuck', y > 8);

    const resting = y < fieldEnd;
    if (resting !== onField) {
      onField = resting;
      header?.toggleAttribute('data-on-band', resting);
      band?.toggleAttribute('data-away', !resting);
      tintBrowserBar(resting);
    }

    if (progress && !selfDriven) {
      progress.style.setProperty(
        '--progress',
        String(maxScroll > 0 ? Math.min(1, y / maxScroll) : 0),
      );
    }
  };

  /* Deliberately not coalesced through requestAnimationFrame. The earlier
     version set a `ticking` flag before scheduling a frame and cleared it
     inside the callback — so if that frame never ran (a background tab, a
     stalled compositor) the flag stayed set and the scroll handler was dead
     for the rest of the page's life, taking the header state and the progress
     bar with it. The work here is a comparison or two against a cached
     measurement, which is cheaper than the bookkeeping was. */
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  cleanups.push(() => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', measure);
  });

  /* Content height changes (reveals landing, fonts settling) move the scroll
     range, so re-measure when the document box does. */
  const heightObserver = new ResizeObserver(() => {
    measure();
    onScroll();
  });
  heightObserver.observe(document.documentElement);
  cleanups.push(() => heightObserver.disconnect());

  measure();
  onScroll();

  /* — Mobile drawer ——————————————————————————————————————————— */

  if (drawer && drawerToggle && typeof drawer.showModal === 'function') {
    /* `showModal()` gives a focus trap, Escape handling, and an inert page for
       free. All this has to add is the scroll lock and the aria-expanded state
       on the trigger. */
    const open = () => {
      if (drawer.open) return;
      drawer.showModal();
      drawerToggle.setAttribute('aria-expanded', 'true');
      document.body.dataset.scrollLocked = '';
    };

    /* The closed state is applied on the path this module controls, not only
       from the dialog's `close` event — that event is not reliably delivered
       across engines, and a missed one would leave `overflow: hidden` on
       <body> and the page permanently unscrollable. */
    const applyClosedState = () => {
      drawerToggle.setAttribute('aria-expanded', 'false');
      delete document.body.dataset.scrollLocked;
    };

    const close = () => {
      if (drawer.open) drawer.close();
      applyClosedState();
    };

    // Backstop for a dismissal the browser initiates on its own.
    const onClose = applyClosedState;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && drawer.open) {
        event.preventDefault();
        close();
        drawerToggle.focus();
      }
    };

    const onDrawerClick = (event: MouseEvent) => {
      // A tapped link, the close button, or the backdrop itself.
      const target = event.target as HTMLElement;
      if (target.closest('a') || target.closest('[data-drawer-close]') || target === drawer) {
        close();
      }
    };

    drawerToggle.addEventListener('click', open);
    drawer.addEventListener('click', onDrawerClick);
    drawer.addEventListener('close', onClose);
    document.addEventListener('keydown', onKey);

    // A viewport that grows past the breakpoint should not leave it stuck open.
    const wide = window.matchMedia('(min-width: 46.001rem)');
    wide.addEventListener('change', close);

    cleanups.push(() => {
      close();
      drawerToggle.removeEventListener('click', open);
      drawer.removeEventListener('click', onDrawerClick);
      drawer.removeEventListener('close', onClose);
      document.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', close);
      delete document.body.dataset.scrollLocked;
    });
  }

  return () => cleanups.forEach((fn) => fn());
});
