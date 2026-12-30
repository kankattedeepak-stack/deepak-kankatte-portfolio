import { isSelected, showcase } from './showcase';
import { publicCommits } from './commit-feed';
import { createHash } from 'node:crypto';
import { githubUrl, profile } from './profile';
import { istDate, parseMarker } from './validation';
import type { Entry, Repo, State } from './types';
import {
  ApiFailure,
  Github,
  owner,
  safeName,
  type Commit,
  type Pull,
  type Release,
  type Repository,
  type TreeItem,
} from './github-api';

const sha = /^[a-f0-9]{40}$/;
const segment = encodeURIComponent;
const apiBase = (repo: Repository) => `/repos/${profile.github}/${repo.name}`;
const projectUrl = (repo: Repository) => `${githubUrl}/${repo.name}`;
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function caption(value: unknown, fallback: string, limit = 96) {
  if (typeof value !== 'string') return fallback;
  // Only one plain line is eligible. Never import a message body, email,
  // markup, raw URL, high-entropy-looking token or apparent credential.
  const text = value
    .split(/[\r\n]/, 1)[0]
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim();
  const sensitive =
    /[<>@]|:\/\/|[\w-]{24,}|^(?:diff --git|[-+]{3} )|\b(api.?key|password|secret|token|bearer|credentials?|AKIA[\dA-Z]{16})\b/i;
  if (!text || sensitive.test(text)) return fallback;
  return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
}

function isSame(previous: Repo, remote: Repository) {
  // A recycled name must not inherit the previous repository's approval.
  return previous.name === remote.name && (!previous.githubId || previous.githubId === remote.id);
}

function discover(remote: Repository, previous?: Repo): Repo {
  const old = previous && isSame(previous, remote) ? previous : undefined;
  return {
    name: remote.name,
    githubId: remote.id,
    description: caption(remote.description, '', 190),
    language: caption(remote.language, '', 30),
    pushedAt: remote.pushed_at || '',
    headSha: old?.headSha,
    verifiedAt: new Date().toISOString(),
    approved: old?.approved ?? isSelected({ name: remote.name, githubId: remote.id }),
    featured: old?.featured ?? isSelected({ name: remote.name, githubId: remote.id }),
    hidden: old?.hidden ?? false,
  };
}

function withdraw(state: State, repo: Repo) {
  state.repos = state.repos.filter((r) => r !== repo);
  state.entries = state.entries.filter((e) => e.repo !== repo.name);
  state.solves = state.solves.filter((s) => s.repo !== repo.name);
  if (state.github) {
    delete state.github['files:' + repo.githubId];
    delete state.github['checked:' + repo.githubId];
  }
}

const rank = { push: 1, pr: 2, release: 3 };
const action = { push: 'Pushed code', pr: 'Merged pull request', release: 'Published release' };
type Source = keyof typeof rank;

/** Stable per-day slots make replays and catch-up idempotent, even if the
 * same event arrived with another delivery ID. Prefer the most useful title. */
function record(
  state: State,
  repo: Pick<Repository, 'id' | 'name'>,
  source: Source,
  at: string | null,
  title: string,
  url: string,
) {
  if (!at || !Number.isFinite(Date.parse(at)) || Date.parse(at) > Date.now() + 300000) return;
  const occurredAt = new Date(at).toISOString();
  const date = istDate(new Date(occurredAt));
  const id = `gh:${repo.id}:${date}`;
  const index = state.entries.findIndex((e) => e.id === id);
  const before = state.entries[index];
  if (before?.source) {
    if (rank[before.source] > rank[source]) return;
    if (before.source === source && (before.occurredAt ?? '') + before.url > occurredAt + url) return;
  }
  const entry: Entry = {
    id,
    date,
    category: 'projects',
    repo: repo.name,
    source,
    occurredAt,
    url,
    published: true,
    title: caption(title, 'Updated ' + repo.name),
    body: repo.name + ' · ' + action[source],
  };
  if (index === -1) state.entries.push(entry);
  else state.entries[index] = entry;
}

