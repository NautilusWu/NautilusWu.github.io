import { fontData, type CssVariable } from 'astro:assets';

/**
 * The served URL of a family's basic-Latin face, for preloading: the one file
 * every page needs. A bare `<Font preload>` would preload every subset there is,
 * competing with the page itself for a slow connection. astro.config.mjs puts
 * the Latin face first.
 */
export function latinFontUrl(cssVariable: CssVariable): string {
  const url = fontData[cssVariable]?.[0]?.src[0]?.url;
  if (!url) throw new Error(`No face for ${cssVariable} to preload.`);
  return url;
}
