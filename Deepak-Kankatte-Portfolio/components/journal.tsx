'use client';
import { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Printer as Print } from 'lucide-react';
import { labels, fmt, shift } from '@/lib/calendar';
import type { Entry } from '@/lib/types';
import { profile } from '@/lib/profile';

export function EntryList({ entries, detail = false }: { entries: Entry[]; detail?: boolean }) {
  if (!entries.length) return <p className="muted">No public entries in this selection.</p>;
  return (
    <div className="entry-list">
      {entries.map((e) => (
        <article key={e.id}>
          <time dateTime={e.date}>{fmt(e.date)}</time>
          <div className="tag">{labels[e.category]}</div>
          <div>
            {detail ? (
              <h3>{e.title}</h3>
            ) : (
              <a className="entry-title" href={'/log/' + e.date}>
                {e.title} <ArrowUpRight size={17} />
              </a>
            )}
            {e.body && <p>{e.body}</p>}
          </div>
          {e.url && (
            <a className="text-link" href={e.url} target="_blank" rel="noreferrer">
              Source <ArrowUpRight size={15} />
            </a>
          )}
        </article>
      ))}
    </div>
  );
}
export function Day({ entries, day }: { entries: Entry[]; day: string }) {
  const previous = entries.find((e) => e.date < day)?.date;
  const next = entries.filter((e) => e.date > day).at(-1)?.date;
  return (
    <>
      <div className="eyebrow">Daily work log • IST</div>
      <h1>{fmt(day)}</h1>
      <EntryList detail entries={entries.filter((e) => e.date === day)} />
      <div className="actions">
        {previous && (
          <a className="contact" href={'/log/' + previous}>
            <ChevronLeft size={15} />
            {fmt(previous)}
          </a>
        )}
        {next && (
          <a className="contact" href={'/log/' + next}>
            {fmt(next)}
            <ChevronRight size={15} />
          </a>
        )}
      </div>
    </>
  );
}
export function Journal({
  entries,
  today,
  printer,
}: {
  entries: Entry[];
  today: string;
  printer: React.ReactNode;
}) {
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(5);
  const results = entries.filter((e) => e.category === filter || filter === 'all');
  const weekly = entries.filter((e) => e.date >= shift(today, -6) && e.date <= today);
  const count = new Set(weekly.map((e) => e.date)).size;
  const breakdown = Object.entries(labels)
    .map(([key, name]) => ({ name, n: weekly.filter((e) => e.category === key).length }))
    .filter((k) => k.n > 0);
  return (
    <section className="block log" id="log">
      <div className="log-top">
        <div>
          <div className="eyebrow">04 / Daily build</div>
          <div className="section-title">
            <h2>
              Work <span>log.</span>
            </h2>
            <button className="text-link" onClick={() => window.print()}>
              <Print size={16} />
              Print week
            </button>
          </div>
          <p className="muted">
            {weekly.length} {weekly.length === 1 ? 'entry' : 'entries'} across {count} active{' '}
            {count === 1 ? 'day' : 'days'} this week ·{' '}
            {fmt(shift(today, -6), { day: 'numeric', month: 'short' })} – {fmt(today)} IST
          </p>
          <p className="log-help">
            Pick a date on the printer to read that day’s notes. Press its orange key for the latest entry.
          </p>
        </div>
        {printer}
      </div>
      <div className="controls">
        {Object.entries({ all: 'All', ...labels })
          .filter(([key]) => key !== 'linkedin' || entries.some((e) => e.category === key))
          .map(([key, name]) => (
            <button
              aria-pressed={filter === key}
              key={key}
              onClick={() => {
                setFilter(key);
                setLimit(5);
              }}
            >
              {name}
            </button>
          ))}
      </div>
      <div className="on-screen">
        <EntryList entries={results.slice(0, limit)} />
        {results.length > limit && (
          <button className="contact more" onClick={() => setLimit(limit + 10)}>
            Show more entries
          </button>
        )}
      </div>
      <div className="on-paper">
        <h3>{profile.name} · The Daily Build</h3>
        <p>{breakdown.map((k) => k.name + ' (' + k.n + ')').join('  /  ')}</p>
        <EntryList detail entries={weekly} />
      </div>
    </section>
  );
}
