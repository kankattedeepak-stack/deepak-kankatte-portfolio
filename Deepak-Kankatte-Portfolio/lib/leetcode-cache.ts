import { isDeepStrictEqual } from 'node:util';
import { bundledProgress, latestProgress } from './leetcode-data';
import { fetchLeetCode, type LeetCodeSnapshot } from './leetcode-query';
import { leetcodeUsername } from './profile';
import type { State } from './types';

// Keep a successful timestamp for the daily checkpoint. Ordinary page views
// only change the database revision when the profile content actually changes.
export function recordProgress(state: State, fresh: LeetCodeSnapshot, checkpoint = false): State {
  const saved = latestProgress(state.leetcode, bundledProgress);
  if (latestProgress(saved, fresh) !== fresh) return state;
  if (!checkpoint && saved && isDeepStrictEqual({ ...saved, checkedAt: fresh.checkedAt }, fresh))
    return state;
  return { ...state, leetcode: fresh };
}

type Result = { snapshot: LeetCodeSnapshot | null; stale: boolean };
export function createProgressReader(read = () => fetchLeetCode(leetcodeUsername), clock = Date.now) {
  let pending: Promise<Result> | undefined;
  let nextCheck = 0;
  let last: Result = { snapshot: bundledProgress, stale: true };
  let failures = 0;
  return function refresh(): Promise<Result> {
    if (pending) return pending;
    if (clock() < nextCheck) return Promise.resolve(last);
    pending = Promise.resolve()
      .then(read)
      .then((snapshot) => {
        if (snapshot.username !== leetcodeUsername) throw new Error('Profile mismatch');
        failures = 0;
        last = { snapshot, stale: false };
        nextCheck = clock() + 30_000;
        return last;
      })
      .catch(() => {
        last = { snapshot: last.snapshot, stale: true };
        nextCheck = clock() + Math.min(300_000, 45_000 * 2 ** failures);
        failures = Math.min(3, failures + 1);
        return last;
      })
      .finally(() => {
        pending = undefined;
      });
    return pending;
  };
}
export const refreshProgress = createProgressReader();
