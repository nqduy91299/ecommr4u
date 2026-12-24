import { vnDay } from './domain';

export const PERIODS = { '7': '7 ngày', '30': '30 ngày', '90': '90 ngày', nam: 'Năm nay' } as const;
export type Period = keyof typeof PERIODS;
const DAY = 864e5;
const back = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) - n * DAY).toISOString().slice(0, 10);

export function range(p: Period, today = vnDay()) {
  const from = p === 'nam' ? `${today.slice(0, 4)}-01-01` : back(today, Number(p) - 1);
  const days = Math.round((Date.parse(today) - Date.parse(from)) / DAY) + 1;
  return { from, to: today, prevFrom: back(from, days), prevTo: back(from, 1), days };
}
/** Giờ Việt Nam là UTC+7 quanh năm. */
export const dayStart = (day: string) => Date.parse(`${day}T00:00:00+07:00`);
export const dayEnd = (day: string) => dayStart(day) + DAY - 1;

export function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}
export const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
export const isMonth = (s: unknown): s is string =>
  typeof s === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(s);
