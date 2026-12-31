import { education, experience } from '../data/site';
import { formatMonth } from './format';

export type Role = (typeof experience)[number];
type RoleKind = Role['kind'];

/** Every role, newest first — the order every page shows them in. */
export const roles: readonly Role[] = [...experience].sort((a, b) =>
  b.start.localeCompare(a.start),
);

export const rolesOf = (kind: RoleKind): Role[] => roles.filter((role) => role.kind === kind);

/** Professional and teaching roles together, newest first — leadership aside. */
export const workRoles: readonly Role[] = roles.filter((role) => role.kind !== 'leadership');

/** "Aug 2026 — Present", from the `YYYY-MM` strings in `site.ts`. */
export const formatPeriod = ({ start, end }: Role): string =>
  `${formatMonth(new Date(start))} — ${end ? formatMonth(new Date(end)) : 'Present'}`;

/* — Roles against time ————————————————————————————————————————————————— */

/** Something that began, and ended or has not. `YYYY-MM`, like the roles. */
interface Span {
  start: string;
  end: string;
}

/** Months since the year 0, which is all the precision the dates have. */
const month = (date: string): number => {
  const [year = 0, m = 1] = date.split('-').map(Number);
  return year * 12 + m - 1;
};

/**
 * A time axis that holds everything it is given: from January of the first year
 * to the end of this month, or of the last thing on it if that is still ahead.
 * "This month" is when the site was last built, which is every time it is
 * published.
 */
export function axisOf(shown: readonly Span[]) {
  const now = new Date();
  const today = now.getFullYear() * 12 + now.getMonth() + 1;
  const firstYear = Math.floor(Math.min(...shown.map(({ start }) => month(start))) / 12);
  const from = firstYear * 12;
  const to = Math.max(today, ...shown.map(({ end }) => (end ? month(end) + 1 : 0)));
  const percent = (at: number) => `${(((at - from) / (to - from)) * 100).toFixed(2)}%`;

  return {
    years: Array.from({ length: Math.ceil((to - from) / 12) }, (_, i) => ({
      year: firstYear + i,
      left: percent(from + i * 12),
    })),
    today: percent(today),
    /** Where something begins and ends on the axis, as custom properties, with
        how much of it is over if it is not all yet; and whether there is more
        room to the left of it than to the right. */
    place({ start, end }: Span) {
      const begins = month(start);
      const ends = end ? month(end) + 1 : today;
      const done = (100 * (today - begins)) / (ends - begins);
      return {
        style: `--from:${percent(begins)};--to:${percent(ends)}${done < 100 ? `;--done:${done.toFixed(1)}%` : ''}`,
        side: begins - from > to - ends ? 'left' : 'right',
        current: ends >= today,
      } as const;
    },
  };
}

/** Everything on the resume that has dates, newest first: what a reader would
    otherwise have to piece together from two lists. */
export const career = [
  ...education.map(({ school, period }) => {
    /* The schools give only years. An academic year runs from summer to summer. */
    const [first, last] = period.match(/\d{4}/g) ?? [];
    return { name: school as string, kind: 'education', start: `${first}-07`, end: `${last}-06` };
  }),
  ...roles.map(({ role, kind, start, end }) => ({ name: role as string, kind, start, end })),
].sort((a, b) => b.start.localeCompare(a.start));

/**
 * A sentence cut into plain text and the figures in it, so that the figures can
 * be set in bold: on a resume they are what a reader scans for. Years are left
 * alone. Joined together, the parts are the sentence, unchanged.
 */
export function figuresIn(text: string): { text: string; figure: boolean }[] {
  return text
    .split(/(\d+(?:,\d{3})*(?:\.\d+)?[%+]?)/)
    .filter(Boolean)
    .map((part) => ({ text: part, figure: /^\d/.test(part) && !/^20\d\d$/.test(part) }));
}