function addPull(state: State, repo: Repository, pull: Pull) {
  if (!owner(pull.user) || !Number.isSafeInteger(pull.number)) return;
  record(state, repo, 'pr', pull.merged_at, pull.title, projectUrl(repo) + '/pull/' + pull.number);
}
function addRelease(state: State, repo: Repository, item: Release) {
  if (!owner(item.author) || item.draft !== false || !item.tag_name) return;
  const url = projectUrl(repo) + '/releases';
  const tag = caption(item.tag_name, '');
  record(
    state,
    repo,
    'release',
    item.published_at,
    item.name || tag,
    tag && tag !== '.' && tag !== '..' && tag === item.tag_name ? url + '/tag/' + segment(tag) : url,
  );
}

function solutionsRepo(repo: Repository) {
  return sameName(repo.name, process.env.SOLUTIONS_REPO?.trim() ?? '');
}

/** Read only regular source files on the selected branch. Store a digest for
 * processed paths, including unmarked files, so catch-up only reads new blobs. */
async function solutions(api: Github, state: State, repo: Repository, head: Commit | undefined) {
  const base = apiBase(repo);
  const dir = (process.env.SOLUTIONS_DIR?.trim() || 'solutions').replace(/\/+$/, '');
  if (!dir.split('/').every(safeName))
    throw new ApiFailure('Check SOLUTIONS_DIR. Use a relative folder name.');
  if (head && (!sha.test(head.sha) || !sha.test(head.commit.tree.sha)))
    throw new ApiFailure('Unexpected GitHub tree.');
  const tree = head
    ? await api.read<{ tree: TreeItem[]; truncated: boolean }>(
        base + '/git/trees/' + head.commit.tree.sha + '?recursive=1',
      )
    : { tree: [], truncated: false };
  if (tree.truncated)
    throw new ApiFailure('GitHub truncated the solutions tree. Use a smaller dedicated repository.');
  const files = new Map<string, TreeItem>();
  for (const item of tree.tree) {
    if (item.type !== 'blob' || !['100644', '100755'].includes(item.mode) || !sha.test(item.sha)) continue;
    if (
      !item.path.startsWith(dir + '/') ||
      !/\.(?:cc|cpp|cxx|c|hpp|java|py|js|ts|go|rs|kt|cs|sql)$/i.test(item.path)
    )
      continue;
    if ((item.size ?? Infinity) > 128 * 1024 || item.path.includes('@')) continue;
    if (item.path.split('/').some((part) => !part || part === '.' || part === '..')) continue;
    files.set(createHash('sha256').update(item.path).digest('hex').slice(0, 24), item);
  }
  state.github ??= {};
  const cacheKey = 'files:' + repo.id;
  const cache = (state.github[cacheKey] ??= {}) as Record<string, string>;
  for (const key of Object.keys(cache)) if (!files.has(key)) delete cache[key];
  state.solves = state.solves.filter((s) => s.repo !== repo.name || files.has(s.id.split(':')[2]));
  if (!head) return;
  for (const [key, item] of files) {
    if (cache[key] === item.sha) continue;
    const path = item.path.split('/').map(segment).join('/');
    const prefix = `gh:${repo.id}:${key}:`;
    const edits = await api.read<Commit[]>(
      base + '/commits?per_page=1&sha=' + head.sha + '&path=' + segment(item.path),
    );
    if (edits[0] && owner(edits[0].author)) {
      const blob = await api.read<{ content: string; encoding: string }>(base + '/git/blobs/' + item.sha);
      if (blob.encoding !== 'base64') throw new ApiFailure('Unexpected GitHub file encoding.');
      const content = Buffer.from(blob.content, 'base64').toString('utf8');
      state.solves = state.solves.filter((s) => !s.id.startsWith(prefix));
      const recorded = new Set<string>();
      for (const line of content.split(/\r?\n/)) {
        if (line.length > 512 || !line.includes('@solved')) continue;
        const solve = parseMarker(line);
        if (!solve || !caption(solve.title, '') || !solve.topics.every((t) => caption(t, ''))) continue;
        const id = prefix + solve.problem + ':' + solve.date;
        if (recorded.has(id)) continue;
        recorded.add(id);
        state.solves.push({
          ...solve,
          id,
          repo: repo.name,
          url: projectUrl(repo) + '/blob/' + head.sha + '/' + path,
        });
      }
    } else {
      state.solves = state.solves.filter((s) => !s.id.startsWith(prefix));
    }
    cache[key] = item.sha;
  }
}

