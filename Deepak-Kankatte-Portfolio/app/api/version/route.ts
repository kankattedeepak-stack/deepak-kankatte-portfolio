import {refreshProjects,snapshot} from '@/lib/store';
import {reply,fail} from '@/lib/auth';
export const dynamic='force-dynamic';
export async function GET(){
  try{
    await refreshProjects();
    const {version,projectKey}=await snapshot();
    return reply({version,projectKey});
  }catch{return fail('Refresh temporarily unavailable.',503);}
}
