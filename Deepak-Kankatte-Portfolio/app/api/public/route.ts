import { snapshot } from '@/lib/store';
import { reply } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function GET() {
  return reply(await snapshot());
}
