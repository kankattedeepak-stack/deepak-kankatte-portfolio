import { githubUrl } from './profile';
import { isSelected } from './showcase';
import type { Repo, ProjectFeature } from './types';

// Share a single description across both website views and the PDF.
export function featureCopy(repo?:Repo){
  if(!repo || !repo.approved || repo.hidden || !isSelected(repo))return [];
  const features=repo.features??[];
  return features.filter(f=>/^[a-f0-9]{40}$/.test(f.sha) && f.label.length<=88 &&
    /^[A-Za-z][A-Za-z ,'-]+[A-Za-z]$/.test(f.label)).slice(0,3).map(f=>{
    const link=githubUrl+'/'+repo.name+(f.source==='readme'?'/blob/'+f.sha+'/README.md':'/commit/'+f.sha);
    return {...sentences(f),link,source:f.source};
  });
}
function sentences(f:ProjectFeature){
  const label=f.label;
  if(/^(?:users|customers|shoppers|merchants|reviewers|staff|sellers|buyers|operators) can /i.test(label)){
    const sentence=label[0].toUpperCase()+label.slice(1)+'.';
    return {site:sentence,bullet:sentence};
  }
  if(label==='idempotent scoring requests, decision explanations and an audit trail')
    return {site:'Merchants can retry a scoring request without duplicating it and review the reasons behind each decision.',
      bullet:'Made scoring requests safe to retry and logged each decision with its main risk factors.'};
  const first=label.split(' ')[0];
  const noun=/^(?:search (?:filters?|history|suggestions?|results?|bars?|autocomplete|ranking)|export (?:formats?|options?|history)|order (?:tracking|scoring)|upload (?:limits?|history)|review (?:queue|dashboard)|filter (?:controls?|options?)|preview (?:mode|panel)|save (?:button|option)|import (?:tools?|history)|download (?:button|links?))\b/i.test(label);
  if(!noun && /^(compare|track|export|import|filter|preview|view|save|search|sort|upload|download|review|select|edit|customize|choose|switch|share|scan|schedule|retry|apply|print|send|manage|visualize|generate|group|open|monitor|display|show)$/i.test(first)){
    const verb=first.toLowerCase()+label.slice(first.length);
    return {site:'Users can '+verb+'.',bullet:'Enabled users to '+verb+'.'};
  }
  return {site:'It supports '+label+'.',bullet:'Added '+label+'.'};
}
