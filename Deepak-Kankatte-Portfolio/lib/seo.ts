import type { Metadata } from 'next';
import { githubUrl, profile } from './profile';

// Use the published address for canonical links, never a preview or a request header.
export const origin = 'https://deepak-kankatte.lenskart-vis-3085.chatgpt.site';
export const homepage = origin + '/';
const siteName = profile.name + ' Portfolio';
const description = 'Explore Deepak Kankatte’s portfolio of software and AI projects, including LensPilot AI and Return Risk Scorer. He studies CSE at Bangalore Institute of Technology.';

export function publicMetadata(path: string, title: string, summary: string, image = 'deepak.webp'): Metadata {
  const canonical = origin + path;
  const images = [origin + '/' + image];
  return {
    title: { absolute: title },
    description: summary,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website', siteName, locale: 'en_IN', url: canonical,
      title, description: summary, images,
    },
    twitter: { card: 'summary_large_image', title, description: summary, images },
  };
}

export const homeMetadata = publicMetadata(
  '/', siteName + ' | Software Developer in Bengaluru', description,
);

// All profile data below is also public in the rendered page. The avatar is an
// illustration, so it isn't passed off as a photograph in the Person record.
export const homeSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite', '@id': homepage + '#website', url: homepage,
      name: siteName, alternateName: [profile.name, 'The Daily Build'], inLanguage: 'en-IN',
    },
    {
      '@type': 'ProfilePage', '@id': homepage + '#profile', url: homepage,
      name: siteName, description, isPartOf: { '@id': homepage + '#website' },
      mainEntity: {
        '@type': 'Person', '@id': homepage + '#deepak-kankatte',
        name: profile.name, url: homepage,
        description: 'Software developer and ' + profile.education + ' in Bengaluru.',
        affiliation: { '@type': 'CollegeOrUniversity', name: 'Bangalore Institute of Technology' },
        alumniOf: { '@type': 'School', name: 'Sainik School Bijapur' },
        sameAs: [githubUrl, profile.linkedin, profile.leetcode],
      },
    },
  ],
};
