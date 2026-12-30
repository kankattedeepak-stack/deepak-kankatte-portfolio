/**
 * All origins and routes below are chosen by the server. In particular, never
 * send an access token to an arbitrary URL supplied in a webhook or Link header.
 */
import { profile } from './profile';

export class ApiFailure extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

export type User = { id: number; login: string; type?: string } | null;
export type Repository = {
  id: number;
  name: string;
  owner: User;
  private: boolean;
  visibility?: string;
  archived: boolean;
  fork: boolean;
  disabled?: boolean;
  default_branch: string;
  description?: string | null;
  language?: string | null;
  pushed_at: string;
};
export type Commit = {
  sha: string;
  author: User;
  commit: { author: { date: string }; message: string; tree: { sha: string } };
};
export type Pull = { number: number; user: User; title: string; merged_at: string | null };
export type Release = {
  id: number;
  tag_name: string;
  author: User;
  name?: string;
  draft: boolean;
  published_at: string | null;
};
export type TreeItem = { path: string; type: string; sha: string; size?: number; mode: string };

export function owner(user: User) {
  return (
    user?.id === profile.githubId &&
    user.login.toLowerCase() === profile.github.toLowerCase() &&
    user.type !== 'Bot'
  );
}
export function safeName(value: unknown): value is string {
  return (
    typeof value === 'string' && /^[a-zA-Z0-9_.-]{1,100}$/.test(value) && value !== '.' && value !== '..'
  );
}
export function publicProject(repo: Repository) {
  return (
    safeName(repo.name) &&
    owner(repo.owner) &&
    Number.isSafeInteger(repo.id) &&
    repo.id > 0 &&
    repo.private === false &&
    (!repo.visibility || repo.visibility === 'public') &&
    repo.archived === false &&
    repo.fork === false &&
    !repo.disabled
  );
}

const interrupted = "GitHub didn't respond in time. Run sync again.";
const quota = 'GitHub rate limit or access restriction. Check the public read-only token and retry later.';
const paused = 'Sync paused at its request or time limit. Run sync again to continue.';
const unavailable = "GitHub couldn't finish this request. Try a sync later.";

/** Bounded, sequential reads to avoid bursts. Retry transient failures once.
 * Never retry a 403, a 429 or an explicit Retry-After within this invocation. */
export class Github {
  private readonly token = process.env.GITHUB_TOKEN?.trim();
  private remaining = this.token ? 130 : 40;
  private readonly deadline: number;

  constructor(forHook = false) {
    this.deadline = Date.now() + (forHook ? 7800 : 44000);
  }

  async read<T>(path: string, anonymous = false): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'daily-build-portfolio',
      'X-GitHub-Api-Version': '2026-03-10',
    };
    if (!anonymous && this.token) headers.Authorization = 'Bearer ' + this.token;
    for (let n = 0; n < 2; n++) {
      if (this.deadline - Date.now() < 300 || --this.remaining < 0) throw new ApiFailure(paused);
      if (n === 1) await new Promise((resolve) => setTimeout(resolve, 250));
      try {
        const response = await fetch('https://api.github.com' + path, {
          headers,
          redirect: 'manual',
          cache: 'no-store',
          signal: AbortSignal.timeout(Math.max(1, Math.min(7000, this.deadline - Date.now()))),
        });
        if (!response.ok) {
          const status = response.status;
          await response.body?.cancel();
          if (status === 403 || status === 429 || response.headers.has('retry-after')) {
            throw new ApiFailure(quota, status);
          }
          if (status >= 500 && !n) continue;
          throw new ApiFailure(
            status === 401 ? 'Check the GitHub public read-only token.' : unavailable,
            status,
          );
        }
        if (response.headers.get('x-ratelimit-remaining') === '0') this.remaining = 0;
        return (await response.json()) as T;
      } catch (error) {
        if (error instanceof ApiFailure) throw error;
        if (n) throw new ApiFailure(interrupted);
      }
    }
    throw new ApiFailure(interrupted);
  }

  async projects() {
    const repos: Repository[] = [];
    for (let page = 1; ; page++) {
      const batch = await this.read<Repository[]>(
        `/users/${profile.github}/repos?type=owner&per_page=100&page=${page}`,
        true,
      );
      if (!Array.isArray(batch)) throw new ApiFailure(unavailable);
      repos.push(...batch.filter(publicProject));
      if (batch.length < 100) return repos;
    }
  }

  async project(name: string) {
    if (!safeName(name)) throw new ApiFailure('Invalid GitHub project.');
    try {
      const repo = await this.read<Repository>(`/repos/${profile.github}/${name}`, true);
      return publicProject(repo) ? repo : null;
    } catch (error) {
      // Do not follow transfers, and never treat a service outage as deletion.
      if (error instanceof ApiFailure && [301, 302, 307, 308, 404, 410, 451].includes(error.status))
        return null;
      throw error;
    }
  }
}
