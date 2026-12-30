export type LeetCodeSnapshot = {
  username: string;
  checkedAt: string;
  total: number;
  easy: number;
  medium: number;
  hard: number;
  recent: { slug: string; title: string; timestamp: number }[];
  calendar: Record<string, number>;
};

const stats = 'username submitStatsGlobal { acSubmissionNum { difficulty count } }';
const progress = `query Practice($username: String!, $year: Int!, $previous: Int!) {
  matchedUser(username: $username) {
    ${stats}
    userCalendar(year: $year) { submissionCalendar }
    previousCalendar: userCalendar(year: $previous) { submissionCalendar }
  }
  recentAcSubmissionList(username: $username, limit: 20) { title titleSlug timestamp }
}`;
const totalsOnly = `query Totals($username: String!) { matchedUser(username: $username) { ${stats} } }`;

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function counts(stats: unknown) {
  if (!object(stats) || !Array.isArray(stats.acSubmissionNum)) throw Error('Missing LeetCode totals');
  const byDifficulty = new Map<string, number>();
  for (const row of stats.acSubmissionNum) {
    if (!object(row) || typeof row.difficulty !== 'string') continue;
    const { count, difficulty } = row;
    if (
      typeof count !== 'number' ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      byDifficulty.has(difficulty)
    )
      throw Error('Invalid LeetCode totals');
    byDifficulty.set(difficulty, count);
  }
  const [total, easy, medium, hard] = ['All', 'Easy', 'Medium', 'Hard'].map((k) => byDifficulty.get(k));
  if (
    total === undefined ||
    easy === undefined ||
    medium === undefined ||
    hard === undefined ||
    total !== easy + medium + hard
  )
    throw Error('Inconsistent LeetCode totals');
  return { total, easy, medium, hard };
}

function recentAccepted(rows: unknown, now: number) {
  const recent: LeetCodeSnapshot['recent'] = [];
  if (!Array.isArray(rows)) return recent;
  for (const row of rows.slice(0, 20)) {
    if (!object(row)) continue;
    const { titleSlug: slug, title, timestamp: raw } = row;
    if (
      typeof slug !== 'string' ||
      !/^[a-z0-9][a-z0-9-]{0,249}$/i.test(slug) ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 300
    )
      continue;
    const timestamp = typeof raw === 'string' && /^\d{10}$/.test(raw) ? Number(raw) : raw;
    if (
      typeof timestamp !== 'number' ||
      !Number.isSafeInteger(timestamp) ||
      timestamp < 1262304000 ||
      timestamp * 1000 > now + 60000
    )
      continue;
    if (!recent.some((item) => item.slug === slug && item.timestamp === timestamp))
      recent.push({ slug, title: title.trim(), timestamp });
  }
  return recent.sort((a, b) => b.timestamp - a.timestamp);
}

// LeetCode groups all submissions by UTC day, including unsuccessful attempts.
function calendarDays(calendar: unknown, start: number, now: number) {
  const days: Record<string, number> = {};
  if (!object(calendar)) return days;
  let values = calendar.submissionCalendar;
  if (typeof values === 'string') {
    try {
      values = JSON.parse(values);
    } catch {
      return days;
    }
  }
  if (object(values)) {
    for (const [seconds, count] of Object.entries(values)) {
      const ms = Number(seconds) * 1000;
      if (
        !/^\d{10}$/.test(seconds) ||
        ms < start ||
        ms > now ||
        typeof count !== 'number' ||
        !Number.isSafeInteger(count) ||
        count <= 0
      )
        continue;
      days[new Date(ms).toISOString().slice(0, 10)] = count;
    }
  }
  return days;
}

export async function fetchLeetCode(
  username: string,
  request: typeof fetch = fetch,
  now = Date.now(),
): Promise<LeetCodeSnapshot> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(username)) throw Error('Invalid LeetCode username');
  const year = new Date(now).getUTCFullYear();
  const start = Date.UTC(year - 1, 0, 1);
  const signal = AbortSignal.timeout(6000);
  async function run(query: string) {
    const variables = query === progress ? { username, year, previous: year - 1 } : { username };
    const response = await request('https://leetcode.com/graphql/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Referer: `https://leetcode.com/u/${username}/`,
      },
      body: JSON.stringify({ query, variables }),
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal,
    });
    if (!response.ok && response.status !== 400) throw Error('LeetCode unavailable ' + response.status);
    const body: unknown = await response.json();
    if (!object(body)) throw Error('Invalid LeetCode response');
    const data = object(body.data) ? body.data : {};
    const user = data.matchedUser;
    // If the optional GraphQL fields change, the simpler stats query may still work.
    if (
      query === progress &&
      Array.isArray(body.errors) &&
      body.errors.length &&
      (!object(user) || !user.submitStatsGlobal)
    )
      return null;
    if (
      !response.ok ||
      !object(user) ||
      typeof user.username !== 'string' ||
      user.username.toLowerCase() !== username.toLowerCase()
    )
      throw Error('LeetCode profile unavailable');
    return {
      username,
      checkedAt: new Date(now).toISOString(),
      ...counts(user.submitStatsGlobal),
      recent: recentAccepted(data.recentAcSubmissionList, now),
      calendar: {
        ...calendarDays(user.previousCalendar, start, now),
        ...calendarDays(user.userCalendar, start, now),
      },
    };
  }
  const result = (await run(progress)) ?? (await run(totalsOnly));
  if (!result) throw Error('LeetCode totals unavailable');
  return result;
}
