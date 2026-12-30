import type { Category } from './types';
export const labels: Record<Category, string> = {
  projects: 'Projects',
  dsa: 'DSA',
  learning: 'Learning',
  hackathons: 'Hackathons',
  linkedin: 'LinkedIn',
};
export function indiaToday(date = new Date()) {
  return new Date(date.getTime() + 19800000).toISOString().slice(0, 10);
}
export function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}
export function fmt(
  day: string,
  format: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...format }).format(new Date(day));
}