async function commits(api: Github, state: State, repo: Repository, branch: string) {
  const base = apiBase(repo);
  let items: Commit[];
  try {
    items = await api.read<Commit[]>(base + '/commits?per_page=100&sha=' + segment(branch));
  } catch (error) {
    if (error instanceof ApiFailure && error.status === 409)
      items = []; // Empty repository.
    else throw error;
  }
  if (branch===repo.default_branch) {
    const cfg=state.repos.find(r=>isSame(r,repo));
    if (cfg) cfg.headSha=items[0] && sha.test(items[0].sha) ? items[0].sha : undefined;
  }
  for (const item of items) {
    if (!owner(item.author) || !sha.test(item.sha)) continue;
    record(
      state,
      repo,
      'push',
      item.commit.author.date,
      item.commit.message,
      projectUrl(repo) + '/commit/' + item.sha,
    );
  }
  if (solutionsRepo(repo) && branch === repo.default_branch) await solutions(api, state, repo, items[0]);
}

async function syncFeeds(before:State) {
  const state=structuredClone(before);
  state.lastAttempt=new Date().toISOString();
  let complete=true;
  for(const item of showcase){
    const old=state.repos.find(r=>r.name===item.name && r.githubId===item.githubId);
    try {
      const result=await publicCommits(item,old);
      if(!result){ if(old)withdraw(state,old); continue; }
      const {repo,updates}=result;
      if(old)Object.assign(old,repo);
      else state.repos.push(repo);
      if(!repo.approved || repo.hidden)continue;
      for(const change of updates){
        if(change.mine)record(state,{id:item.githubId,name:item.name},'push',change.at,change.title,
          githubUrl+'/'+item.name+'/commit/'+change.sha);
      }
    } catch(e){
      complete=false;
      console.warn('Commit feed unavailable',item.name,e instanceof Error?e.message.slice(0,70):'unknown');
    }
  }
  if(complete){
    state.lastSync=new Date().toISOString();
    delete state.syncError;
  } else state.syncError='GitHub refresh delayed. Last verified activity is retained.';
  return state;
}

/** Discovery is anonymous, even if the optional read-only token has been
 * configured. Only approved public projects are eligible for activity. */
export async function syncGithub(before: State): Promise<State> {
  const state = structuredClone(before);
  const backoff=Number(state.github?.restAfter ?? 0);
  if(!process.env.GITHUB_TOKEN && (backoff > Date.now() ||
    (before.syncError?.startsWith('GitHub rate limit') && !backoff))) {
    state.github ??= {};
    if(!backoff)state.github.restAfter=Date.now()+3600000;
    return syncFeeds(state);
  }
  const api = new Github();
  state.lastAttempt = new Date().toISOString();
  try {
    const projects = (await api.projects()).filter(r=>isSelected({name:r.name,githubId:r.id}));
    for (const old of state.repos) {
      if (!projects.some((remote) => isSame(old, remote))) withdraw(state, old);
    }
    state.repos = projects.map((remote) =>
      discover(
        remote,
        state.repos.find((r) => isSame(r, remote)),
      ),
    );
    const metadata = (state.github ??= {});
    const checked = (repo: Repository) => Number(metadata['checked:' + repo.id] || 0);
    // Rotate projects so one large import won't starve the rest at a quota boundary.
    for (const repo of projects.sort((a, b) => checked(a) - checked(b))) {
      const config = state.repos.find((r) => isSame(r, repo));
      if (!config?.approved || config.hidden) continue;
      metadata['checked:' + repo.id] = Date.now();
      if (!solutionsRepo(repo)) {
        state.solves = state.solves.filter((s) => s.repo !== repo.name);
        delete metadata['files:' + repo.id];
      }
      const base = apiBase(repo);
      try {
        await commits(api, state, repo, repo.default_branch);
        const pulls = await api.read<Pull[]>(
          base + '/pulls?state=closed&sort=updated&direction=desc&per_page=100',
        );
        for (const pull of pulls) addPull(state, repo, pull);
        const releases = await api.read<Release[]>(base + '/releases?per_page=100');
        for (const item of releases) addRelease(state, repo, item);
      } catch (error) {
        // Recheck if a repository changed visibility during this run.
        if (error instanceof ApiFailure && [301, 404, 410, 451].includes(error.status)) {
          const current = await api.project(repo.name);
          if (!current || current.id !== repo.id) {
            withdraw(state, config);
            continue;
          }
        }
        throw error;
      }
    }
    state.lastSync = new Date().toISOString();
    delete state.syncError;
  } catch (error) {
    if(error instanceof ApiFailure && [403,429].includes(error.status)) {
      state.github ??= {};
      state.github.restAfter=Date.now()+3600000;
      return syncFeeds(state);
    }
    state.syncError =
      error instanceof ApiFailure ? error.message : 'GitHub returned unexpected data. Try again later.';
  }
  return state;
}

