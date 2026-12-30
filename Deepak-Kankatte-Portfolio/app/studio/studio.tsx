'use client';
import { isSelected } from '@/lib/showcase';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, LockKeyhole, RotateCw, X } from 'lucide-react';
import type { Category, Entry, Repo, Solve, State } from '../../lib/types';
import { githubUrl } from '../../lib/profile';
import { TTL } from '../../lib/public-data';
import css from './studio.module.css';

type Mode = 'hosted' | 'disabled';
interface Session {
  state: State;
  version: number;
  mode: Mode;
  webhook: boolean;
  cron: boolean;
  solutions: string;
}
type Change =
  | { action: 'entry'; entry: Entry }
  | { action: 'solve'; solve: Solve }
  | { action: 'csv'; csv: string }
  | { action: 'deleteEntry' | 'deleteSolve'; id: string }
  | { action: 'repo'; repo: Repo }
  | { action: 'sync' };
type Save = (change: Change, message: string) => Promise<boolean>;
type Message = { text: string; error?: boolean; conflict?: boolean };

const categories: Record<Category, string> = {
  projects: 'Projects',
  dsa: 'DSA',
  learning: 'Learning',
  hackathons: 'Hackathons',
  linkedin: 'LinkedIn',
};
const today = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const dateLabel = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const compareDates = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);
const json = { 'Content-Type': 'application/json' };
const networkError = 'Could not reach the server. Check your connection and try again.';
function safePreview(url?: string) {
  if (!url) return;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return parsed.href;
  } catch {
    /* A partial URL is normal while typing. */
  }
}

export default function Studio() {
  const [session, setSession] = useState<Session>();
  const [mode, setMode] = useState<Mode>();
  const [message, setMessage] = useState<Message>();
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState('Notes');

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/studio', { cache: 'no-store', signal });
      const data = (await res.json()) as Session & { error?: string };
      if (signal?.aborted) return;
      if (res.status === 401) {
        setSession(undefined);
        setMode(data.mode || 'disabled');
      } else if (res.ok) {
        setSession(data);
        setMode(data.mode);
        setMessage(undefined);
      } else {
        setMessage({ error: true, text: data.error || 'Cannot open studio.' });
      }
    } catch {
      if (!signal?.aborted) setMessage({ error: true, text: networkError });
    }
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    queueMicrotask(() => {
      if (!abort.signal.aborted) void load(abort.signal);
    });
    return () => abort.abort();
  }, [load]);

  useEffect(() => {
    if (!message || message.error || busy) return;
    const timeout = setTimeout(() => setMessage(undefined), 5000);
    return () => clearTimeout(timeout);
  }, [message, busy]);

  const save: Save = async (change, text) => {
    if (busy || !session) return false;
    setBusy(true);
    setMessage({ text: change.action === 'sync' ? 'Checking GitHub…' : 'Saving…' });
    try {
      const res = await fetch('/api/studio', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({ ...change, version: session.version }),
      });
      const data = (await res.json()) as Session & { error?: string };
      if (res.status === 401) {
        setSession(undefined);
        setMessage({ error: true, text: 'Your session expired. Please sign in again.' });
      } else if (res.status === 409) {
        setMessage({
          error: true,
          conflict: true,
          text: 'The log changed elsewhere. Reload the list and review your edits before saving again.',
        });
      } else if (!res.ok) {
        setMessage({ error: true, text: data.error || 'Could not save your changes.' });
      } else {
        setSession(data);
        if (change.action === 'sync' && data.state.syncError) {
          setMessage({ error: true, text: data.state.syncError });
        } else setMessage({ text });
        return true;
      }
    } catch {
      setMessage({ error: true, text: networkError });
    } finally {
      setBusy(false);
    }
    return false;
  };
  const notice = message && (
    <div className={css.notice} role={message.error ? 'alert' : 'status'}>
      {message.text}{' '}
      {message.conflict && (
        <button className={css.reload} onClick={() => void load()}>
          Reload list
        </button>
      )}
      {!busy && (
        <button className={css.close} onClick={() => setMessage(undefined)} aria-label="Dismiss message">
          <X size={16} />
        </button>
      )}
    </div>
  );

  return (
    <main className={css.shell}>
      <div className={css.inner}>
        <header className={css.bar}>
          <div className={css.brand}>
            <span className={css.stamp}>DK</span> Studio
          </div>
          <div className={css.actions}>
            <Link href="/" target="_blank" rel="noopener">
              View site <ArrowUpRight style={{ display: 'inline' }} size={14} />
            </Link>
            {session && (
              <a className={css.quiet} target="_top" href="/signout-with-chatgpt?return_to=%2F">Sign out</a>
            )}
          </div>
        </header>
        {!session ? (
          <section className={css.signin}>
            {notice}
            {!mode ? (
              message ? (
                <button className={css.button} onClick={() => void load()}>
                  Retry
                </button>
              ) : (
                <p role="status">Opening studio…</p>
              )
            ) : (
              <div className={css.paper + ' ' + css.stack}>
                <span className={css.kicker}>The Daily Build</span>
                <h1>Private studio</h1>
                <p className={css.muted}>Only the portfolio owner can manage projects and work notes.</p>
                <a className={css.button} href="/signin-with-chatgpt?return_to=%2Fstudio" target="_top">
                  <LockKeyhole size={16}/> Sign in with ChatGPT</a>
                <Link className={css.quiet} href="/">Go to the portfolio</Link>
              </div>
            )}
          </section>
        ) : (
          <>
            <div className={css.heading + ' ' + css.compact}>
              <span className={css.kicker}>
                Owner access
              </span>
              <h1>The Daily Build</h1>
            </div>
            <nav className={css.tabs} aria-label="Studio sections">
              {['Notes', 'Practice', 'GitHub'].map((title) => (
                <button
                  key={title}
                  className={css.tab}
                  aria-pressed={panel === title}
                  onClick={() => {
                    setPanel(title);
                    if (!busy) setMessage(undefined);
                  }}
                >
                  {title}
                </button>
              ))}
            </nav>
            {notice}
            <fieldset disabled={busy} aria-busy={busy}>
              <div hidden={panel !== 'Notes'}>
                <Notes entries={session.state.entries} save={save} />
              </div>
              <div hidden={panel !== 'Practice'}>
                <Practice solves={session.state.solves} save={save} />
              </div>
              <div hidden={panel !== 'GitHub'}>
                <GitHub session={session} save={save} />
              </div>
            </fieldset>
          </>
        )}
      </div>
    </main>
  );
}

