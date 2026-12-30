// Keep the address used by the original download button current as well.
import { GET as download } from '../api/resume/route';
export const dynamic='force-dynamic';
export async function GET(){return download();}
