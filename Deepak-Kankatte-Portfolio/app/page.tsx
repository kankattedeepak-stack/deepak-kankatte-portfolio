import { snapshot } from '@/lib/store';
import { indiaToday } from '@/lib/calendar';
import { homeMetadata, homeSchema } from '@/lib/seo';
import Portfolio from '@/components/portfolio';

export const dynamic = 'force-dynamic';
export const metadata = {
  ...homeMetadata,
  // Search Console rechecks this public value on the homepage.
  verification: { google: 'E99Kipbjo2OYJpItu-aXNIpozfnsqb96u8Gl1qUaEzM' },
};

export default async function Home() {
  const json = JSON.stringify(homeSchema).replaceAll('<', '\\u003c');
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
      <Portfolio initial={await snapshot()} today={indiaToday()} />
    </>
  );
}
