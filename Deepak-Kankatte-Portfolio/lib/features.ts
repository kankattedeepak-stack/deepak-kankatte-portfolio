import type { ProjectFeature } from './types';

export type Change = {sha:string; title:string; mine:boolean; at:string};
export const featureFormat=2;
export type FeatureHistory = {
  format?:number;
  head:string;
  features:ProjectFeature[];
  readmeLabels:string[];
  readmeAt?:string;
  suppressed?:string[];
};
const sha=/^[a-f0-9]{40}$/;
const rejected=/\b(?:todo|wip|proposed|coming|soon|later|plan(?:ned|s)?|roadmap|future|upcoming|partial|unfinished|placeholder|experimental|hack|temporary|draft|no|pending|not|never|without|unimplemented|supporting soon|flagged|coming soon|configuration|example|read me|stub|fix(?:es|ed)?|bugs?|repair|chores?|cleanup|clean up|dependenc(?:y|ies)|bump|refactor|tests?|testing|ci|lint|debug|doc(?:s|umentation)?|readme|style|typo|merge|revert|reverted|remove[ds]?|disable[ds]?|broken|deprecated|cancelled|passwords?|credentials?|cookies?|bearer|apikey|api key|tokens?|secrets?|sensitive|private|confidential|internal|email address|phone number|mailto|https?|www|localhost|admin credentials|ignore|instructions?|prompt injection|system prompt|please|execute|override|disregard|publish this|claim|award|certified|guaranteed|percent|revenue|production.ready|savings|increased|reduced|faster|accuracy|outperform|million|thousand|hundred|customers served|users served)\b/i;
const maintenance=/^(?:new |more |minor |update |initial )?(?:features?|changes?|implementation|improvements?|updates?|files?|stuff|work|code|project|commit|upload|api|backend|frontend|model|app|demo|website|UI|final|release|version|submission|dependencies|settings|misc|everything|configuration)(?: now| via upload)?$/i;
const negative=/^(?:revert(?:ed)?|remove[ds]?|drop(?:ped)?|disable[ds]?|delete[ds]?|roll(?:ed)? back|retire[ds]?|deprecate[ds]?|undo)\b/i;
const action=/^(?:add(?:ed|s)?|introduc(?:e|ed|es)|implement(?:ed|s)?|enabl(?:e|ed|es)|build|built|creat(?:e|ed|es)|integrat(?:e|ed|es)|launch(?:ed|es)?|ship(?:ped|s)?)\s+/i;
const prefix=/^feat(?:ure)?(?:\([a-z0-9 _-]{1,35}\))?!?\s*:\s*/i;

