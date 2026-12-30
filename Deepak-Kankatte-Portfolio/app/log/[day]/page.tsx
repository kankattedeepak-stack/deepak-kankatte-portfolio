import { publicMetadata } from '@/lib/seo';
import { profile } from '@/lib/profile';
import { cache } from 'react';
export const dynamic = 'force-dynamic';
import { notFound } from 'next/navigation';
import { snapshot } from '@/lib/store';
import { indiaToday, fmt } from '@/lib/calendar';
import { validDate } from '@/lib/validation';
import Portfolio from '@/components/portfolio';
const readLog = cache(snapshot);
type Props = { params: Promise<{ day: string }> };
export async function generateMetadata({ params }: Props) {
  const { day } = await params;
  if (!validDate(day)) return { robots: { index: false } };
  const entry = (await readLog()).entries.find(e => e.date === day);
  if (!entry) return { title: 'Work log · ' + fmt(day), robots: { index: false } };
  return publicMetadata(
    '/log/' + day, 'Work log for ' + fmt(day) + ' | ' + profile.name,
    profile.name + '’s coding notes for ' + fmt(day) + ' include “' + entry.title.slice(0, 86) + '”.',
  );
}
export default async function Day({ params }: Props) {
  const { day } = await params;
  if (!validDate(day)) notFound();
  return <Portfolio initial={await readLog()} today={indiaToday()} day={day} />;
}
