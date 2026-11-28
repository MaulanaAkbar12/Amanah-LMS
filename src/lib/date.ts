const pad = (n: number) => String(n).padStart(2, '0');

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const parseISO = (iso: string) => new Date(`${iso}T00:00:00`);

export const addDays = (iso: string, n: number) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

/** a - b in whole days */
export const diffDays = (a: string, b: string) =>
  Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86_400_000);

export const fmtDate = (iso?: string) =>
  iso ? parseISO(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

export const fmtShort = (iso: string) =>
  parseISO(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export const fmtLong = (iso: string) =>
  parseISO(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** Library is open Monday–Saturday. Returns the next `count` open days starting tomorrow. */
export function upcomingOpenDays(count: number): string[] {
  const out: string[] = [];
  let cursor = today();
  while (out.length < count) {
    cursor = addDays(cursor, 1);
    if (parseISO(cursor).getDay() !== 0) out.push(cursor);
  }
  return out;
}

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
