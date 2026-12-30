import { githubUrl, profile } from './profile';
import { showcase } from './showcase';
import type { Repo } from './types';

type Selected = (typeof showcase)[number];
type Update = { sha: string; at: string; title: string; mine: boolean };

// GitHub publishes an Atom feed on the default branch. Fetch only fixed URLs for
// the two curated public repositories. Never follow transfers or use credentials.
async function read(url:string, format:string) {
  const res=await fetch(url,{
    headers:{'User-Agent':'daily-build-portfolio',Accept:format},
    redirect:'manual',signal:AbortSignal.timeout(6500),
  });
  if (!res.ok) {
    await res.body?.cancel();
    if([301,302,307,308,404,410,451].includes(res.status))return null;
    throw Error('GitHub public feed HTTP '+res.status);
  }
  return res.text();
}
function decode(s:string) {
  return s.replaceAll('&quot;', '"').replaceAll('&#39;',"'").replaceAll('&apos;',"'")
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
}
export function parseCommits(xml:string, repoUrl:string) {
  if(!/<feed\b/.test(xml) || !xml.includes('</feed>'))throw Error('Invalid GitHub feed');
  const updates:Update[]=[];
  for(const part of xml.split(/<entry\b[^>]*>/).slice(1,31)) {
    const item=part.split('</entry>')[0];
    const sha=item.match(/<id>[^<]*\/Commit\/([a-f0-9]{40})<\/id>/i)?.[1]
      ?? item.match(/\/commit\/([a-f0-9]{40})"/)?.[1];
    const at=item.match(/<updated>\s*([^<]+)\s*<\/updated>/)?.[1]?.trim();
    if(!sha || !item.includes(repoUrl+'/commit/'+sha) || !at || !Number.isFinite(Date.parse(at)) || Date.parse(at)>Date.now()+300000)continue;
    const title=decode(item.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1]?.trim() || '');
    const uri=item.match(/<author>[\s\S]*?<uri>([^<]+)<\/uri>/)?.[1]?.trim();
    updates.push({sha,at,title,mine:uri?.toLowerCase()===githubUrl.toLowerCase()});
  }
  if(!updates.length)throw Error('No verified GitHub feed entries');
  return updates;
}

export async function publicCommits(item:Selected,previous:Repo|undefined) {
  const url=githubUrl+'/'+item.name;
  const html=await read(url,'text/html');
  if(html===null)return null;
  const head=html.split('</head>')[0];
  const props=new Map<string,string>();
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const name=m[0].match(/\bname="octolytics-dimension-([^"]+)"/i)?.[1];
    const value=m[0].match(/\bcontent="([^"]+)"/i)?.[1];
    if(name && value)props.set(name,value);
  }
  const id=props.get('repository_id');
  if(!id)throw Error('No GitHub project identity');
  if(Number(id)!==item.githubId || props.get('repository_public')==='false' ||
     (props.has('user_id') && Number(props.get('user_id'))!==profile.githubId) ||
     (props.has('repository_nwo') && props.get('repository_nwo')!==profile.github+'/'+item.name))return null;
  const branch=html.match(/"defaultBranch":"([a-zA-Z0-9_.-]+)"/)?.[1] ?? 'main';
  if(branch==='.'||branch==='..')throw Error('Invalid branch');
  const xml=await read(url+'/commits/'+branch+'.atom','application/atom+xml,application/xml;q=0.9,*/*;q=0.5');
  if(!xml)throw Error('Missing public GitHub feed');
  const updates=parseCommits(xml,url);
  const latest=Math.max(...updates.map(u=>Date.parse(u.at)),Date.parse(previous?.pushedAt||'1970-01-01')||0);
  const repo:Repo={
    name:item.name,githubId:item.githubId,description:previous?.description ?? item.intro,
    language:previous?.language ?? item.stack[0],approved:previous?.approved ?? true,
    featured:previous?.featured ?? true,hidden:previous?.hidden ?? false,
    headSha:updates[0].sha,pushedAt:new Date(latest).toISOString(),verifiedAt:new Date().toISOString()
  };
  return {repo,updates};
}

// Read the exact document shipped in the public revision. An unavailable
// document is different from a successful read with no supported features.
export async function publicReadme(item:Selected,head:string):Promise<string|null>{
  if(!/^[a-f0-9]{40}$/.test(head))return null;
  try {
    const result=await fetch('https://raw.githubusercontent.com/'+profile.github+'/'+item.name+'/'+head+'/README.md',{
      redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(3200),
      headers:{Accept:'text/plain','User-Agent':'daily-build-portfolio'}
    });
    if(result.status===404)return '';
    if(!result.ok||!result.body)return null;
    const reader=result.body.getReader();
    let total=0,body='';
    const decoder=new TextDecoder();
    while(true){
      const chunk=await reader.read();
      if(chunk.done)break;
      total+=chunk.value.length;
      if(total>196608){await reader.cancel();return null;}
      body+=decoder.decode(chunk.value,{stream:true});
    }
    return body+decoder.decode();
  }catch{return null;}
}
