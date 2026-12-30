import type { Metadata } from 'next';
import '@fontsource-variable/manrope';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/anton/latin-400.css';
import './globals.css';
import { profile } from '@/lib/profile';
import { origin } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  icons: { icon: '/favicon.svg' },
  title: { default: profile.name + ' — The Daily Build', template: '%s · ' + profile.name },
  authors: [{ name: profile.name }],
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