type Payload = {
  repository: Repository;
  action?: string;
  ref?: string;
  deleted?: boolean;
  pull_request?: Pull & { merged: boolean };
  release?: Release;
};

export async function authenticateWebhook(raw: string, headers: Headers) {
  const { verify } = await import('@octokit/webhooks-methods');
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  const signature = headers.get('x-hub-signature-256');
  if (
    !secret ||
    !signature ||
    !/^sha256=[a-f0-9]{64}$/.test(signature) ||
    !(await verify(secret, raw, signature))
  ) {
    throw new Error('Invalid signature.');
  }
  const event = headers.get('x-github-event') || '';
  const delivery = headers.get('x-github-delivery') || '';
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(delivery)) throw new Error('Invalid delivery.');
  if (!['push', 'pull_request', 'release', 'repository', 'ping'].includes(event)) {
    throw new Error('Unexpected event.');
  }
  return async function applyTo(before: State): Promise<State> {
    if (before.deliveries.includes(delivery) || event === 'ping') return before;
    const payload = JSON.parse(raw) as Payload;
    const incoming = payload.repository;
    if (!incoming || !safeName(incoming.name) || !Number.isSafeInteger(incoming.id))
      throw new Error('Invalid repository.');
    const state = structuredClone(before);
    const old = state.repos.find(
      (r) => r.githubId === incoming.id || (!r.githubId && r.name === incoming.name),
    );
    const removed =
      event === 'repository' &&
      ['deleted', 'privatized', 'archived', 'transferred', 'renamed'].includes(payload.action || '');
    if (!owner(incoming.owner) && !(removed && old?.githubId === incoming.id))
      throw new Error('Unexpected owner.');
    state.deliveries = [delivery, ...state.deliveries.slice(0, 511)];
    // Withdraw immediately, even when GitHub's API is down. Re-check all other
    // events against the anonymous public endpoint to defeat late deliveries.
    if (removed || incoming.private || incoming.archived || incoming.fork) {
      if (old) withdraw(state, old);
      return state;
    }
    const api = new Github(true);
    const repo = await api.project(incoming.name);
    if (!repo || repo.id !== incoming.id || repo.name !== incoming.name) {
      if (old) withdraw(state, old);
      return state;
    }
    for (const previous of state.repos) {
      if ((previous.name === repo.name || previous.githubId === repo.id) && !isSame(previous, repo))
        withdraw(state, previous);
    }
    const config = discover(repo, old);
    state.repos = [...state.repos.filter((r) => !isSame(r, repo)), config];
    if (!config.approved || config.hidden) return state;
    if (event === 'push' && !payload.deleted && payload.ref?.startsWith('refs/heads/')) {
      const branch = payload.ref.slice('refs/heads/'.length);
      if (branch) await commits(api, state, repo, branch);
    } else if (event === 'pull_request' && payload.action === 'closed' && payload.pull_request?.merged) {
      addPull(state, repo, payload.pull_request);
    } else if (event === 'release' && payload.action === 'published' && payload.release) {
      addRelease(state, repo, payload.release);
    }
    return state;
  };
}
export async function handleWebhook(before: State, raw: string, headers: Headers): Promise<State> {
  const applyTo = await authenticateWebhook(raw, headers);
  return applyTo(before);
}
