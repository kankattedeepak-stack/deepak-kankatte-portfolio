'use client';
import { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Check, Clock3 } from 'lucide-react';
import { fmt, shift } from '@/lib/calendar';
import { leetcodeUsername, profile } from '@/lib/profile';
import type { Solve } from '@/lib/types';
import type { LeetCodeSnapshot } from '@/lib/leetcode-query';
import type { useProgress } from './use-progress';

type Props = { solves: Solve[]; today: string; progress: ReturnType<typeof useProgress> };
const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const utcDay = (timestamp: number) => new Date(timestamp * 1000).toISOString().slice(0, 10);

function Totals({ profileData }: { profileData: LeetCodeSnapshot | null }) {
  const lines = [
    ['Solved', profileData?.total],
    ['Easy', profileData?.easy],
    ['Medium', profileData?.medium],
    ['Hard', profileData?.hard],
  ] as const;
  return (
    <div className="profile-totals" aria-label="LeetCode account totals" aria-live="polite">
      <div className="numbers">
        {lines.map(([label, count]) => (
          <div key={label}>
            <strong>{count ?? '—'}</strong>
            {label !== 'Solved' && <i className={'level ' + label.toLowerCase()} aria-hidden="true" />}
            {label}
          </div>
        ))}
      </div>
      <div className="difficulty-bar" aria-hidden="true">
        {lines.slice(1).map(([label, count]) => (
          <i key={label} className={'level ' + label.toLowerCase()} style={{ flexGrow: count || 0 }} />
        ))}
      </div>
    </div>
  );
}

