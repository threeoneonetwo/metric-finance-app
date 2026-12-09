// US stock market (NYSE and Nasdaq) full day holidays, worked out from the exchange's rules so the list never needs
// updating. Unplanned closures (a national day of mourning, for example) can't be known ahead and are not covered.
// Early close days (1 PM) are normal trading days here: by 5 PM ET the day's closes are final.

/** "YYYY-MM-DD" for a UTC date. */
const ymd = (date: Date) => date.toISOString().slice(0, 10);
const utc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day));

/** The nth (1 based) given weekday (0 = Sunday) of a month, or the last one when n is -1. */
function nthWeekday(year: number, month: number, weekday: number, n: number) {
  if (n === -1) {
    const last = utc(year, month + 1, 0);
    last.setUTCDate(last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7));
    return last;
  }
  const first = utc(year, month, 1);
  first.setUTCDate(1 + ((weekday - first.getUTCDay() + 7) % 7) + (n - 1) * 7);
  return first;
}

/** Easter Sunday (Gregorian calendar, anonymous algorithm). */
function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(year, month, day);
}

/** A fixed date holiday moves to Friday when it falls on Saturday and to Monday when it falls on Sunday. */
function observed(date: Date) {
  const moved = new Date(date);
  if (date.getUTCDay() === 6) moved.setUTCDate(date.getUTCDate() - 1);
  if (date.getUTCDay() === 0) moved.setUTCDate(date.getUTCDate() + 1);
  return moved;
}

const cache = new Map<number, Set<string>>();

/** Every full day market holiday in a year, as "YYYY-MM-DD". */
export function marketHolidays(year: number): Set<string> {
  const cached = cache.get(year);
  if (cached) return cached;
  const goodFriday = easter(year);
  goodFriday.setUTCDate(goodFriday.getUTCDate() - 2);
  const days = [
    nthWeekday(year, 1, 1, 3), // Martin Luther King Jr. Day
    nthWeekday(year, 2, 1, 3), // Washington's Birthday
    goodFriday,
    nthWeekday(year, 5, 1, -1), // Memorial Day
    observed(utc(year, 7, 4)), // Independence Day
    nthWeekday(year, 9, 1, 1), // Labor Day
    nthWeekday(year, 11, 4, 4), // Thanksgiving
    observed(utc(year, 12, 25)), // Christmas
  ];
  // New Year's Day: when it falls on a Saturday the market stays open the Friday before (a different year).
  if (utc(year, 1, 1).getUTCDay() !== 6) days.push(observed(utc(year, 1, 1)));
  // Juneteenth became a market holiday in 2022.
  if (year >= 2022) days.push(observed(utc(year, 6, 19)));
  const set = new Set(days.map(ymd));
  cache.set(year, set);
  return set;
}

/** Today's date in New York as "YYYY-MM-DD". */
export function newYorkDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Whether the US market trades on this New York date ("YYYY-MM-DD"): a weekday that is not a holiday. */
export function isTradingDay(day: string) {
  const date = new Date(`${day}T12:00:00Z`);
  const weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  return !marketHolidays(date.getUTCFullYear()).has(day);
}

/** Whether the market traded (or trades) today in New York. */
export function isTradingDayInNewYork(date = new Date()) {
  return isTradingDay(newYorkDate(date));
}
