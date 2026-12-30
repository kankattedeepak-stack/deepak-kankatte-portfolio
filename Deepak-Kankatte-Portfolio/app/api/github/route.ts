import { NextRequest } from 'next/server';
import { reply, fail } from '@/lib/auth';
import { writeEvent } from '@/lib/store';
import { authenticateWebhook } from '@/lib/github';
import { ApiFailure } from '@/lib/github-api';
export const maxDuration = 60;
export async function POST(req: NextRequest) {
  if (!process.env.GITHUB_WEBHOOK_SECRET) return fail('Not configured', 503);
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    return fail('Use application/json.', 415);
  const raw = await req.text();
  if (Buffer.byteLength(raw) > 4_000_000) return fail('Payload too large', 413);
  try {
    const applyTo = await authenticateWebhook(raw, req.headers);
    await writeEvent(applyTo);
    return reply({ ok: true });
  } catch (e) {
    if (e instanceof ApiFailure) return fail('GitHub unavailable. Redeliver or run sync.', 503);
    if (e instanceof Error && e.message === 'Invalid signature.') return fail('Invalid signature.', 401);
    return fail('Delivery could not be applied.', 400);
  }
}
