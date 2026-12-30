
import { browserRequest, owner, reply, fail } from '@/lib/auth';
import { Conflict, load, mode, save } from '@/lib/store';
import { mutate } from '@/lib/validation';
import { syncGithub } from '@/lib/github';
export const maxDuration = 60;
const result = (record: Awaited<ReturnType<typeof load>>) =>
  reply({
    ...record,
    mode,
    webhook: !!process.env.GITHUB_WEBHOOK_SECRET,
    cron: !!process.env.CRON_SECRET,
    solutions: process.env.SOLUTIONS_REPO || '',
  });
export async function GET(req: Request) {
  if (!(await owner(req))) return reply({ mode }, 401);
  try {
    return result(await load());
  } catch {
    return fail('Studio storage is temporarily unavailable.', 503);
  }
}
export async function POST(req: Request) {
  if (!browserRequest(req) || !(await owner(req))) return fail('Please sign in.', 401);
  try {
    const text = await req.text();
    if (Buffer.byteLength(text) > 200 * 1024) return fail('Max 200 KB per request.', 413);
    const data = JSON.parse(text);
    const { state, version } = await load();
    if (data.version !== version) throw new Conflict();
    let updated;
    if (data.action === 'sync') updated = await syncGithub(state);
    else
      try {
        updated = mutate(state, data);
      } catch (e) {
        return fail(e instanceof TypeError ? 'Check your entry.' : (e as Error).message);
      }
    return result(await save(version, updated));
  } catch (e) {
    return e instanceof Conflict
      ? fail('The log changed. Reload before saving.', 409)
      : fail('Unable to save. Check your storage settings.', 503);
  }
}
