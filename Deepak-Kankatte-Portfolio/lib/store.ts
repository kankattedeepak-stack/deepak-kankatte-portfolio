import {checkRevisions,currentRevisions,mergeRevisions} from './revisions';
import { env } from 'cloudflare:workers';
import { initialState } from './seed';
import { showcaseData } from './public-data';
import { latestProgress, bundledProgress } from './leetcode-data';
import { fetchLeetCode, type LeetCodeSnapshot } from './leetcode-query';
import { leetcodeUsername } from './profile';
import { syncGithub } from './github';
import type { State } from './types';

export const mode='hosted';
export class Conflict extends Error {}
export async function load(){
  const row=await env.DB.prepare('SELECT version,payload FROM portfolio WHERE id=1').first<{version:number,payload:string}>();
  return row ? {version:row.version,state:JSON.parse(row.payload) as State} : {version:0,state:initialState()};
}
export async function version(){
  return (await env.DB.prepare('SELECT version FROM portfolio WHERE id=1').first<number>('version'))??0;
}
export async function save(expected:number,state:State){
  const next=expected+1;
  const sql=expected===0
   ? env.DB.prepare('INSERT OR IGNORE INTO portfolio(id,version,payload) VALUES(1,?,?)').bind(next,JSON.stringify(state))
   : env.DB.prepare('UPDATE portfolio SET version=?,payload=? WHERE id=1 AND version=?').bind(next,JSON.stringify(state),expected);
  const result=await sql.run();
  if(result.meta.changes!==1)throw new Conflict();
  return {version:next,state};
}
export async function writeEvent(apply:(state:State)=>Promise<State>){
  for(let i=0;i<3;i++){
    const record=await load();
    const state=await apply(record.state);
    if(state===record.state)return;
    try{await save(record.version,state);return}catch(e){if(!(e instanceof Conflict))throw e}
  }
  throw new Conflict();
}

// Throttle across every visitor and Worker instance. No request accepts an
// upstream origin, arbitrary user, repository name, or query from the browser.
async function claim(service:'github-feed',ms:number){
  const now=Date.now();
  const sql=env.DB.prepare('INSERT INTO refresh(service,next_at) VALUES(?,?) ON CONFLICT(service) DO UPDATE SET next_at=excluded.next_at WHERE refresh.next_at<=?');
  return (await sql.bind(service,now+ms,now).run()).meta.changes===1;
}
export async function savedPractice(){
  const payload=await env.DB.prepare("SELECT payload FROM refresh WHERE service='leetcode'").first<string>('payload');
  return latestProgress(bundledProgress,payload?JSON.parse(payload) as LeetCodeSnapshot:null);
}
// Downloads may refresh sooner than the page. Share one lease with the page
// so opening the site followed by an immediate download waits for fresh counts.
export async function practice(download=false){
  let cached=await savedPractice().catch(()=>bundledProgress);
  const now=Date.now(), threshold=download?15000:30000;
  if(cached && now-Date.parse(cached.checkedAt)<threshold)return {snapshot:cached,stale:false};
  const lease=now+30000;
  const lock=await env.DB.prepare(
    "INSERT INTO refresh(service,next_at) VALUES('leetcode',?) ON CONFLICT(service) DO UPDATE SET next_at=excluded.next_at,updated_at=NULL WHERE refresh.next_at<=? OR (refresh.updated_at IS NOT NULL AND refresh.updated_at<=?)"
  ).bind(lease,now,now-threshold).run();
  if(!lock.meta.changes){
    if(download){
      for(const ms of [100,200,400,800,1200,1400,1800]){
        const done=await env.DB.prepare("SELECT updated_at FROM refresh WHERE service='leetcode'").first<number>('updated_at');
        if(done!=null)break;
        await new Promise(resolve=>setTimeout(resolve,ms));
      }
      cached=await savedPractice().catch(()=>cached);
    }
    return {snapshot:cached,stale:!cached||Date.now()-Date.parse(cached.checkedAt)>90000};
  }
  try{
    const value=await fetchLeetCode(leetcodeUsername);
    const snapshot=latestProgress(cached,value);
    await env.DB.prepare("UPDATE refresh SET payload=?,updated_at=? WHERE service='leetcode' AND next_at=?")
       .bind(JSON.stringify(snapshot),Date.now(),lease).run();
    return {snapshot,stale:false};
  }catch(e){
    await env.DB.prepare("UPDATE refresh SET updated_at=? WHERE service='leetcode' AND next_at=?").bind(Date.now(),lease).run().catch(()=>{});
    console.warn('Practice refresh unavailable',e instanceof Error?e.message.slice(0,100):'unavailable');
    return {snapshot:cached,stale:true};
  }
}
async function refreshActivity(){
  if(!await claim('github-feed',15*60000))return;
  const {state,version}=await load();
  const next=await syncGithub(state);
  if(next.syncError)console.warn('Project refresh delayed',next.syncError);
  try{await save(version,next);}catch(e){if(!(e instanceof Conflict))throw e;}
}
export async function refreshProjects(){
  await Promise.all([refreshActivity(),checkRevisions(load).catch(()=>undefined)]);
}
export async function snapshot(){
  try{
    const [row,lc,revisions]=await Promise.all([
      load(),savedPractice().catch(()=>bundledProgress),currentRevisions().catch(()=>[])
    ]);
    row.state.repos=mergeRevisions(row.state.repos,revisions);
    return showcaseData({...row.state,leetcode:lc??undefined},row.version);
  }catch{
    // Fail closed on a database outage. Keep the public project stories
    // available without disclosing anything the owner may have hidden.
    return showcaseData({entries:[],solves:[],repos:[],deliveries:[],lastSync:null,syncError:'unavailable'},-1);
  }
}
