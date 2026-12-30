import { practice } from '@/lib/store';
import { bundledProgress } from '@/lib/leetcode-data';
import { reply } from '@/lib/auth';
export const dynamic='force-dynamic';
export async function GET(){
  try{return reply(await practice());}
  catch{return reply({snapshot:bundledProgress,stale:true});}
}
