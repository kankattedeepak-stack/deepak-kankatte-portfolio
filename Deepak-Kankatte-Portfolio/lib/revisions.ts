import {env} from 'cloudflare:workers';
import {publicCommits,publicReadme} from './commit-feed';
import {deriveFeatures,featureFormat,type FeatureHistory} from './features';
import {isSelected,showcase} from './showcase';
import type {Repo,State} from './types';

type Revision={
  name:string;
  githubId:number;
  verifiedAt:string;
  revision: Pick<Repo,'pushedAt'|'headSha'> | null;
  history?:FeatureHistory;
};
type Cached={next_at:number;updated_at:number|null;payload:string|null};
const read=()=>env.DB.prepare("SELECT next_at,updated_at,payload FROM refresh WHERE service='project-features'").first<Cached>();
const parse=(row:Cached|null):Revision[]=>JSON.parse(row?.payload||'[]');
export async function currentRevisions(){return parse(await read());}

export function mergeRevisions(repos:Repo[], revisions:Revision[]){
  return repos.flatMap((repo):Repo[]=>{
    if(!repo.approved || repo.hidden || !isSelected(repo))return [];
    const check=revisions.find(r=>r.githubId===repo.githubId && r.name===repo.name);
    if(!check)return [repo];
    if(!check.revision)return check.verifiedAt>=repo.verifiedAt?[]:[repo];
    const base=check.verifiedAt>=repo.verifiedAt?
      {...repo,...check.revision,verifiedAt:check.verifiedAt}:repo;
    const features=check.history?.head===base.headSha?check.history?.features:undefined;
    return [{...base,features}];
  });
}

// A single shared record keeps the homepage, detailed pages and PDF in sync.
// Only filtered labels and evidence IDs are stored, never raw README files.
export async function checkRevisions(load:()=>Promise<{state:State}>,download=false){
  const now=Date.now(),lease=now+18000;
  const minimumAge=download?15000:60000;
  const won=await env.DB.prepare(
    "INSERT INTO refresh(service,next_at) VALUES('project-features',?) ON CONFLICT(service) DO UPDATE SET next_at=excluded.next_at,updated_at=NULL WHERE (refresh.updated_at IS NULL AND refresh.next_at<=?) OR refresh.updated_at<=?"
  ).bind(lease,now,now-minimumAge).run();
  let cached=await read();
  if(!won.meta.changes){
    if(download){
      for(const ms of [100,200,400,800,1200,1400,1800]){
        if(!cached||cached.updated_at!==null||cached.next_at<=Date.now())break;
        await new Promise(resolve=>setTimeout(resolve,ms));
        cached=await read();
      }
    }
    return parse(cached);
  }
  const last=parse(cached);
  const {state}=await load();
  const results=await Promise.all(showcase.map(async (item):Promise<Revision|null>=>{
    const repo=state.repos.find(r=>isSelected(r)&&r.name===item.name&&r.approved&&!r.hidden);
    if(!repo)return null;
    const previous=last.find(r=>r.githubId===item.githubId && r.name===item.name);
    try{
      const result=await publicCommits(item,repo);
      const base={name:item.name,githubId:item.githubId,verifiedAt:new Date().toISOString()};
      if(!result)return {...base,revision:null};
      const {headSha,pushedAt}=result.repo;
      const prior=previous?.history;
      const readme=prior?.format===featureFormat && prior.readmeAt===headSha?null:await publicReadme(item,headSha!);
      const history=deriveFeatures(result.updates,prior,readme);
      return {...base,revision:{headSha,pushedAt},history};
    }catch{
      console.warn('Keeping last verified GitHub update for',item.name);
      return previous??null;
    }
  }));
  const revisions=results.filter(x=>x!==null);
  const done=await env.DB.prepare("UPDATE refresh SET payload=?,updated_at=? WHERE service='project-features' AND next_at=?")
    .bind(JSON.stringify(revisions),Date.now(),lease).run();
  return done.meta.changes?revisions:currentRevisions();
}
