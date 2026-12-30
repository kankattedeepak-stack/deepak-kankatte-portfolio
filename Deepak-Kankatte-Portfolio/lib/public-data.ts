import { isSelected,showcase } from './showcase';
import {featureCopy} from './project-copy';
import { bundledProgress, latestProgress } from './leetcode-data';
import type { State, PublicData, Solve, Entry } from './types';

export const TTL = 48 * 3600_000;
export function publicData(state: State, version: number, now = Date.now()): PublicData {
  const fresh = state.repos.filter((r) => !r.hidden && now - Date.parse(r.verifiedAt) < TTL);
  const active = new Set(fresh.filter((r) => r.approved).map((r) => r.name));
  const entries = state.entries.filter((e) => e.published && (!e.repo || active.has(e.repo)));
  // Keep the curated project note in preference to its raw same-day push.
  const curated = new Set(entries.filter((e) => e.repo && !e.source).map((e) => e.repo + ':' + e.date));
  const daily = entries.filter((e) => e.source !== 'push' || !curated.has(e.repo + ':' + e.date));
  const solves: Solve[] = [];
  const seen = new Set<string>();
  const included = state.solves.filter((s) => !s.repo || active.has(s.repo));
  const dated = new Set(included.filter((s) => !s.recordedOnly).map((s) => s.problem));
  for (const solve of included.sort((a, b) => Number(!!b.url) - Number(!!a.url))) {
    const key = solve.problem + ':' + (solve.recordedOnly ? 'recorded' : solve.date);
    if (seen.has(key) || (solve.recordedOnly && dated.has(solve.problem))) continue;
    seen.add(key);
    solves.push(solve);
    if (!solve.recordedOnly)
      daily.push({
        id: 'practice-' + key,
        category: 'dsa',
        title: solve.title,
        body: ['LeetCode #' + solve.problem, solve.difficulty, ...solve.topics].join(' · '),
        published: true,
        date: solve.date,
        url: solve.url,
        repo: solve.repo,
      });
  }
  const sort = (a: Entry | Solve, b: Entry | Solve) => b.date.localeCompare(a.date);
  const stale = !!state.syncError || state.repos.some((r) => !r.hidden && !fresh.includes(r));
  return {
    leetcode: latestProgress(bundledProgress, state.leetcode),
    entries: daily.sort(sort),
    solves: solves.sort(sort),
    repos: fresh.sort(
      (a, b) => Number(b.featured) - Number(a.featured) || b.pushedAt.localeCompare(a.pushedAt),
    ),
    lastSync: state.lastSync,
    version,
    stale,
  };
}

// Apply the portfolio's selection before deriving entries, solves or URLs.
// Keep discovery and controls available to the owner in Studio.
export function showcaseData(state: State, version: number, now = Date.now()) {
  const data=publicData({ ...state, repos: state.repos.filter(r=>isSelected(r)&&r.approved).map(r=>({...r})) }, version, now);
  for(const repo of data.repos){
    const base=showcase.find(item=>item.name===repo.name)!;
    const addition=featureCopy(repo)[0];
    repo.description=addition?base.intro+' '+addition.site:base.intro;
  }
  data.projectKey=JSON.stringify(data.repos.map(r=>[r.githubId,r.headSha,r.pushedAt,r.features?.map(f=>[f.sha,f.label])]));
  return data;
}
