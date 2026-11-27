/** Local calendar date (YYYY-MM-DD). Avoids UTC shifting the day after 23:00 in Tunisia. */
export function localISODate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftISODate(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localISODate(d);
}

export function daysInMonth(iso: string): number {
  const [y, m] = iso.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  while (cur && to && cur <= to) {
    out.push(cur);
    cur = shiftISODate(cur, 1);
  }
  return out;
}

/** Sunday is the shop's day off. */
export function isSunday(iso: string): boolean {
  return new Date(`${iso}T12:00:00`).getDay() === 0;
}

/** The same day, or Monday when that day is Sunday. */
export function nextWorkDay(iso: string): string {
  return isSunday(iso) ? shiftISODate(iso, 1) : iso;
}

/** Monday of the week that contains this date. */
export function mondayOf(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
  return shiftISODate(iso, diff);
}
