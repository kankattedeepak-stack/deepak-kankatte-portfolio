import {refreshProjects,practice,load} from '@/lib/store';
import {reply,fail} from '@/lib/auth';
export const dynamic='force-dynamic';
// Same rate limits and fixed data sources as the public portfolio.
// Does not accept a payload or return any private fields.
export async function GET(){
  try{
    const [,progress]=await Promise.all([refreshProjects(),practice()]);
    const {version,state}=await load();
    return reply({version,github:state.syncError?'delayed':'checked',lastSync:state.lastSync,
      practice:progress.stale?'delayed':'checked',checkedAt:progress.snapshot?.checkedAt});
  }catch{return fail('Refresh temporarily unavailable.',503)}
}
