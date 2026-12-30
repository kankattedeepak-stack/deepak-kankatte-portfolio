import type { LeetCodeSnapshot } from './leetcode-query';
export type Category = 'projects' | 'dsa' | 'learning' | 'hackathons' | 'linkedin';
export interface Entry {
  id: string;
  date: string;
  category: Category;
  title: string;
  body: string;
  url?: string;
  published: boolean;
  repo?: string;
  source?: 'push' | 'pr' | 'release';
  occurredAt?: string;
}
export interface Solve {
  id: string;
  problem: number;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topics: string[];
  recordedOnly?: boolean;
  date: string;
  url?: string;
  repo?: string;
}
export type ProjectFeature = {
  label: string;
  sha: string;
  source: 'commit' | 'readme';
};
export interface Repo {
  features?: ProjectFeature[];
  name: string;
  description: string;
  language: string;
  pushedAt: string;
  headSha?: string;
  approved: boolean;
  featured: boolean;
  hidden: boolean;
  verifiedAt: string;
  githubId?: number;
}
export interface State {
  leetcode?: LeetCodeSnapshot;
  entries: Entry[];
  solves: Solve[];
  repos: Repo[];
  deliveries: string[];
  lastSync: string | null;
  lastAttempt?: string;
  syncError?: string;
  github?: Record<string, unknown>;
}
export type PublicData = Pick<State, 'entries' | 'solves' | 'repos' | 'lastSync'> & {
  leetcode: LeetCodeSnapshot | null;
  version: number;
  stale: boolean;
  projectKey?: string;
};
