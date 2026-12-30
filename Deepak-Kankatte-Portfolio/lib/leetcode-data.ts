import { leetcodeUsername } from './profile';
import initial from './leetcode-snapshot.json';
import type { LeetCodeSnapshot } from './leetcode-query';

// A profile change must never display the previous owner's offline numbers.
export function latestProgress(...options: (LeetCodeSnapshot | null | undefined)[]) {
  let latest: LeetCodeSnapshot | null = null;
  for (const value of options) {
    if (value?.username === leetcodeUsername && (!latest || value.checkedAt > latest.checkedAt))
      latest = value;
  }
  return latest;
}
export const bundledProgress = latestProgress(initial);
