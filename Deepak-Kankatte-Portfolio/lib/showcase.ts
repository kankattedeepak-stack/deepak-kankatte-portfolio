import type { Repo } from './types';

// A renamed repository or a different project reusing a name must not
// inherit one of the case studies or its source link.
export const showcase = [
  {
    name: 'LensPilot-AI',
    githubId: 1503539479,
    title: 'LensPilot AI',
    model: 'lenses',
    event: 'VisionHack',
    stack: ['Python', 'SQLite', 'JavaScript'],
    intro: 'An eyewear assistant that checks fit, stock and the full price before you reserve a pair.',
  },
  {
    name: 'return-risk-scorer',
    githubId: 1343335899,
    title: 'Return Risk Scorer',
    model: 'parcel',
    event: 'Razorpay AI Buildathon',
    stack: ['Python', 'scikit-learn', 'FastAPI'],
    intro: 'A tool that helps merchants decide which orders need a closer look before shipping.',
  },
] as const;
export function isSelected(r: Pick<Repo, 'name' | 'githubId'>) {
  return showcase.some((s) => s.name === r.name && s.githubId === r.githubId);
}
