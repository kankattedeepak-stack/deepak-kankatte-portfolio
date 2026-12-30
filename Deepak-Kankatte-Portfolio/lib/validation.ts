import { parse } from 'csv-parse/sync';
import type { Entry, Solve, State } from './types';

export function istDate(date = new Date()) {
  return new Date(date.getTime() + 19800000).toISOString().slice(0, 10);
}
export function validDate(value: string) {
  return (
    /^20\d\d-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value &&
    value <= istDate()
  );
}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
function clean(v: unknown, max: number, required = true) {
  if (!v && !required) return '';
  check(
    typeof v === 'string' && (!required || v.trim()) && v.length <= max,
    'Check required fields and character limits.',
  );
  return v.trim().replace(/[\u202a-\u202e\u2066-\u2069]/g, '');
}
function url(v: unknown, linkedin = false) {
  const s = clean(v, 512, linkedin);
  if (!s) return undefined;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new Error('Enter a valid HTTPS link.');
  }
  check(
    u.protocol === 'https:' && !u.username && !u.password,
    'Only HTTPS links without credentials are allowed.',
  );
  if (linkedin) check(/(^|\.)linkedin\.com$/.test(u.hostname), 'Please provide a LinkedIn URL.');
  return u.href;
}
function day(value: unknown) {
  check(typeof value === 'string' && validDate(value), 'Use a valid date through today in India.');
  return value;
}
export function validateSolve(input: Partial<Solve>): Solve {
  const problem = Number(input.problem);
  check(Number.isSafeInteger(problem) && problem > 0 && problem < 1000000, 'Check problem number.');
  const difficulty = clean(input.difficulty, 10).toLowerCase();
  check(['easy', 'medium', 'hard'].includes(difficulty), 'Use Easy, Medium or Hard.');
  const topics = Array.from(new Set((input.topics || []).map((t) => clean(t, 32).toLowerCase())));
  check(topics.length <= 12, 'Use at most 12 topics.');
  const date = day(input.date);
  return {
    id: 'solve-' + problem + '-' + date,
    problem,
    title: clean(input.title, 140),
    difficulty: (difficulty[0].toUpperCase() + difficulty.slice(1)) as Solve['difficulty'],
    topics,
    date,
    url: url(input.url),
  };
}
function fields(values: string[]) {
  const [problem, title, difficulty, topics, date, link] = values.map((v) => v.trim());
  return validateSolve({
    problem: Number(problem),
    title,
    difficulty: difficulty as Solve['difficulty'],
    topics: topics?.split(/[|,]/).filter(Boolean),
    date,
    url: link,
  });
}
export function parseMarker(line: string): Solve | null {
  const match = line.trim().match(/^(?:\/\/|#|--|\/\*|\*)\s*@solved\s+(.+?)\s*(?:\*\/)?$/);
  if (!match) return null;
  const parts = match[1].split('|');
  if (parts.length !== 5 || !/^\d+$/.test(parts[0].trim())) return null;
  try {
    return fields(parts);
  } catch {
    return null;
  }
}
export function parseCSV(csv: string): Solve[] {
  let data: string[][];
  try {
    data = parse(csv, { bom: true, skip_empty_lines: true, trim: true, relax_column_count: true });
  } catch {
    throw new Error('Invalid CSV. Quote fields that include commas.');
  }
  const header = data.shift()?.join(',').toLowerCase();
  check(
    header === 'problem,title,difficulty,topics,date,url' ||
      header === 'problem,title,difficulty,topics,date',
    'Use the header problem,title,difficulty,topics,date,url',
  );
  check(data.length > 0 && data.length <= 500, 'Use 1–500 CSV rows.');
  return data.map((row, i) => {
    try {
      check(row.length === 5 || row.length === 6, 'Expected 5 or 6 columns.');
      return fields(row);
    } catch (e) {
      throw new Error('Row ' + (i + 2) + ': ' + (e as Error).message);
    }
  });
}
function validateEntry(input: Entry): Entry {
  const { category, published } = input;
  check(
    ['projects', 'dsa', 'learning', 'hackathons', 'linkedin'].includes(category) &&
      typeof published === 'boolean',
    'Choose a valid category and visibility.',
  );
  return {
    id: input.id || crypto.randomUUID(),
    category,
    published,
    title: clean(input.title, 140),
    body: clean(input.body, 2500, false),
    date: day(input.date),
    url: url(input.url, category === 'linkedin'),
  };
}
export type Mutation = {
  action: string;
  entry?: Entry;
  solve?: Solve;
  csv?: string;
  id?: string;
  repo?: State['repos'][number];
};
export function mutate(state: State, m: Mutation) {
  const s = structuredClone(state);
  const manual = (item?: Entry | Solve) =>
    check(item && !item.repo, 'This item is missing or managed by GitHub.');
  if (m.action === 'entry' && m.entry) {
    if (m.entry.id) manual(s.entries.find((x) => x.id === m.entry?.id));
    const entry = validateEntry(m.entry);
    s.entries = [entry, ...s.entries.filter((e) => e.id !== entry.id)];
  } else if (m.action === 'solve' || m.action === 'csv') {
    const incoming = m.action === 'csv' ? parseCSV(m.csv ?? '') : [validateSolve(m.solve ?? {})];
    if (m.action === 'solve' && m.solve?.id) {
      manual(s.solves.find((x) => x.id === m.solve?.id));
      s.solves = s.solves.filter((x) => x.id !== m.solve?.id);
    }
    for (const solve of incoming) {
      if (
        !s.solves.some(
          (x) => !x.repo && x.problem === solve.problem && x.date === solve.date && !x.recordedOnly,
        )
      )
        s.solves.unshift(solve);
    }
  } else if (m.action === 'deleteEntry') {
    manual(s.entries.find((x) => x.id === m.id));
    s.entries = s.entries.filter((e) => e.id !== m.id);
  } else if (m.action === 'deleteSolve') {
    manual(s.solves.find((x) => x.id === m.id));
    s.solves = s.solves.filter((e) => e.id !== m.id);
  } else if (m.action === 'repo' && m.repo) {
    const found = s.repos.find((r) => r.name === m.repo?.name);
    check(found, 'Sync first to discover this repository.');
    for (const field of ['approved', 'hidden', 'featured'] as const) {
      check(typeof m.repo[field] === 'boolean', 'Invalid repository options.');
      found[field] = m.repo[field];
    }
  } else throw new Error('Unsupported action.');
  return s;
}