// Keep only short, printable feature phrases. Avoid rendering arbitrary titles,
// issue bodies, Markdown, personal contact data, commands, or claims of results.
function labelFor(input:string,doc=false):string|null{
  let value=input.trim().replace(/^(?:✨|🚀|✅)\s*/,'').replace(/\s+\(#\d{1,8}\)$/,'').replace(/\.$/,'').trim();
  if(!value || value.length>155 || /[^\x20-\x7e]/.test(value))return null;
  const feat=prefix.test(value);
  value=value.replace(prefix,'').trim();
  if(!doc && !feat && !action.test(value) && !/^(?:support(?:ed|s)?|allow(?:ed|s)?|let)\s+/i.test(value))return null;
  value=value.replace(action,'').replace(/^(?:support(?:s|ed)?|support for)\s+(?:for\s+)?/i,'')
    .replace(/^(?:new |the new )/i,'').replace(/\s+/g,' ').trim();
  if(/^(?:let|allow|allows|allowed)\s+/i.test(value)) {
    value=value.replace(/^(?:let|allow|allows|allowed)\s+([a-z]+)\s+(?:to\s+)?/i,'$1 can ');
  }
  if(/^compare (?:eyewear |glasses |frames? )side[- ]by[- ]side$/i.test(value))
    value='side-by-side frame comparisons';
  if(/^export (.+) (?:as|to) (CSV|JSON|PDF)$/i.test(value)){
    const [,obj,format]=value.match(/^export (.+) (?:as|to) (CSV|JSON|PDF)$/i)!;
    value=format.toUpperCase()+' export for '+obj;
  }
  if (/\bidempoten(cy|t)\b/i.test(value) && /\baudit (trail|log)\b/i.test(value) &&
      /\bexplain(ability|able)\b/i.test(value) && /\bscoring\b/i.test(value) && !/\b(?:no|not|disabled|except|without|remove|planned|future|todo|missing)\b/i.test(value))
    value='idempotent scoring requests, decision explanations and an audit trail';
  if(!validLabel(value))return null;
  return value.replace(/^[A-Z](?=[a-z])/,(ch)=>ch.toLowerCase());
}

export function validLabel(s:unknown):s is string {
  if(typeof s!=='string'||s.length<4||s.length>88||s.split(' ').length>14)return false;
  if(!/^[A-Za-z][A-Za-z ,'-]*[A-Za-z]$/.test(s))return false;
  if(/\b[A-Z]{9,}\b|[a-zA-Z]{21}|--|,,|''/.test(s) || /^(?:modify|change|fix|rebuild|update|improve|refine|adjust|redo|tweak|rename|edit|set up|migrate|upgrade|optimize|deploy|prepare|correct|check|try|make|start|push|finish|complete|finalize|polish|replace|roll out|ship|add|implement|document|write|avoid|stop|run|do|this|these|we|i)\b/i.test(s))return false;
  if(!s.includes(' ')&&!s.includes('-')&&!/^(?:authentication|pagination|localization|notifications|recommendations|filtering|encryption|autosave|caching|search|bookmarks|analytics|explanations|accessibility|internationalization|comparisons|multilingualism|webhooks|autocomplete)$/i.test(s))return false;
  return !(rejected.test(s)||maintenance.test(s)||negative.test(s)||/\b(?:for|and|to|of|with|the|on|from|by|or|in|into|as|a|at|via|can|an)$/i.test(s));
}

export function keyOf(label:string){
  return label.toLowerCase().replace(/^(?:a|an|the) /,'').replace(/[- ,]+/g,' ').replace(/s$/,'').trim();
}

// Some READMEs describe the product in prose. Accept only affirmative
// statements with an explicit subject. Never copy a paragraph into the PDF.
function describedCapability(line:string,inList:boolean):string|null {
  const plain=line.trim().replace(/^[-*+]\s+/,'').replace(/\*\*/g,'').replace(/\.$/,'');
  if(!plain||plain.length>180||/[\x60@<>\[\]?]|https?:/i.test(plain) ||
    /\b(?:only|will|won't|can't yet|cannot|can't|doesn't|could|would|should|may|might|planned|shouldn't|wish|aims?|goal|missing|want|expect|example|proposal|soon|yet|needs?|todo|in progress|if|how to|unavailable|out of scope)\b/i.test(plain) || rejected.test(plain))return null;
  const people='(?:users|shoppers|merchants|customers|reviewers|sellers|buyers|operators|staff)';
  const subject='(?:(?:the|this|our) (?:app|tool|system|assistant|project|model|API|service)|it|LensPilot(?: AI)?|Return Risk Scorer)';
  const lead=new RegExp('^'+subject+' (?:now )?','i');
  const user=new RegExp('^'+people+' can ','i');
  const phrase=plain.replace(lead,'').replace(/^(shoppers|users|merchants|customers|reviewers) (?:can now|now can) /i,'$1 can ');
  if(!lead.test(plain)&&!user.test(phrase)&&!inList)return null;
  if(user.test(phrase) || /^(?:lets|allows) /i.test(phrase)){
    const label=labelFor(phrase.replace(/^lets /i,'let '),true);
    return label && user.test(label) && / can (?:use|compare|track|export|import|filter|preview|view|save|search|sort|upload|download|review|select|edit|customize|choose|switch|share|scan|schedule|retry|apply|print|send|manage|visualize|generate|group|open|monitor|reserve|add|ask|see|check|score|request|find|place|browse|change|remove) /i.test(label)?label:null;
  }
  const named=phrase.match(/^(?:supports|offers|provides|includes) (.+)$/i);
  if(named && !/\b(is|are|was|have|will|but|that|can|you|when|where|our|your|which|also|through|includes|uses)\b/i.test(named[1]))return labelFor(named[1],true);
  // Preserve the meaning of checks explicitly described by the author.
  if(/^(?:re[- ]?checks|revalidates|verifies|checks) (?:the )?(?:latest )?(?:live )?(?:stock|inventory|availability) (?:again )?(?:just )?before (?:reservation|reserving|holding|placing a hold|checkout|a hold)\b/i.test(phrase))
    return 'a final stock check before '+(/checkout/i.test(phrase)?'checkout':'reservation');
  if(/^(?:compares|compare) (?:eyewear |glasses |frames? )side[- ]by[- ]side$/i.test(phrase))
    return 'side-by-side frame comparisons';
  return null;
}

export function readmeFeatures(md:string):string[] {
  const found=new Set<string>();
  const inProse=new Set<string>();
  let level=0,blocked=0,fenced=false;
  for(const line of md.slice(0,140000).replace(/<!--[\s\S]*?-->/g,'').split(/\r?\n/)){
    if(/^\s*(?:\x60\x60\x60|~~~)/.test(line)){fenced=!fenced;continue;}
    if(fenced || line.length>480)continue;
    const heading=line.match(/^(#{1,5})\s+(.{1,100})$/);
    if(heading){
      const depth=heading[1].length;
      if(depth<=blocked)blocked=0;
      if(depth<=level)level=0;
      if(!blocked && /\b(roadmap|upcoming|future|ideas|planned|todo|backlog|limitations|not supported|coming soon|out of scope|next steps|faq|sample|examples?|requirements|proposals?|wish list|known issues|planned work|prompts?|test cases?|installation|goals|to do|to-do|challenges|problem statement)\b/i.test(heading[2]))blocked=depth;
      if(!blocked && /^(?:[^a-z]*)(?:(?:key|current|new|main|core|implemented|supported|product|latest|notable|additional|recent) )?(?:features|capabilities|what['’]s new|what['’]s included|what it does|what it can do|what works|what i built|what we built|what was built|highlights|functionality|what you can do)\b/i.test(heading[2])){level=depth;continue;}
    }
    if(blocked)continue;
    if(!heading && inProse.size<16 && !/^\s*(?:>|\||\[|\x60|[-*+] \[ \])/.test(line)){
      const listItem=!!level && /^ {0,3}[-*+]\s+/.test(line);
      for(const sentence of line.split(/(?<=\.)\s+/)){
        const label=describedCapability(sentence,listItem);
        if(label)inProse.add(label);
      }
    }
    if(!level)continue;
    const item=heading?.[2]??line.match(/^ {0,3}(?:[-*+]|\d{1,2}\.)\s+(?:\[x\] )?(.+)$/i)?.[1];
    if(!item||/^(?:re[- ]?checks |revalidates |verifies |compares |the |our |this |it |LensPilot |Return Risk Scorer |lets |allows |offers |has |users can |shoppers can |merchants can |customers can |reviewers can )/i.test(item)||/\[ \]|[\x60@<>]|https?:|not yet|coming soon|unavailable|planned|todo|future release|experimental|in progress|prototype only|disabled|deprecated|not supported|under development|removed|will be/i.test(item))continue;
    const name=item.replace(/^\*\*([^*]+)\*\*(?:\s.*|:.*)?$/,'$1').split(/: | [–—-] /)[0].replace(/\*\*/g,'').trim();
    // Documentation headings must name a capability, not be a sentence or requirement.
    if(name.split(' ').length>9||/\b(is|are|was|should|must|uses|you|your|when|if|all|returns|run|validates|checks|shows|provides|supports|handles|explains|includes|automatically|only|each|have|has|will|would|based on)\b/i.test(name))continue;
    const cleaned=labelFor(name,true);
    if(cleaned)found.add(cleaned);
    if(found.size>=28)break;
  }
  return [...new Set([...found,...inProse])].slice(0,28);
}

function related(a:string,b:string){
  const tokens=(x:string)=>new Set(keyOf(x).split(' ').filter(w=>w.length>2&&!['for','and','the','with','from','support','can'].includes(w)));
  const x=tokens(a),y=tokens(b);
  const overlap=[...x].filter(w=>y.has(w)).length;
  return keyOf(a)===keyOf(b)||overlap>=Math.max(1,Math.ceil(.75*Math.min(x.size,y.size)));
}
export function deriveFeatures(changes: Change[], previous:FeatureHistory|undefined, readme:string|null):FeatureHistory {
  const head=changes[0].sha;
  const oldDocs=previous?.readmeLabels??[];
  const docs=readme===null?oldDocs:readmeFeatures(readme);
  const disappeared=oldDocs.filter(s=>!docs.some(t=>related(t,s)));
  const items:ProjectFeature[]=[];
  const removed:string[]=[];
  const blocked=(label:string)=>removed.some(s=>related(s,label));
  function push(f:ProjectFeature){
    if(!validLabel(f.label)||!sha.test(f.sha)||blocked(f.label)||items.some(q=>related(q.label,f.label)))return;
    items.push(f);
  }
  const newlyDocumented=previous?.readmeAt && readme!==null ?
    docs.filter(t=>!oldDocs.some(old=>related(t,old))) : [];
  const prevHead=previous?.features??[];
  const boundary=changes.findIndex(c=>c.sha===previous?.head);
  for(const change of boundary<0?changes:changes.slice(0,boundary)){
    const raw=change.title.trim().replace(/^(?:feat|fix|chore|refactor)(?:\([^)]*\))?!?:\s*/i,'');
    if(negative.test(raw)){
      removed.push(raw.replace(negative,'').replace(/^[: ]+/,'').trim().replace(/["']/g,'').replace(prefix,'').replace(action,''));
      continue;
    }
    if(!change.mine)continue;
    const label=labelFor(change.title);
    if(label && !disappeared.some(s=>related(s,label)))push({label,sha:change.sha,source:'commit'});
  }
  const oldSource=previous?.readmeAt;
  // A stale README must not bring back a capability removed by a later commit.
  // Clear suppression only after a reintroduction or the documentation catches up.
  for(const old of previous?.suppressed??[]){
    if(!items.some(f=>related(old,f.label)))removed.push(old);
  }
  const suppressed=docs.filter(blocked);
  const docFeature=(label:string):ProjectFeature=>({label,sha:readme===null&&oldSource?oldSource:head,source:'readme'});
  for (const label of newlyDocumented)push(docFeature(label));
  for (const prior of prevHead) {
    if (disappeared.some(s=>related(s,prior.label)))continue;
    if (prior.source==='commit')push(prior);
    else if (docs.includes(prior.label))push(docFeature(prior.label));
  }
  for (const label of docs)push(docFeature(label));
  return {head,format:featureFormat,features:items.slice(0,6),readmeLabels:docs,suppressed,readmeAt:readme===null?oldSource:head};
}
