import { publicMetadata } from '@/lib/seo';
import { profile } from '@/lib/profile';
import { showcase } from '@/lib/showcase';
import { notFound } from 'next/navigation';
import { snapshot } from '@/lib/store';
import { indiaToday } from '@/lib/calendar';
import Portfolio from '@/components/portfolio';
type Props = { params: Promise<{ name: string }> };
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: Props) {
  const { name } = await params;
  const item = showcase.find((r) => r.name === name);
  if (!item) return { robots: { index: false } };
  return publicMetadata(
    '/projects/' + item.name, item.title + ' | ' + profile.name,
    item.intro + ' A project by ' + profile.name + ' for ' + item.event + '.',
    item.model + '.webp',
  );
}
export default async function ProjectPage({ params }: Props) {
  const { name } = await params;
  const initial = await snapshot();
  if (!showcase.some((r) => r.name === name)) notFound();
  return <Portfolio initial={initial} today={indiaToday()} project={name} />;
}
