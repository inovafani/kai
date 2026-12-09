const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The day a charter starts, as YYYY-MM-DD, from what the traveller typed ("18 December",
 * "Dec 18th 2026", "18-22 December", "2026-12-18"). Only a day that is actually named counts:
 * "mid December" or "next summer" return null, because booking the wrong day on an operator's
 * calendar is worse than asking. With no year, the next such day on or after `today`.
 */
export function charterStartDate(text: string | null | undefined, today: Date = new Date()): string | null {
  const raw = text?.toLowerCase().trim();
  if (!raw) return null;

  const iso = raw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return validDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dayFirst = raw.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*(?:-|–|to)\\s*\\d{1,2}(?:st|nd|rd|th)?)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+(20\\d{2}))?`));
  const monthFirst = raw.match(new RegExp(`\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d{2}))?`));
  const [day, month, year] = dayFirst
    ? [Number(dayFirst[1]), dayFirst[2], dayFirst[3]]
    : monthFirst
      ? [Number(monthFirst[2]), monthFirst[1], monthFirst[3]]
      : [0, "", undefined];
  const monthIndex = MONTHS.indexOf(month.slice(0, 3)) + 1;
  if (!day || !monthIndex) return null;

  if (year) return validDay(Number(year), monthIndex, day);

  const todayKey = `${today.getUTCFullYear()}-${pad(today.getUTCMonth() + 1)}-${pad(today.getUTCDate())}`;
  const thisYear = validDay(today.getUTCFullYear(), monthIndex, day);
  if (thisYear && thisYear >= todayKey) return thisYear;
  return validDay(today.getUTCFullYear() + 1, monthIndex, day);
}

function validDay(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const ok = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return ok ? `${year}-${pad(month)}-${pad(day)}` : null;
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12-18" as "18 December", the shape an operator can copy into "Available 18 December." */
export function dayAndMonth(isoDay: string): string {
  const [, month, day] = isoDay.split("-").map(Number);
  return `${day} ${MONTH_NAMES[month - 1]}`;
}
