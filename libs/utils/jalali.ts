// Civil (Gregorian) date helpers.
// Export names keep the historical "jalali" prefix so existing imports stay stable.

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export interface GregorianDate {
  gy: number;
  gm: number;
  gd: number;
}

export const JALALI_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  return { jy: gy, jm: gm, jd: gd };
}

export function toGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return { gy: jy, gm: jm, gd: jd };
}

export function isLeapJalaliYear(jy: number): boolean {
  return (jy % 4 === 0 && jy % 100 !== 0) || jy % 400 === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  return new Date(jy, jm, 0).getDate();
}

export function dateToJalali(date: Date): JalaliDate {
  return { jy: date.getFullYear(), jm: date.getMonth() + 1, jd: date.getDate() };
}

export function jalaliToDate(jy: number, jm: number, jd: number): Date {
  return new Date(jy, jm - 1, jd, 12, 0, 0, 0);
}

export function currentJalali(): JalaliDate {
  return dateToJalali(new Date());
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatJalali(value: Date | string | null | undefined): string {
  const date = asDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

export function formatJalaliLong(value: Date | string | null | undefined): string {
  const date = asDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function jalaliMonthLabel(jy: number, jm: number): string {
  const name = JALALI_MONTHS[jm - 1] ?? "";
  return `${name} ${jy}`;
}

export function jalaliMonthRange(jy: number, jm: number): { from: Date; to: Date } {
  return { from: new Date(jy, jm - 1, 1), to: new Date(jy, jm, 0) };
}

export function toIsoDateString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseJalaliString(value: string): JalaliDate | null {
  const text = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const eu = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const match = iso
    ? { y: Number(iso[1]), m: Number(iso[2]), d: Number(iso[3]) }
    : eu
      ? { y: Number(eu[3]), m: Number(eu[2]), d: Number(eu[1]) }
      : null;
  if (!match || match.m < 1 || match.m > 12 || match.d < 1 || match.d > jalaliMonthLength(match.y, match.m)) return null;
  return { jy: match.y, jm: match.m, jd: match.d };
}

export function jalaliYearOptions(from = 1940, to = currentJalali().jy): number[] {
  const years: number[] = [];
  for (let year = to; year >= from; year -= 1) years.push(year);
  return years;
}
