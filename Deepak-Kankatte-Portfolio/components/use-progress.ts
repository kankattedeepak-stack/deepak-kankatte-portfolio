'use client';
import { useEffect, useState } from 'react';
import { latestProgress } from '@/lib/leetcode-data';
import { leetcodeUsername } from '@/lib/profile';
import type { LeetCodeSnapshot } from '@/lib/leetcode-query';

type Status = 'checking' | 'checked' | 'delayed' | 'preview';
export function useProgress(initial: LeetCodeSnapshot | null) {
  const [last, setLast] = useState(initial);
  const [status, setStatus] = useState<Status>('checking');
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    let started = 0;
    const check = async () => {
      if (busy || document.hidden || Date.now() - started < 1500) return;
      busy = true;
      started = Date.now();
      try {
        const response = await fetch('/api/leetcode', {
          cache: 'no-store',
          credentials: 'omit',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]),
        });
        if (!response.ok) throw new Error();
        const { snapshot, stale } = (await response.json()) as { snapshot: LeetCodeSnapshot | null, stale: boolean };
        if (snapshot?.username !== leetcodeUsername) throw new Error();
        if (!controller.signal.aborted) {
          setLast((previous) => latestProgress(previous, snapshot));
          setStatus(stale ? 'delayed' : 'checked');
        }
      } catch {
        if (!controller.signal.aborted) setStatus('delayed');
      } finally {
        busy = false;
      }
    };
    void check();
    const timer = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
    };
  }, []);
  return { snapshot: latestProgress(last, initial), status };
}