function Notes({ entries, save }: { entries: Entry[]; save: Save }) {
  const fresh = (): Entry => ({
    id: '',
    date: today(),
    category: 'learning',
    title: '',
    body: '',
    url: '',
    published: false,
  });
  const [entry, set] = useState(fresh);
  const [draftsOnly, toggle] = useState(false);
  const patch = (values: Partial<Entry>) => set((old) => ({ ...old, ...values }));
  const linkedin = entry.category === 'linkedin';
  const list = entries.filter((e) => !e.repo && (!draftsOnly || !e.published)).sort(compareDates);
  const link = safePreview(entry.url);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const button = (e.nativeEvent as SubmitEvent).submitter;
    const published = button?.getAttribute('value') !== 'draft';
    const text = published
      ? entry.published
        ? 'Changes published.'
        : 'Note published.'
      : entry.published
        ? 'Unpublished and saved in drafts.'
        : 'Draft saved.';
    if (await save({ action: 'entry', entry: { ...entry, published } }, text)) set(fresh());
  }
  async function remove() {
    if (
      confirm('Delete this note permanently?') &&
      (await save({ action: 'deleteEntry', id: entry.id }, 'Note deleted.'))
    )
      set(fresh());
  }
  function edit(item: Entry) {
    set(item);
    document.getElementById('headline')?.focus();
  }
  return (
    <div className={css.split}>
      <form className={css.paper + ' ' + css.stack} onSubmit={submit}>
        <div className={css.row}>
          <h2>{entry.id ? 'Edit note' : 'New note'}</h2>
          {entry.id && (
            <button type="button" className={css.quiet} onClick={() => set(fresh())}>
              Cancel
            </button>
          )}
        </div>
        <label>
          Headline
          <input
            id="headline"
            value={entry.title}
            required
            maxLength={140}
            placeholder="What did you work on?"
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <div className={css.pair}>
          <label>
            Category
            <select value={entry.category} onChange={(e) => patch({ category: e.target.value as Category })}>
              {Object.entries(categories).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date (IST)
            <input
              type="date"
              required
              min="2000-01-01"
              max={today()}
              value={entry.date}
              onChange={(e) => patch({ date: e.target.value })}
            />
          </label>
        </div>
        <label>
          Details (optional)
          <textarea
            value={entry.body}
            maxLength={2500}
            placeholder="What changed? What would you try next?"
            onChange={(e) => patch({ body: e.target.value })}
          />
        </label>
        <label>
          {linkedin ? 'LinkedIn post URL' : 'Source URL (optional)'}
          <input
            type="url"
            inputMode="url"
            maxLength={512}
            placeholder={linkedin ? 'https://www.linkedin.com/posts/…' : 'https://'}
            required={linkedin}
            value={entry.url ?? ''}
            onChange={(e) => patch({ url: e.target.value })}
          />
        </label>
        <details>
          <summary>Preview</summary>
          <div className={css.preview + ' ' + css.compact}>
            <span className={css.tag}>
              {entry.date} / {categories[entry.category]}
            </span>
            <h3>{entry.title || 'Your headline'}</h3>
            <p>{entry.body}</p>
            {link && (
              <a href={link} target="_blank" rel="noopener noreferrer">
                {linkedin ? 'Read on LinkedIn' : 'View source'}{' '}
                <ArrowUpRight style={{ display: 'inline' }} size={15} />
              </a>
            )}
          </div>
        </details>
        <div className={css.actions + ' ' + css.submit}>
          <button className={css.button} value="publish">
            {entry.published ? 'Save changes' : 'Publish'}
          </button>
          <button className={css.quiet} value="draft">
            {entry.published ? 'Unpublish' : 'Save draft'}
          </button>
          {entry.id && (
            <button className={css.danger} type="button" onClick={remove}>
              Delete
            </button>
          )}
        </div>
      </form>
      <section className={css.stack}>
        <div className={css.row}>
          <h2>My notes</h2>
          <label className={css.check}>
            <input type="checkbox" checked={draftsOnly} onChange={(e) => toggle(e.target.checked)} /> Drafts
            only
          </label>
        </div>
        {list.length ? (
          <ul className={css.feed}>
            {list.map((item) => (
              <li className={css.item} key={item.id}>
                <div>
                  <div className={css.tag}>
                    {dateLabel(item.date)} · {categories[item.category]} ·{' '}
                    {item.published ? 'Public' : <span className={css.draft}>Draft</span>}
                  </div>
                  <strong>{item.title}</strong>
                </div>
                <button type="button" className={css.quiet} onClick={() => edit(item)}>
                  Edit
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={css.muted}>{draftsOnly ? 'No drafts.' : 'Your saved notes will appear here.'}</p>
        )}
      </section>
    </div>
  );
}

function Practice({ solves, save }: { solves: Solve[]; save: Save }) {
  const fresh = (): Solve => ({
    id: '',
    title: '',
    problem: 0,
    date: today(),
    difficulty: 'Easy',
    topics: [],
    url: '',
  });
  const [solve, set] = useState(fresh);
  const [topics, setTopics] = useState('');
  const [csv, setCSV] = useState('');
  const [fileError, setFileError] = useState('');
  const [query, setQuery] = useState('');
  const patch = (values: Partial<Solve>) => set((old) => ({ ...old, ...values }));
  const list = solves
    .filter((item) =>
      [item.title, item.problem, ...item.topics].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(compareDates);
  function edit(item = fresh()) {
    set(item.recordedOnly ? { ...item, date: '', recordedOnly: undefined } : item);
    setTopics(item.topics.join(', '));
    if (item.id) document.getElementById('problem')?.focus();
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const tags = topics
      .split(/[,|]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (await save({ action: 'solve', solve: { ...solve, topics: tags } }, 'Solve saved.')) edit();
  }
  async function remove() {
    if (
      confirm('Delete this solve from the log?') &&
      (await save({ action: 'deleteSolve', id: solve.id }, 'Solve deleted.'))
    )
      edit();
  }
  async function selectFile(file?: File) {
    if (!file) return;
    setFileError('');
    if (file.size > 200_000) {
      setFileError('This file is too large. Split it into smaller files.');
      setCSV('');
      return;
    }
    try {
      setCSV(await file.text());
    } catch {
      setFileError('Cannot open this file. Paste the rows below instead.');
    }
  }
  async function importRows(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await save({ action: 'csv', csv }, 'CSV imported.')) {
      setCSV('');
      setFileError('');
      form.reset();
    }
  }
  return (
    <div className={css.split}>
      <section className={css.stack}>
        <form className={css.paper + ' ' + css.stack} onSubmit={submit}>
          <div className={css.row}>
            <h2>{solve.id ? 'Edit solve' : 'Log a solve'}</h2>
            {solve.id && (
              <button className={css.quiet} type="button" onClick={() => edit()}>
                Cancel
              </button>
            )}
          </div>
          <p className={css.muted}>
            Practice updates your totals automatically from LeetCode. Use this optional log to add topics,
            dates and source links for accepted solutions. Entries here never change your totals.
          </p>
          <div className={css.pair}>
            <label>
              Problem ID
              <input
                id="problem"
                type="number"
                inputMode="numeric"
                min="1"
                max="999999"
                step="1"
                required
                value={solve.problem || ''}
                placeholder="560"
                onChange={(e) => patch({ problem: Number(e.target.value) })}
              />
            </label>
            <label>
              Difficulty
              <select
                value={solve.difficulty}
                onChange={(e) => patch({ difficulty: e.target.value as Solve['difficulty'] })}
              >
                {['Easy', 'Medium', 'Hard'].map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Problem title
            <input
              required
              value={solve.title}
              maxLength={140}
              placeholder="Subarray Sum Equals K"
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          {solves.some((s) => s.id === solve.id && s.recordedOnly) && (
            <p className={css.muted}>
              This was logged without a solve date. Enter the actual date to save your changes.
            </p>
          )}
          <label>
            Solved on (IST)
            <input
              type="date"
              required
              min="2000-01-01"
              max={today()}
              value={solve.date}
              onChange={(e) => patch({ date: e.target.value })}
            />
          </label>
          <label>
            Topics (comma separated)
            <input
              value={topics}
              placeholder="prefix-sum, hash-map"
              onChange={(e) => setTopics(e.target.value)}
            />
          </label>
          <label>
            Solution URL (optional)
            <input
              type="url"
              inputMode="url"
              maxLength={512}
              value={solve.url ?? ''}
              placeholder="https://"
              onChange={(e) => patch({ url: e.target.value })}
            />
          </label>
          <div className={css.actions}>
            <button className={css.button}>{solve.id ? 'Save changes' : 'Publish solve'}</button>
            {solve.id && (
              <button className={css.danger} type="button" onClick={remove}>
                Delete
              </button>
            )}
          </div>
        </form>
        <details className={css.paper}>
          <summary>Import solves from CSV</summary>
          <form className={css.stack} onSubmit={importRows}>
            <p className={css.muted}>
              Include this header. Use Indian dates, separate topics with a pipe, and leave the final column
              blank if there is no link. Up to 500 rows and 200 KB per import.
            </p>
            <code>
              {'problem,title,difficulty,topics,date,url\n560,Subarray Sum Equals K,Medium,prefix-sum|hash-map,' +
                today() +
                ','}
            </code>
            <label>
              Choose a file
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void selectFile(e.target.files?.[0])}
              />
            </label>
            {fileError && (
              <p role="alert" className={css.draft}>
                {fileError}
              </p>
            )}
            <label>
              Review or paste CSV
              <textarea
                required
                rows={6}
                value={csv}
                onChange={(e) => {
                  setCSV(e.target.value);
                  setFileError('');
                }}
              />
            </label>
            <button className={css.button} disabled={!csv.trim()}>
              Import and publish
            </button>
          </form>
        </details>
      </section>
      <section className={css.stack}>
        <h2>Problem log</h2>
        <input
          type="search"
          aria-label="Search practice history"
          placeholder="Search by ID, topic or name"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {list.length ? (
          <ul className={css.feed}>
            {list.map((item) => (
              <li className={css.item} key={item.id}>
                <div>
                  <div className={css.tag}>
                    {item.recordedOnly ? 'Logged only · ' : ''}
                    {dateLabel(item.date)} · {item.difficulty}
                    {item.repo && ' · GitHub'}
                  </div>
                  <strong>
                    {item.problem}. {item.title}
                  </strong>
                </div>
                {!item.repo && (
                  <button type="button" className={css.quiet} onClick={() => edit(item)}>
                    Edit
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={css.muted}>{query ? 'No matches.' : 'Log your first accepted solution above.'}</p>
        )}
        {solves.some((item) => item.repo) && (
          <p className={css.muted}>Update imported solves in your GitHub solutions folder.</p>
        )}
      </section>
    </div>
  );
}

function GitHub({ session, save }: { session: Session; save: Save }) {
  const { repos, lastSync, syncError } = session.state;
  const [openedAt] = useState(() => Date.now());
  const [query, setQuery] = useState('');
  const list = repos
    .filter(isSelected)
    .filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (repo: Repo, field: 'approved' | 'hidden' | 'featured') =>
    save({ action: 'repo', repo: { ...repo, [field]: !repo[field] } }, 'Repository settings saved.');
  return (
    <section className={css.stack}>
      <div className={css.paper + ' ' + css.stack}>
        <div className={css.row}>
          <div className={css.compact}>
            <h2>GitHub connection</h2>
            <p className={css.muted}>
              {lastSync
                ? 'Last successful sync · ' +
                  new Date(lastSync).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) +
                  ' IST'
                : 'No successful sync recorded yet.'}
            </p>
          </div>
          <button
            className={css.button}
            onClick={() => void save({ action: 'sync' }, 'GitHub sync complete.')}
          >
            <RotateCw size={15} /> Sync now
          </button>
        </div>
        {syncError && <p className={css.draft}>{syncError}</p>}
        <div className={css.compact}>
          <p className={css.muted}>While the portfolio is open, it checks for public activity in your two selected repositories every 15 minutes. Use Sync now for an immediate check.</p>
        </div>
      </div>
      <div className={css.stack}>
        <h2>Repositories</h2>
        <p className={css.muted}>
          Approve adds activity to your log. Hide removes synced links and activity. The project stories stay
          on the site.
        </p>
        {repos.length > 0 && (
          <input
            type="search"
            aria-label="Search repositories"
            placeholder="Find a repository"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        <ul>
          {list.map((item) => (
            <li key={item.name} className={css.repo}>
              <div className={css.compact}>
                <strong>
                  <a
                    href={githubUrl + '/' + encodeURIComponent(item.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.name} <ArrowUpRight style={{ display: 'inline' }} size={15} />
                  </a>
                </strong>
                <span className={css.tag}>
                  {item.hidden
                    ? 'Hidden'
                    : openedAt - Date.parse(item.verifiedAt) < TTL
                      ? 'Verified'
                      : 'Needs sync'}{' '}
                  · {item.language || 'No language listed'}
                </span>
              </div>
              <div className={css.actions}>
                {(
                  [
                    ['approved', 'Approve'],
                    ['hidden', 'Hide'],
                  ] as const
                ).map(([field, label]) => (
                  <label className={css.check} key={field}>
                    <input
                      type="checkbox"
                      aria-label={label + ' ' + item.name}
                      checked={item[field]}
                      disabled={field !== 'hidden' && item.hidden}
                      onChange={() => void toggle(item, field)}
                    />{' '}
                    {label}
                  </label>
                ))}
              </div>
            </li>
          ))}
        </ul>
        {!list.length && (
          <p className={css.muted}>{query ? 'No matches.' : 'Sync to refresh the repository list.'}</p>
        )}
      </div>
    </section>
  );
}