export function Practice({ solves, today, progress }: Props) {
  const { snapshot, status } = progress;
  const [log, setLog] = useState(false);
  const [topic, setTopic] = useState('');
  const [day, setDay] = useState('');
  const [display, setDisplay] = useState(6);
  const [month, setMonth] = useState('');
  const end = log ? today : (snapshot?.checkedAt.slice(0, 10) ?? today);
  const first = month || end.slice(0, 7) + '-01';
  const moveMonth = (n: number) => {
    const date = new Date(first);
    date.setUTCMonth(date.getUTCMonth() + n);
    return date.toISOString().slice(0, 10);
  };
  const days = Number(shift(moveMonth(1), -1).slice(-2));
  const dated = solves.filter((s) => !s.recordedOnly);
  const repeats = dated.length - new Set(dated.map((s) => s.problem)).size;
  const topics = [...new Set(solves.flatMap((s) => s.topics))].sort();
  const shown = solves.filter(
    (s) => (!topic || s.topics.includes(topic)) && (!day || (!s.recordedOnly && s.date === day)),
  );
  const accepts = (snapshot?.recent ?? []).filter((s) => !day || utcDay(s.timestamp) === day);

  const logged: Record<string, number> = {};
  if (log) {
    for (const solve of dated) {
      if (!topic || solve.topics.includes(topic)) logged[solve.date] = (logged[solve.date] || 0) + 1;
    }
  }
  const activity = log ? logged : (snapshot?.calendar ?? {});
  function selectDay(date: string) {
    setDay(date);
    setDisplay(6);
  }
  const label = {
    preview: 'Snapshot',
    checking: 'Checking LeetCode',
    checked: 'Checked',
    delayed: 'Sync delayed',
  }[status];
  const calendarStart = String(Number(end.slice(0, 4)) - 1) + '-01-01';
  const unit = (n: number) => (log ? 'logged' : n === 1 ? 'submission' : 'submissions');
  return (
    <section className="block practice" id="practice">
      <div className="eyebrow">03 / LeetCode</div>
      <div className="section-title practice-heading">
        <h2>
          DSA <span>practice.</span>
        </h2>
        <a
          className="cta"
          href={profile.leetcode}
          target="_blank"
          rel="noopener noreferrer"
          title="Open my LeetCode profile in a new tab"
        >
          View my DSA progress <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </div>
      <div className="practice-meta">
        <span>
          LeetCode <b>/</b> <strong>{leetcodeUsername}</strong>
        </span>
        <span className={'profile-status ' + status}>
          <Clock3 size={15} aria-hidden="true" />
          {label}
          {snapshot && (
            <time dateTime={snapshot.checkedAt}> · {localTime.format(new Date(snapshot.checkedAt))} IST</time>
          )}
        </span>
      </div>
      {!snapshot && status === 'delayed' && (
        <p className="muted">
          LeetCode is unavailable. I’ll show my totals here once the connection returns.
        </p>
      )}
      <div className="practice-columns">
        <div className="stats">
          <Totals profileData={snapshot} />
          <div className="month-heading">
            <button
              aria-label="Previous month"
              disabled={!log && first <= calendarStart}
              onClick={() => {
                setMonth(moveMonth(-1));
                selectDay('');
              }}
            >
              <ChevronLeft size={18} />
            </button>
            {fmt(first, { month: 'long', year: 'numeric' })}
            <button
              aria-label="Next month"
              disabled={moveMonth(1) > end}
              onClick={() => {
                setMonth(moveMonth(1));
                selectDay('');
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="calendar">
            {'MTWTFSS'.split('').map((d, i) => (
              <span key={i}>{d}</span>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const date = shift(first, i);
              const count = activity[date] || 0;
              const description = fmt(date) + ' · ' + count + ' ' + unit(count);
              return (
                <button
                  key={date}
                  aria-label={description}
                  title={description}
                  disabled={!count}
                  className={count ? 'solved' + (!log && count >= 5 ? ' busy-day' : '') : ''}
                  aria-pressed={date === day}
                  style={{ gridColumnStart: i ? undefined : ((new Date(first).getUTCDay() + 6) % 7) + 1 }}
                  onClick={() => selectDay(date === day ? '' : date)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <small>
            {log ? (
              <>
                Logged solves by date (IST). {repeats} repeat {repeats === 1 ? 'day' : 'days'}. Undated
                records stay off this calendar.
              </>
            ) : Object.keys(activity).length ? (
              <>All submissions (UTC), including unsuccessful attempts. Darker days have 5 or more.</>
            ) : (
              <>Submission history is unavailable.</>
            )}
          </small>
        </div>
        <div className="solves">
          <div className="controls practice-views" role="group" aria-label="Practice view">
            {['Recent solves', 'Problem log'].map((name, i) => (
              <button
                key={name}
                aria-pressed={log === !!i}
                onClick={() => {
                  setLog(!!i);
                  setMonth('');
                  selectDay('');
                  setTopic('');
                }}
              >
                {name}
              </button>
            ))}
          </div>
          {day && (
            <div className="tools filter-day">
              <strong>
                {fmt(day)} · {activity[day] || 0} {unit(activity[day] || 0)}
              </strong>
              <button onClick={() => selectDay('')}>Clear date</button>
            </div>
          )}
          {log ? (
            <>
              <div className="tools">
                <strong>My saved problems</strong>
                <select
                  aria-label="Choose topic"
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    selectDay('');
                  }}
                >
                  <option value="">All topics</option>
                  {topics.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              <p className="muted list-note">These notes are separate from my LeetCode totals.</p>
              {shown.slice(0, display).map((s) => (
                <article className="problem" key={s.id}>
                  <div>
                    <small>
                      #{s.problem} · {s.recordedOnly ? 'Recorded ' : ''}
                      {fmt(s.date)}
                    </small>
                    <strong>
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer">
                          {s.title}
                          {'\u00a0'}
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </a>
                      ) : (
                        s.title
                      )}
                    </strong>
                  </div>
                  <span>{s.difficulty}</span>
                </article>
              ))}
              {!shown.length && <p className="muted">No solves logged for this selection.</p>}
            </>
          ) : (
            <>
              <p className="muted list-note">
                Up to 20 accepted submissions. Each problem counts once toward my total.
              </p>
              {accepts.slice(0, display).map((s) => (
                <article className="problem accepted" key={s.slug + ':' + s.timestamp}>
                  <div>
                    <small>
                      <time dateTime={new Date(s.timestamp * 1000).toISOString()}>
                        {fmt(utcDay(s.timestamp))} ·{' '}
                        {new Date(s.timestamp * 1000).toISOString().slice(11, 16)} UTC
                      </time>
                    </small>
                    <strong>
                      <a
                        href={'https://leetcode.com/problems/' + s.slug + '/'}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {s.title}
                        {'\u00a0'}
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </strong>
                  </div>
                  <span>
                    <Check size={15} aria-hidden="true" /> Accepted
                  </span>
                </article>
              ))}
              {!accepts.length && (
                <p className="muted">
                  {day
                    ? 'No acceptance for this date appears in the recent list.'
                    : 'No recent acceptances are available.'}
                </p>
              )}
            </>
          )}
          {display < (log ? shown.length : accepts.length) && (
            <button className="text-link more" onClick={() => setDisplay((n) => n + 15)}>
              Show more problems
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
